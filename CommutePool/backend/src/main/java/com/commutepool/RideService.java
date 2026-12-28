
package com.commutepool;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;

@Service
public class RideService {

    private static final double PICKUP_RADIUS_KM = 5.0;

    private final RideRepository rides;
    private final RideRequestRepository requests;
    private final RouteMatchingService routeMatchingService;

    public RideService(
            RideRepository rideRepository,
            RideRequestRepository requestRepository,
            RouteMatchingService routeMatchingService) {

        this.rides = rideRepository;
        this.requests = requestRepository;
        this.routeMatchingService = routeMatchingService;
    }

    public record RideInput(
            @jakarta.validation.constraints.NotBlank String origin,
            @jakarta.validation.constraints.NotBlank String destination,
            @jakarta.validation.constraints.NotNull LocalDate travelDate,
            @jakarta.validation.constraints.NotNull LocalTime departureTime,
            @jakarta.validation.constraints.NotNull Domain.VehicleType vehicleType,
            @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(8) int totalSeats,
            @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.DecimalMin("0.00") BigDecimal farePerSeat,
            Double originLat,
            Double originLng,
            Double destinationLat,
            Double destinationLng) {
    }

    /**
     * Creates a new ride.
     */
    @Transactional
    public Ride create(Long userId, RideInput input) {

        if (userId == null) {
            throw new ApiException.BadRequest(
                    "Authenticated user is required");
        }

        validate(input);

        if (input.travelDate().isBefore(LocalDate.now())) {
            throw new ApiException.BadRequest(
                    "Travel date cannot be in the past");
        }

        Ride ride = new Ride(
                userId,
                input.origin().trim(),
                input.destination().trim(),
                input.travelDate(),
                input.departureTime(),
                input.vehicleType(),
                input.totalSeats(),
                input.farePerSeat(),
                input.originLat(),
                input.originLng(),
                input.destinationLat(),
                input.destinationLng());

        return rides.save(ride);
    }

    /**
     * Updates an existing ride.
     *
     * The ride is locked while updating so concurrent
     * seat reservations cannot conflict with the update.
     */
    @Transactional
    public Ride update(
            Long userId,
            Long rideId,
            RideInput input) {

        Ride ride = getLockedRide(rideId);

        verifyOwnership(ride, userId);

        validate(input);

        if (input.travelDate().isBefore(LocalDate.now())) {
            throw new ApiException.BadRequest(
                    "Travel date cannot be in the past");
        }

        if (ride.getStatus() == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict(
                    "A cancelled ride cannot be updated");
        }

        if (ride.getStatus() == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict(
                    "A completed ride cannot be updated");
        }

        int committedSeats = ride.getTotalSeats() - ride.getAvailableSeats();

        if (input.totalSeats() < committedSeats) {
            throw new ApiException.Conflict(
                    "Total seats cannot be less than already reserved seats");
        }

        ride.update(
                input.origin().trim(),
                input.destination().trim(),
                input.travelDate(),
                input.departureTime(),
                input.vehicleType(),
                input.totalSeats(),
                input.farePerSeat(),
                input.originLat(),
                input.originLng(),
                input.destinationLat(),
                input.destinationLng(),
                committedSeats);

        return ride;
    }

    /**
     * Cancels a ride and releases any reserved seats.
     *
     * All active requests belonging to this ride are
     * cancelled before the ride itself is cancelled.
     */
    @Transactional
    public void cancel(Long userId, Long rideId) {

        Ride ride = getLockedRide(rideId);

        verifyOwnership(ride, userId);

        if (ride.getStatus() == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict(
                    "Ride is already cancelled");
        }

        if (ride.getStatus() == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict(
                    "A completed ride cannot be cancelled");
        }

        List<RideRequest> rideRequests = requests.findByRideIdOrderByCreatedAtAsc(rideId);

        for (RideRequest request : rideRequests) {

            boolean seatsWereHeld = request.cancelForRide();

            if (seatsWereHeld) {
                ride.release(request.getSeatsRequested());
            }
        }

        ride.cancel();
    }

