
package com.commutepool;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class CommuteService {

    private final RideRepository rides;
    private final RideRequestRepository requests;
    private final long confirmationWindowMinutes;

    public CommuteService(
            RideRepository rides,
            RideRequestRepository requests,
            @Value("${app.confirmation-window-minutes:15}") long confirmationWindowMinutes) {

        this.rides = rides;
        this.requests = requests;
        this.confirmationWindowMinutes = confirmationWindowMinutes;
    }

    public Ride createRide(Ride ride) {
        if (ride == null) {
            throw new ApiException.Conflict("Ride details are required");
        }
        return rides.save(ride);
    }

    @Transactional(readOnly = true)
    public List<Ride> searchRides(
            String origin,
            String destination,
            LocalDate travelDate,
            LocalTime departureTime,
            int seats) {

        if (seats < 1) {
            throw new ApiException.Conflict("At least one seat is required");
        }

        return rides.findAll().stream()
                .filter(ride -> ride.getStatus() == Domain.RideStatus.AVAILABLE)
                .filter(ride -> ride.getAvailableSeats() >= seats)
                .filter(ride -> travelDate == null
                        || ride.getTravelDate().equals(travelDate))
                .filter(ride -> origin == null || origin.isBlank()
                        || ride.getOrigin().toLowerCase()
                                .contains(origin.trim().toLowerCase()))
                .filter(ride -> destination == null || destination.isBlank()
                        || ride.getDestination().toLowerCase()
                                .contains(destination.trim().toLowerCase()))
                .sorted(Comparator.comparingLong(ride -> departureTime == null ? 0
                        : Math.abs(Duration.between(
                                departureTime,
                                ride.getDepartureTime()).toMinutes())))
                .toList();
    }

    public RideRequest requestSeats(Long rideId, Long passengerId, int seats) {

        Ride ride = rides.findById(rideId)
                .orElseThrow(() -> new ApiException.NotFound("Ride not found"));

        if (ride.getRiderId().equals(passengerId)) {
            throw new ApiException.Conflict("You cannot request your own ride");
        }

        if (ride.getStatus() == Domain.RideStatus.CANCELLED
                || ride.getStatus() == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict("Ride is not available");
        }

        if (seats < 1 || seats > ride.getTotalSeats()) {
            throw new ApiException.Conflict("Invalid seat count");
        }

        boolean existing = requests.findAll().stream()
                .anyMatch(request -> request.getRideId().equals(rideId)
                        && request.getPassengerId().equals(passengerId)
                        && (request.getStatus() == Domain.RequestStatus.PENDING
                                || request.getStatus() == Domain.RequestStatus.WAITING_LIST
                                || request.getStatus() == Domain.RequestStatus.AWAITING_CONFIRMATION
                                || request.getStatus() == Domain.RequestStatus.CONFIRMED));

        if (existing) {
            throw new ApiException.Conflict(
                    "You already have an active request for this ride");
        }

        Domain.RequestStatus status = ride.getAvailableSeats() >= seats
                ? Domain.RequestStatus.PENDING
                : Domain.RequestStatus.WAITING_LIST;

        RideRequest request = new RideRequest(
                rideId, passengerId, seats, status);

        return requests.save(request);
    }

    public RideRequest acceptRequest(Long requestId, Long riderId) {

        RideRequest request = getRequest(requestId);

        Ride ride = getRide(request.getRideId());

        if (!ride.getRiderId().equals(riderId)) {
            throw new ApiException.Conflict(
                    "Only the ride owner can accept requests");
        }

        if (ride.getAvailableSeats() < request.getSeatsRequested()) {
            throw new ApiException.Conflict("Not enough available seats");
        }

        ride.reserve(request.getSeatsRequested());

        LocalDateTime deadline = LocalDateTime.now().plusMinutes(confirmationWindowMinutes);

        request.accept(deadline);

        rides.save(ride);
        return requests.save(request);
    }

    public RideRequest rejectRequest(Long requestId, Long riderId) {

        RideRequest request = getRequest(requestId);
        Ride ride = getRide(request.getRideId());

        if (!ride.getRiderId().equals(riderId)) {
            throw new ApiException.Conflict(
                    "Only the ride owner can reject requests");
        }

        request.reject();
        return requests.save(request);
    }

    public RideRequest confirmRequest(Long requestId, Long userId) {

        RideRequest request = getRequest(requestId);
        Ride ride = getRide(request.getRideId());

        boolean isRider = ride.getRiderId().equals(userId);
        boolean isPassenger = request.getPassengerId().equals(userId);

        if (!isRider && !isPassenger) {
            throw new ApiException.Conflict(
                    "You are not part of this ride request");
        }

        boolean valid = request.confirm(isRider, LocalDateTime.now());

        if (!valid && request.releaseOnce()) {
            ride.release(request.getSeatsRequested());
            rides.save(ride);
        }

        return requests.save(request);
    }

    public RideRequest cancelRequest(Long requestId, Long passengerId) {

        RideRequest request = getRequest(requestId);

        if (!request.getPassengerId().equals(passengerId)) {
            throw new ApiException.Conflict(
                    "Only the passenger can cancel this request");
        }

        Ride ride = getRide(request.getRideId());

        boolean release = request.cancel();

        if (release) {
            ride.release(request.getSeatsRequested());
            rides.save(ride);
        }

        requests.save(request);

        promoteWaitingList(ride);

        return request;
    }

    public Ride cancelRide(Long rideId, Long riderId) {

        Ride ride = getRide(rideId);

        if (!ride.getRiderId().equals(riderId)) {
            throw new ApiException.Conflict(
                    "Only the ride owner can cancel this ride");
        }

        List<RideRequest> rideRequests = requests.findAll().stream()
                .filter(request -> request.getRideId().equals(rideId))
                .toList();

        for (RideRequest request : rideRequests) {
            request.cancelForRide();
            requests.save(request);
        }

        ride.cancel();
        return rides.save(ride);
    }

    public Ride completeRide(Long rideId, Long riderId) {

        Ride ride = getRide(rideId);

        if (!ride.getRiderId().equals(riderId)) {
            throw new ApiException.Conflict(
                    "Only the ride owner can complete this ride");
        }

        ride.complete();
        return rides.save(ride);
    }

    @Scheduled(fixedDelay = 30000)
    public void expireStaleConfirmations() {

        LocalDateTime now = LocalDateTime.now();

        List<RideRequest> allRequests = requests.findAll();

        for (RideRequest request : allRequests) {

            if (request.expire(now) && request.releaseOnce()) {

                Ride ride = getRide(request.getRideId());

                ride.release(request.getSeatsRequested());

                rides.save(ride);
                requests.save(request);

                promoteWaitingList(ride);
            }
        }
    }

    private void promoteWaitingList(Ride ride) {

        if (ride.getStatus() == Domain.RideStatus.CANCELLED
                || ride.getStatus() == Domain.RideStatus.COMPLETED) {
            return;
        }

        List<RideRequest> waiting = requests.findAll().stream()
                .filter(request -> request.getRideId().equals(ride.getId())
                        && request.getStatus() == Domain.RequestStatus.WAITING_LIST)
                .sorted(Comparator.comparing(
                        RideRequest::getCreatedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        for (RideRequest request : waiting) {

            if (ride.getAvailableSeats() < request.getSeatsRequested()) {
                break;
            }

            ride.reserve(request.getSeatsRequested());

            request.accept(LocalDateTime.now()
                    .plusMinutes(confirmationWindowMinutes));

            requests.save(request);
        }

        rides.save(ride);
    }

    private Ride getRide(Long rideId) {
        return rides.findById(rideId)
                .orElseThrow(() -> new ApiException.NotFound("Ride not found"));
    }

    private RideRequest getRequest(Long requestId) {
        return requests.findById(requestId)
                .orElseThrow(() -> new ApiException.NotFound("Request not found"));
    }
}
