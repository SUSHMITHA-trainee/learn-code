package com.commutepool;

import org.springframework.core.env.Environment;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class RequestService {

        public record RideSummary(
                        Long id,
                        Long riderId,
                        String origin,
                        String destination,
                        java.time.LocalDate travelDate,
                        java.time.LocalTime departureTime,
                        String vehicleType,
                        String vehicleModel,
                        int totalSeats,
                        int availableSeats,
                        BigDecimal farePerSeat,
                        String status) {
        }

        public record RequestView(
                        Long id,
                        Long rideId,
                        Long passengerId,
                        String passengerName,
                        String passengerPhone,
                        Long riderId,
                        String riderName,
                        String riderPhone,
                        int seatsRequested,
                        BigDecimal distanceKm,
                        BigDecimal farePerSeat,
                        String status,
                        boolean riderConfirmed,
                        boolean passengerConfirmed,
                        LocalDateTime confirmationDeadline,
                        LocalDateTime createdAt,
                        LocalDateTime acceptedAt,
                        LocalDateTime confirmedAt,
                        RideSummary ride) {
        }

        private static final double PICKUP_RADIUS_KM = 5.0;

        private static final List<Domain.RequestStatus> ACTIVE_STATUSES = List.of(
                        Domain.RequestStatus.PENDING,
                        Domain.RequestStatus.WAITING_LIST,
                        Domain.RequestStatus.AWAITING_CONFIRMATION,
                        Domain.RequestStatus.CONFIRMED);

        private final RideRepository rides;
        private final RideRequestRepository requests;
        private final long deadlineMinutes;
        private final RouteMatchingService routeMatchingService;
        private final UserRepository users;

        public RequestService(
                        RideRepository rideRepository,
                        RideRequestRepository requestRepository,
                        Environment environment,
                        RouteMatchingService routeMatchingService,
                        UserRepository userRepository) {

                this.rides = rideRepository;
                this.requests = requestRepository;
                this.routeMatchingService = routeMatchingService;
                this.users = userRepository;

                this.deadlineMinutes = Long.parseLong(
                                environment.getProperty(
                                                "app.confirmation.minutes",
                                                "30"));

                if (deadlineMinutes <= 0) {
                        throw new IllegalArgumentException(
                                        "app.confirmation.minutes must be greater than zero");
                }
        }

        /**
         * Passenger submits a request.
         *
         * PENDING:
         * Enough seats are currently available.
         *
         * WAITING_LIST:
         * Not enough seats are currently available.
         *
         * Seats are reserved only after the rider accepts.
         */
        @Transactional
        public RideRequest request(
                        Long passenger,
                        Long rideId,
                        int seats,
                        Double pickupLat,
                        Double pickupLng,
                        Double destinationLat,
                        Double destinationLng) {

                if (passenger == null) {
                        throw new ApiException.BadRequest(
                                        "Authenticated passenger is required");
                }

                if (rideId == null) {
                        throw new ApiException.BadRequest(
                                        "Ride ID is required");
                }

                if (seats < 1 || seats > 8) {
                        throw new ApiException.BadRequest(
                                        "Requested seats must be between 1 and 8");
                }

                validateCoordinates(
                                pickupLat,
                                pickupLng,
                                "Pickup");

                validateCoordinates(
                                destinationLat,
                                destinationLng,
                                "Destination");

                // Lock the ride to prevent concurrent requests from
                // making decisions using stale seat availability.
                Ride ride = getLockedRide(rideId);

                if (ride.getRiderId().equals(passenger)) {
                        throw new ApiException.BadRequest(
                                        "You cannot request your own ride");
                }

                // FULL rides can still receive waiting-list requests.
                // Cancelled and completed rides cannot receive requests.
                if (ride.getStatus() == Domain.RideStatus.CANCELLED
                                || ride.getStatus() == Domain.RideStatus.COMPLETED) {

                        throw new ApiException.Conflict(
                                        "Ride is no longer accepting requests");
                }

                if (!hasCompleteRouteCoordinates(ride)) {
                        throw new ApiException.Conflict(
                                        "Driver route coordinates are unavailable");
                }

                double pickupDistance = haversine(
                                pickupLat,
                                pickupLng,
                                ride.getOriginLat(),
                                ride.getOriginLng());

                if (pickupDistance > PICKUP_RADIUS_KM) {
                        throw new ApiException.BadRequest(
                                        "Your pickup location must be within 5 km of the driver's pickup");
                }

                boolean destinationMatches = routeMatchingService.isDestinationOnDriverRoute(
                                ride,
                                destinationLat,
                                destinationLng);

                if (!destinationMatches) {
                        throw new ApiException.BadRequest(
                                        "Your destination is not on the driver's forward route");
                }

                if (requests.existsByRideIdAndPassengerIdAndStatusIn(
                                rideId,
                                passenger,
                                ACTIVE_STATUSES)) {

                        throw new ApiException.Conflict(
                                        "You already have an active request for this ride");
                }

                // Calculate the passenger's own road distance.
                // This is not the full driver's journey distance.
                BigDecimal distanceKm = routeMatchingService.calculatePassengerDistanceKm(
                                pickupLat,
                                pickupLng,
                                destinationLat,
                                destinationLng);

                BigDecimal farePerSeat = routeMatchingService.calculatePassengerFare(distanceKm);

                Domain.RequestStatus initialStatus = ride.getStatus() == Domain.RideStatus.FULL
                                || ride.getAvailableSeats() < seats
                                                ? Domain.RequestStatus.WAITING_LIST
                                                : Domain.RequestStatus.PENDING;

                RideRequest rideRequest = new RideRequest(
                                rideId,
                                passenger,
                                seats,
                                initialStatus,
                                pickupLat,
                                pickupLng,
                                destinationLat,
                                destinationLng,
                                distanceKm,
                                farePerSeat);

                return requests.save(rideRequest);
        }

        /**
         * Rider accepts a pending request.
         *
         * If the ride no longer has enough seats, the request
         * is automatically moved to WAITING_LIST.
         */
        @Transactional
        public RideRequest accept(
                        Long rider,
                        Long rideId,
                        Long requestId) {

                Ride ride = getLockedRide(rideId);

                verifyRiderOwnership(ride, rider);

                RideRequest request = getRequest(rideId, requestId);

                if (request.getStatus() == Domain.RequestStatus.WAITING_LIST) {
                        throw new ApiException.Conflict(
                                        "This request is already on the waiting list");
                }

                if (request.getStatus() != Domain.RequestStatus.PENDING) {
                        throw new ApiException.Conflict(
                                        "Only pending requests can be accepted");
                }

                if (ride.getStatus() == Domain.RideStatus.CANCELLED
                                || ride.getStatus() == Domain.RideStatus.COMPLETED) {

                        throw new ApiException.Conflict(
                                        "This ride is no longer accepting requests");
                }

                // Do not allow the rider to overbook the ride.
                // Move the pending request to the waiting list instead.
                if (ride.getAvailableSeats() < request.getSeatsRequested()
                                || ride.getStatus() == Domain.RideStatus.FULL) {

                        request.moveToWaitingList();

                        return request;
                }

                ride.reserve(request.getSeatsRequested());

                request.accept(
                                LocalDateTime.now().plusMinutes(deadlineMinutes));

                // Reclassify other pending requests that can no longer
                // fit into the remaining available seats.
                moveUnfittablePendingRequestsToWaitingList(ride);

                return request;
        }

        /**
         * Moves pending requests to WAITING_LIST when the remaining
         * seats are insufficient for their requested seat count.
         *
         * Requests are examined in creation order.
         */
        private void moveUnfittablePendingRequestsToWaitingList(Ride ride) {

                List<RideRequest> allRequests = requests.findByRideIdOrderByCreatedAtAsc(ride.getId());

                for (RideRequest pending : allRequests) {

                        if (pending.getStatus() != Domain.RequestStatus.PENDING) {
                                continue;
                        }

                        if (ride.getAvailableSeats() < pending.getSeatsRequested()) {
                                pending.moveToWaitingList();
                        }
                }
        }

        /**
         * Rider rejects a pending or waitlisted request.
         * After rejection, eligible waitlisted requests are considered.
         */
        @Transactional
        public RideRequest reject(
                        Long rider,
                        Long rideId,
                        Long requestId) {

                Ride ride = getLockedRide(rideId);

                verifyRiderOwnership(ride, rider);

                RideRequest request = getRequest(rideId, requestId);

                if (request.getStatus() != Domain.RequestStatus.PENDING
                                && request.getStatus() != Domain.RequestStatus.WAITING_LIST) {

                        throw new ApiException.Conflict(
                                        "This request can no longer be rejected");
                }

                request.reject();

                promote(ride);

                return request;
        }

        /**
         * Either the rider or passenger confirms.
         * The RideRequest entity handles dual confirmation.
         */
        @Transactional
        public RideRequest confirm(
                        Long user,
                        Long requestId) {

                RideRequest initialRequest = requests.findById(requestId)
                                .orElseThrow(
                                                () -> new ApiException.NotFound("Request not found"));

                Ride ride = getLockedRide(initialRequest.getRideId());

                RideRequest request = getRequest(
                                ride.getId(),
                                requestId);

                if (!ride.getRiderId().equals(user)
                                && !request.getPassengerId().equals(user)) {

                        throw new ApiException.Forbidden(
                                        "You are not part of this request");
                }

                boolean confirmed = request.confirm(
                                ride.getRiderId().equals(user),
                                LocalDateTime.now());

                // When confirmation fails or expires, release held seats once.
                if (!confirmed) {
                        release(request, ride);
                        promote(ride);
                }

                return request;
        }

        /**
         * Passenger cancels their request.
         */
        @Transactional
        public RideRequest cancel(
                        Long user,
                        Long requestId) {

                RideRequest initialRequest = requests.findById(requestId)
                                .orElseThrow(
                                                () -> new ApiException.NotFound("Request not found"));

                Ride ride = getLockedRide(initialRequest.getRideId());

                RideRequest request = getRequest(
                                ride.getId(),
                                requestId);

                if (!request.getPassengerId().equals(user)) {
                        throw new ApiException.Forbidden(
                                        "Only the passenger can cancel this request");
                }

                boolean seatsWereHeld = request.cancel();

                if (seatsWereHeld) {
                        ride.release(request.getSeatsRequested());
                }

                promote(ride);

                return request;
        }

        /**
         * Rider views incoming requests for their ride.
         */
        @Transactional(readOnly = true)
        public List<RequestView> forRide(
                        Long user,
                        Long rideId) {

                Ride ride = rides.findById(rideId)
                                .orElseThrow(
                                                () -> new ApiException.NotFound("Ride not found"));

                verifyRiderOwnership(ride, user);

                return requests.findByRideIdOrderByCreatedAtAsc(rideId)
                                .stream()
                                .map(request -> toRequestView(request, ride))
                                .toList();
        }

        /**
         * Passenger views their own requests.
         */
        @Transactional(readOnly = true)
        public List<RequestView> mine(Long user) {

                if (user == null) {
                        throw new ApiException.BadRequest(
                                        "Authenticated user is required");
                }

                return requests.findByPassengerIdOrderByCreatedAtDesc(user)
                                .stream()
                                .map(request -> {
                                        Ride ride = rides.findById(request.getRideId())
                                                        .orElse(null);
                                        return toRequestView(request, ride);
                                })
                                .toList();
        }

        private RequestView toRequestView(RideRequest request, Ride ride) {

                Long riderId = ride == null ? null : ride.getRiderId();

                UserAccount passenger = users.findById(request.getPassengerId())
                                .orElse(null);
                UserAccount rider = riderId == null
                                ? null
                                : users.findById(riderId).orElse(null);

                RideSummary rideSummary = ride == null
                                ? null
                                : new RideSummary(
                                                ride.getId(),
                                                ride.getRiderId(),
                                                ride.getOrigin(),
                                                ride.getDestination(),
                                                ride.getTravelDate(),
                                                ride.getDepartureTime(),
                                                ride.getVehicleType() == null ? null : ride.getVehicleType().name(),
                                                ride.getVehicleModel(),
                                                ride.getTotalSeats(),
                                                ride.getAvailableSeats(),
                                                ride.getFarePerSeat(),
                                                ride.getStatus() == null ? null : ride.getStatus().name());

                return new RequestView(
                                request.getId(),
                                request.getRideId(),
                                request.getPassengerId(),
                                passenger == null ? "Passenger details unavailable" : passenger.getFullName(),
                                passenger == null || passenger.getPhone() == null ? "" : passenger.getPhone(),
                                riderId,
                                rider == null ? "Rider details unavailable" : rider.getFullName(),
                                rider == null || rider.getPhone() == null ? "" : rider.getPhone(),
                                request.getSeatsRequested(),
                                request.getDistanceKm(),
                                request.getFarePerSeat(),
                                request.getStatus() == null ? null : request.getStatus().name(),
                                request.isRiderConfirmed(),
                                request.isPassengerConfirmed(),
                                request.getConfirmationDeadline(),
                                request.getCreatedAt(),
                                request.getAcceptedAt(),
                                request.getConfirmedAt(),
                                rideSummary);
        }

        private Ride getLockedRide(Long rideId) {

                return rides.findLocked(rideId)
                                .orElseThrow(
                                                () -> new ApiException.NotFound("Ride not found"));
        }

        private RideRequest getRequest(
                        Long rideId,
                        Long requestId) {

                return requests.findByIdAndRideId(requestId, rideId)
                                .orElseThrow(
                                                () -> new ApiException.NotFound(
                                                                "Request not found for this ride"));
        }

        private void verifyRiderOwnership(
                        Ride ride,
                        Long user) {

                if (user == null || !ride.getRiderId().equals(user)) {
                        throw new ApiException.Forbidden(
                                        "Only the rider can perform this action");
                }
        }

        private boolean hasCompleteRouteCoordinates(Ride ride) {

                return ride.getOriginLat() != null
                                && ride.getOriginLng() != null
                                && ride.getDestinationLat() != null
                                && ride.getDestinationLng() != null;
        }

        private void validateCoordinates(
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
         * Haversine distance is used only for pickup matching.
         */
        private double haversine(
                        double lat1,
                        double lon1,
                        double lat2,
                        double lon2) {

                final double earthRadiusKm = 6371.0088;

                double latitudeDifference = Math.toRadians(lat2 - lat1);

                double longitudeDifference = Math.toRadians(lon2 - lon1);

                double a = Math.sin(latitudeDifference / 2)
                                * Math.sin(latitudeDifference / 2)
                                + Math.cos(Math.toRadians(lat1))
                                                * Math.cos(Math.toRadians(lat2))
                                                * Math.sin(longitudeDifference / 2)
                                                * Math.sin(longitudeDifference / 2);

                double c = 2 * Math.atan2(
                                Math.sqrt(a),
                                Math.sqrt(1 - a));

                return earthRadiusKm * c;
        }

        /**
         * Release seats only once.
         */
        private void release(
                        RideRequest request,
                        Ride ride) {

                if (request.releaseOnce()) {
                        ride.release(request.getSeatsRequested());
                }
        }

        /**
         * Automatically promotes eligible waiting-list requests.
         *
         * Requests are examined in creation order. A request is
         * promoted only when all its requested seats are available.
         *
         * More than one request can be promoted if enough seats remain.
         */
        private void promote(Ride ride) {

                if (ride.getStatus() != Domain.RideStatus.AVAILABLE) {
                        return;
                }

                List<RideRequest> waitingRequests = requests.findByRideIdOrderByCreatedAtAsc(ride.getId());

                for (RideRequest waiting : waitingRequests) {

                        if (waiting.getStatus() != Domain.RequestStatus.WAITING_LIST) {
                                continue;
                        }

                        if (ride.getAvailableSeats() < waiting.getSeatsRequested()) {
                                continue;
                        }

                        ride.reserve(waiting.getSeatsRequested());

                        waiting.accept(
                                        LocalDateTime.now().plusMinutes(deadlineMinutes));
                }
        }

        /**
         * Automatically expires requests that were not confirmed
         * by both parties before their deadline.
         */
        @Scheduled(fixedDelay = 30000)
        @Transactional
        public void expire() {

                LocalDateTime now = LocalDateTime.now();

                List<RideRequest> expiredRequests = requests.findByStatusAndConfirmationDeadlineBefore(
                                Domain.RequestStatus.AWAITING_CONFIRMATION,
                                now);

                for (RideRequest expiredRequest : expiredRequests) {

                        Ride ride = rides.findLocked(expiredRequest.getRideId())
                                        .orElse(null);

                        if (ride == null) {
                                continue;
                        }

                        // Reload after obtaining the ride lock to avoid acting
                        // on a stale request state.
                        RideRequest request = requests.findByIdAndRideId(
                                        expiredRequest.getId(),
                                        ride.getId()).orElse(null);

                        if (request == null) {
                                continue;
                        }

                        if (request.expire(now)) {
                                release(request, ride);
                                promote(ride);
                        }
                }
        }
}