    /**
     * Marks a ride as completed.
     */
    @Transactional
    public void complete(Long userId, Long rideId) {

        Ride ride = getLockedRide(rideId);

        verifyOwnership(ride, userId);

        if (ride.getStatus() == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict(
                    "A cancelled ride cannot be completed");
        }

        if (ride.getStatus() == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict(
                    "Ride is already completed");
        }

        ride.complete();
    }

    /**
     * Returns a ride only if the authenticated user owns it.
     */
    @Transactional(readOnly = true)
    public Ride owned(Long userId, Long rideId) {

        Ride ride = rides.findById(rideId)
                .orElseThrow(
                        () -> new ApiException.NotFound("Ride not found"));

        verifyOwnership(ride, userId);

        return ride;
    }

    /**
     * Returns all rides belonging to the rider.
     */
    @Transactional(readOnly = true)
    public List<Ride> mine(Long userId) {

        if (userId == null) {
            throw new ApiException.BadRequest(
                    "Authenticated user is required");
        }

        return rides.findByRiderIdOrderByTravelDateDesc(userId);
    }

    /**
     * Searches rides matching the passenger's route.
     *
     * Search rules:
     *
     * 1. Passenger pickup must be within 5 km of the driver's pickup.
     * 2. Passenger destination must lie on the driver's road route.
     * 3. Passenger and driver destination names need not be identical.
     * 4. Travel date must match.
     * 5. AVAILABLE rides are returned for normal requests.
     * 6. FULL rides are returned so passengers can join the waiting list.
     * 7. CANCELLED and COMPLETED rides are excluded.
     */
    @Transactional(readOnly = true)
    public List<Ride> search(
            Long userId,
            String origin,
            String destination,
            Double originLat,
            Double originLng,
            Double destinationLat,
            Double destinationLng,
            LocalDate date,
            LocalTime time,
            Integer seats) {

        if (userId == null) {
            throw new ApiException.BadRequest(
                    "Authenticated user is required");
        }

        if (date == null) {
            throw new ApiException.BadRequest(
                    "Travel date is required");
        }

        if (date.isBefore(LocalDate.now())) {
            throw new ApiException.BadRequest(
                    "Travel date cannot be in the past");
        }

        if (origin == null || origin.isBlank()) {
            throw new ApiException.BadRequest(
                    "Pickup location is required");
        }

        if (destination == null || destination.isBlank()) {
            throw new ApiException.BadRequest(
                    "Destination is required");
        }

        validateCoordinatePair(
                originLat,
                originLng,
                "Pickup");

        validateCoordinatePair(
                destinationLat,
                destinationLng,
                "Destination");

        int requestedSeats = seats == null ? 1 : seats;

        if (requestedSeats < 1 || requestedSeats > 8) {
            throw new ApiException.BadRequest(
                    "Seats must be between 1 and 8");
        }

        /*
         * IMPORTANT:
         * Include FULL rides so passengers can submit
         * WAITING_LIST requests.
         */
        return rides.findByTravelDateAndStatusIn(
                date,
                List.of(
                        Domain.RideStatus.AVAILABLE,
                        Domain.RideStatus.FULL))
                .stream()

                // Do not show the passenger their own ride.
                .filter(ride -> !ride.getRiderId().equals(userId))

                // A ride must have valid route coordinates.
                .filter(this::hasCompleteRouteCoordinates)

                // Pickup must be within 5 km of driver's pickup.
                .filter(ride -> calculateDistanceKm(
                        originLat,
                        originLng,
                        ride.getOriginLat(),
                        ride.getOriginLng()) <= PICKUP_RADIUS_KM)

                // Passenger destination must be on driver's route.
                .filter(ride -> routeMatchingService.isDestinationOnDriverRoute(
                        ride,
                        destinationLat,
                        destinationLng))

                // Prefer rides closest to requested departure time.
                .sorted(Comparator.comparingLong(ride -> {

                    if (time == null) {
                        return 0L;
                    }

                    return Math.abs(
                            Duration.between(
                                    time,
                                    ride.getDepartureTime())
                                    .toMinutes());
                }))
                .toList();
    }

