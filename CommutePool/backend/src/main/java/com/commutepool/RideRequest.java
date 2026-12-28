
package com.commutepool;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "Ride_Requests", schema = "dbo")
public class RideRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "request_id")
    private Long id;

    @Column(name = "ride_id", nullable = false)
    private Long rideId;

    @Column(name = "passenger_id", nullable = false)
    private Long passengerId;

    @Column(name = "seats_requested", nullable = false)
    private int seatsRequested;

    @Column(name = "pickup_latitude", precision = 10, scale = 7)
    private BigDecimal pickupLatitude;

    @Column(name = "pickup_longitude", precision = 10, scale = 7)
    private BigDecimal pickupLongitude;

    @Column(name = "destination_latitude", precision = 10, scale = 7)
    private BigDecimal destinationLatitude;

    @Column(name = "destination_longitude", precision = 10, scale = 7)
    private BigDecimal destinationLongitude;

    @Column(name = "distance_km", precision = 10, scale = 2)
    private BigDecimal distanceKm;

    @Column(name = "fare_per_seat", precision = 10, scale = 2)
    private BigDecimal farePerSeat;

    @Enumerated(EnumType.STRING)
    @Column(name = "request_status", nullable = false, length = 30)
    private Domain.RequestStatus status;

    @Column(name = "rider_confirmed")
    private boolean riderConfirmed;

    @Column(name = "passenger_confirmed")
    private boolean passengerConfirmed;

    @Column(name = "reservation_released")
    private boolean seatReleased;

    @Column(name = "confirmation_deadline")
    private LocalDateTime confirmationDeadline;

    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    @Column(name = "confirmed_at")
    private LocalDateTime confirmedAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    protected RideRequest() {
    }

    public RideRequest(
            Long ride,
            Long passenger,
            int seats,
            Domain.RequestStatus status) {

        if (ride == null || passenger == null) {
            throw new IllegalArgumentException(
                    "Ride and passenger IDs are required");
        }

        if (seats < 1) {
            throw new IllegalArgumentException(
                    "Requested seats must be at least 1");
        }

        if (status == null) {
            throw new IllegalArgumentException(
                    "Request status is required");
        }

        this.rideId = ride;
        this.passengerId = passenger;
        this.seatsRequested = seats;
        this.status = status;
    }

    public RideRequest(
            Long ride,
            Long passenger,
            int seats,
            Domain.RequestStatus status,
            Double pickupLat,
            Double pickupLng,
            Double destinationLat,
            Double destinationLng,
            BigDecimal distanceKm,
            BigDecimal farePerSeat) {

        this(ride, passenger, seats, status);

        this.pickupLatitude = toCoordinate(pickupLat);
        this.pickupLongitude = toCoordinate(pickupLng);
        this.destinationLatitude = toCoordinate(destinationLat);
        this.destinationLongitude = toCoordinate(destinationLng);

        if (distanceKm == null || distanceKm.signum() <= 0) {
            throw new IllegalArgumentException(
                    "A valid passenger distance is required");
        }

        if (farePerSeat == null || farePerSeat.signum() < 0) {
            throw new IllegalArgumentException(
                    "A valid passenger fare is required");
        }

        this.distanceKm = distanceKm;
        this.farePerSeat = farePerSeat;
    }

    private BigDecimal toCoordinate(Double value) {

        if (value == null || !Double.isFinite(value)) {
            throw new IllegalArgumentException(
                    "Valid location coordinates are required");
        }

        return BigDecimal.valueOf(value);
    }

    /**
     * Accepts a request and reserves it for dual confirmation.
     */
    public void accept(LocalDateTime deadline) {

        if (status != Domain.RequestStatus.PENDING
                && status != Domain.RequestStatus.WAITING_LIST) {

            throw new ApiException.Conflict(
                    "Request cannot be accepted");
        }

        if (deadline == null
                || !deadline.isAfter(LocalDateTime.now())) {

            throw new ApiException.BadRequest(
                    "Confirmation deadline must be in the future");
        }

        status = Domain.RequestStatus.AWAITING_CONFIRMATION;

        confirmationDeadline = deadline;
        acceptedAt = LocalDateTime.now();

        riderConfirmed = false;
        passengerConfirmed = false;

        seatReleased = false;
        confirmedAt = null;
    }

    /**
     * Moves a pending request to the waiting list when
     * the ride no longer has enough seats for this request.
     */
    public void moveToWaitingList() {

        if (status != Domain.RequestStatus.PENDING) {
            return;
        }

        status = Domain.RequestStatus.WAITING_LIST;
    }

    /**
     * Rejects a pending or waitlisted request.
     */
    public void reject() {

        if (status != Domain.RequestStatus.PENDING
                && status != Domain.RequestStatus.WAITING_LIST) {

            throw new ApiException.Conflict(
                    "Request cannot be rejected");
        }

        status = Domain.RequestStatus.REJECTED;
    }

    /**
     * Records confirmation by either the rider or passenger.
     *
     * Returns false only when the confirmation deadline has
     * expired. Returns true while confirmation is still valid,
     * including when only one party has confirmed.
     */
    public boolean confirm(boolean rider, LocalDateTime now) {

        if (status != Domain.RequestStatus.AWAITING_CONFIRMATION) {

            throw new ApiException.Conflict(
                    "Request is not awaiting confirmation");
        }

        if (now == null) {
            throw new ApiException.BadRequest(
                    "Confirmation time is required");
        }

        if (confirmationDeadline == null
                || !now.isBefore(confirmationDeadline)) {

            status = Domain.RequestStatus.EXPIRED;
            return false;
        }

        if (rider) {
            riderConfirmed = true;
        } else {
            passengerConfirmed = true;
        }

        if (riderConfirmed && passengerConfirmed) {

            status = Domain.RequestStatus.CONFIRMED;
            confirmedAt = now;
        }

        return true;
    }

    /**
     * Ensures seats are released only once.
     */
    public boolean releaseOnce() {

        if (seatReleased) {
            return false;
        }

        seatReleased = true;
        return true;
    }

    /**
     * Expires a request whose confirmation deadline has passed.
     */
    public boolean expire(LocalDateTime now) {

        if (status == Domain.RequestStatus.AWAITING_CONFIRMATION
                && confirmationDeadline != null
                && now != null
                && !now.isBefore(confirmationDeadline)) {

            status = Domain.RequestStatus.EXPIRED;
            return true;
        }

        return false;
    }

    /**
     * Cancels a passenger's request.
     *
     * Returns true only when previously reserved seats
     * must be released.
     */
    public boolean cancel() {

        if (status == Domain.RequestStatus.CANCELLED
                || status == Domain.RequestStatus.REJECTED
                || status == Domain.RequestStatus.EXPIRED) {

            return false;
        }

        boolean held = status == Domain.RequestStatus.AWAITING_CONFIRMATION
                || status == Domain.RequestStatus.CONFIRMED;

        status = Domain.RequestStatus.CANCELLED;

        return held && releaseOnce();
    }

    /**
     * Cancels requests when the rider cancels the entire ride.
     */
    public boolean cancelForRide() {

        boolean held = status == Domain.RequestStatus.AWAITING_CONFIRMATION
                || status == Domain.RequestStatus.CONFIRMED;

        if (status == Domain.RequestStatus.PENDING
                || status == Domain.RequestStatus.WAITING_LIST
                || held) {

            status = Domain.RequestStatus.CANCELLED;

            return held && releaseOnce();
        }

        return false;
    }

    public Long getId() {
        return id;
    }

    public Long getRideId() {
        return rideId;
    }

    public Long getPassengerId() {
        return passengerId;
    }

    public int getSeatsRequested() {
        return seatsRequested;
    }

    public BigDecimal getPickupLatitude() {
        return pickupLatitude;
    }

    public BigDecimal getPickupLongitude() {
        return pickupLongitude;
    }

    public BigDecimal getDestinationLatitude() {
        return destinationLatitude;
    }

    public BigDecimal getDestinationLongitude() {
        return destinationLongitude;
    }

    public BigDecimal getDistanceKm() {
        return distanceKm;
    }

    public BigDecimal getFarePerSeat() {
        return farePerSeat;
    }

    public Domain.RequestStatus getStatus() {
        return status;
    }

    public boolean isRiderConfirmed() {
        return riderConfirmed;
    }

    public boolean isPassengerConfirmed() {
        return passengerConfirmed;
    }

    public boolean isSeatReleased() {
        return seatReleased;
    }

    public LocalDateTime getConfirmationDeadline() {
        return confirmationDeadline;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getAcceptedAt() {
        return acceptedAt;
    }

    public LocalDateTime getConfirmedAt() {
        return confirmedAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