    /**
     * Checks whether all route coordinates are available.
     */
    private boolean hasCompleteRouteCoordinates(Ride ride) {

        return ride.getOriginLat() != null
                && ride.getOriginLng() != null
                && ride.getDestinationLat() != null
                && ride.getDestinationLng() != null;
    }

    /**
     * Haversine distance is used for pickup-radius matching only.
     * Road distance and fare are calculated by RouteMatchingService.
     */
    private double calculateDistanceKm(
            double latitude1,
            double longitude1,
            double latitude2,
            double longitude2) {

        final double earthRadiusKm = 6371.0088;

        double latitudeDifference = Math.toRadians(latitude2 - latitude1);

        double longitudeDifference = Math.toRadians(longitude2 - longitude1);

        double a = Math.sin(latitudeDifference / 2)
                * Math.sin(latitudeDifference / 2)
                + Math.cos(Math.toRadians(latitude1))
                        * Math.cos(Math.toRadians(latitude2))
                        * Math.sin(longitudeDifference / 2)
                        * Math.sin(longitudeDifference / 2);

        double c = 2 * Math.atan2(
                Math.sqrt(a),
                Math.sqrt(1 - a));

        return earthRadiusKm * c;
    }

    /**
     * Validates ride input.
     */
    private void validate(RideInput input) {

        if (input == null) {
            throw new ApiException.BadRequest(
                    "Ride details are required");
        }

        if (input.origin() == null || input.origin().isBlank()) {
            throw new ApiException.BadRequest(
                    "Origin is required");
        }

        if (input.destination() == null
                || input.destination().isBlank()) {
            throw new ApiException.BadRequest(
                    "Destination is required");
        }

        if (input.origin().trim().equalsIgnoreCase(
                input.destination().trim())) {
            throw new ApiException.BadRequest(
                    "Origin and destination must differ");
        }

        if (input.travelDate() == null) {
            throw new ApiException.BadRequest(
                    "Travel date is required");
        }

        if (input.departureTime() == null) {
            throw new ApiException.BadRequest(
                    "Departure time is required");
        }

        if (input.vehicleType() == null) {
            throw new ApiException.BadRequest(
                    "Vehicle type is required");
        }

        if (input.totalSeats() < 1 || input.totalSeats() > 8) {
            throw new ApiException.BadRequest(
                    "Total seats must be between 1 and 8");
        }

        if (input.farePerSeat() == null
                || input.farePerSeat().compareTo(BigDecimal.ZERO) < 0) {
            throw new ApiException.BadRequest(
                    "Fare cannot be negative");
        }

        validateCoordinatePair(
                input.originLat(),
                input.originLng(),
                "Origin");

        validateCoordinatePair(
                input.destinationLat(),
                input.destinationLng(),
                "Destination");
    }

    /**
     * Validates a latitude and longitude pair.
     */
    private void validateCoordinatePair(
            Double latitude,
            Double longitude,
            String location) {

        if (latitude == null || longitude == null) {
            throw new ApiException.BadRequest(
                    location + " latitude and longitude are required");
        }

        if (!Double.isFinite(latitude)
                || latitude < -90
                || latitude > 90) {
            throw new ApiException.BadRequest(
                    location + " latitude is invalid");
        }

        if (!Double.isFinite(longitude)
                || longitude < -180
                || longitude > 180) {
            throw new ApiException.BadRequest(
                    location + " longitude is invalid");
        }
    }

    /**
     * Loads a ride using a pessimistic write lock.
     */
    private Ride getLockedRide(Long rideId) {

        if (rideId == null) {
            throw new ApiException.BadRequest(
                    "Ride ID is required");
        }

        return rides.findLocked(rideId)
                .orElseThrow(
                        () -> new ApiException.NotFound("Ride not found"));
    }

    /**
     * Checks ride ownership.
     */
    private void verifyOwnership(
            Ride ride,
            Long userId) {

        if (userId == null
                || !ride.getRiderId().equals(userId)) {
            throw new ApiException.Forbidden(
                    "Only the ride owner can perform this action");
        }
    }
}
