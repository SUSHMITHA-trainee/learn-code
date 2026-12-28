
package com.commutepool;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;

@Entity
@Table(name = "Rides", schema = "dbo")
public class Ride {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ride_id")
    private Long id;

    @Column(name = "rider_id", nullable = false)
    private Long riderId;

    @Column(nullable = false, length = 200)
    private String origin;

    @Column(name = "origin_latitude", precision = 10, scale = 7)
    private BigDecimal originLatitude;

    @Column(name = "origin_longitude", precision = 10, scale = 7)
    private BigDecimal originLongitude;

    @Column(nullable = false, length = 200)
    private String destination;

    @Column(name = "destination_latitude", precision = 10, scale = 7)
    private BigDecimal destinationLatitude;

    @Column(name = "destination_longitude", precision = 10, scale = 7)
    private BigDecimal destinationLongitude;

    @Column(name = "travel_date", nullable = false)
    private LocalDate travelDate;

    @Column(name = "departure_time", nullable = false)
    private LocalTime departureTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", nullable = false, length = 30)
    private Domain.VehicleType vehicleType;

    @Column(name = "vehicle_model", length = 100)
    private String vehicleModel;

    @Column(name = "total_seats", nullable = false)
    private int totalSeats;

    @Column(name = "available_seats", nullable = false)
    private int availableSeats;

    @Column(name = "fare_per_seat", nullable = false, precision = 10, scale = 2)
    private BigDecimal farePerSeat;

    @Column(name = "additional_notes", length = 500)
    private String additionalNotes;

    @Enumerated(EnumType.STRING)
    @Column(name = "ride_status", length = 20, nullable = false)
    private Domain.RideStatus status = Domain.RideStatus.AVAILABLE;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    protected Ride() {
    }

    public Ride(
            Long riderId,
            String origin,
            String destination,
            LocalDate date,
            LocalTime time,
            Domain.VehicleType vehicle,
            int seats,
            BigDecimal fare,
            Double olat,
            Double olng,
            Double dlat,
            Double dlng) {

        if (riderId == null) {
            throw new ApiException.BadRequest(
                    "Rider ID is required");
        }

        validateRideDetails(
                origin, destination, date, time,
                vehicle, seats, fare);

        validateCoordinates(olat, olng, "Origin");
        validateCoordinates(dlat, dlng, "Destination");

        this.riderId = riderId;
        this.origin = origin.trim();
        this.destination = destination.trim();

        this.travelDate = date;
        this.departureTime = time;
        this.vehicleType = vehicle;

        this.totalSeats = seats;
        this.availableSeats = seats;
        this.farePerSeat = fare;

        this.originLatitude = decimal(olat);
        this.originLongitude = decimal(olng);
        this.destinationLatitude = decimal(dlat);
        this.destinationLongitude = decimal(dlng);

        this.status = Domain.RideStatus.AVAILABLE;
    }

    private static BigDecimal decimal(Double value) {
        return value == null
                ? null
                : BigDecimal.valueOf(value);
    }

    private static void validateRideDetails(
            String origin,
            String destination,
            LocalDate date,
            LocalTime time,
            Domain.VehicleType vehicle,
            int seats,
            BigDecimal fare) {

        if (origin == null || origin.isBlank()
                || destination == null || destination.isBlank()) {

            throw new ApiException.BadRequest(
                    "Origin and destination are required");
        }

        if (origin.trim().length() > 200
                || destination.trim().length() > 200) {

            throw new ApiException.BadRequest(
                    "Origin and destination cannot exceed 200 characters");
        }

        if (origin.trim().equalsIgnoreCase(destination.trim())) {
            throw new ApiException.BadRequest(
                    "Origin and destination must differ");
        }

        if (date == null || date.isBefore(LocalDate.now())) {
            throw new ApiException.BadRequest(
                    "Travel date cannot be in the past");
        }

        if (time == null || vehicle == null) {
            throw new ApiException.BadRequest(
                    "Departure time and vehicle type are required");
        }

        if (seats < 1 || seats > 8) {
            throw new ApiException.BadRequest(
                    "Total seats must be between 1 and 8");
        }

        if (fare == null || fare.signum() < 0
                || fare.scale() > 2
                || fare.precision() > 10) {

            throw new ApiException.BadRequest(
                    "Invalid fare per seat");
        }
    }

    private static void validateCoordinates(
            Double latitude,
            Double longitude,
            String location) {

        if (latitude == null || longitude == null) {
            throw new ApiException.BadRequest(
                    location + " coordinates are required");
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

    public void update(
            String o,
            String d,
            LocalDate date,
            LocalTime time,
            Domain.VehicleType vehicle,
            int seats,
            BigDecimal fare,
            Double olat,
            Double olng,
            Double dlat,
            Double dlng,
            int committed) {

        ensureEditable();

        validateRideDetails(
                o, d, date, time, vehicle, seats, fare);

        validateCoordinates(olat, olng, "Origin");
        validateCoordinates(dlat, dlng, "Destination");

        if (committed < 0 || committed != totalSeats - availableSeats) {
            throw new ApiException.Conflict(
                    "Ride seat reservation information is inconsistent");
        }

        if (seats < committed) {
            throw new ApiException.Conflict(
                    "Seat capacity cannot be lower than reserved and confirmed seats");
        }

        totalSeats = seats;
        availableSeats = seats - committed;

        origin = o.trim();
        destination = d.trim();

        travelDate = date;
        departureTime = time;
        vehicleType = vehicle;
        farePerSeat = fare;

        originLatitude = decimal(olat);
        originLongitude = decimal(olng);
        destinationLatitude = decimal(dlat);
        destinationLongitude = decimal(dlng);

        refresh();
    }

    public void updateByAdmin(
            String o,
            String d,
            LocalDate date,
            LocalTime time,
            Domain.VehicleType vehicle,
            int seats,
            BigDecimal fare) {

        ensureEditable();

        validateRideDetails(
                o, d, date, time, vehicle, seats, fare);

        int committed = totalSeats - availableSeats;

        if (seats < committed) {
            throw new ApiException.Conflict(
                    "Seat capacity cannot be lower than reserved seats");
        }

        totalSeats = seats;
        availableSeats = seats - committed;

        origin = o.trim();
        destination = d.trim();

        travelDate = date;
        departureTime = time;
        vehicleType = vehicle;
        farePerSeat = fare;

        refresh();
    }

    private void ensureEditable() {

        if (status == Domain.RideStatus.CANCELLED
                || status == Domain.RideStatus.COMPLETED) {

            throw new ApiException.Conflict(
                    "Closed rides cannot be edited");
        }
    }

    /**
     * Reserves seats when the rider accepts a request.
     */
    public void reserve(int seats) {

        if (status != Domain.RideStatus.AVAILABLE
                || seats < 1
                || availableSeats < seats) {

            throw new ApiException.Conflict(
                    "Ride has insufficient available seats");
        }

        availableSeats -= seats;

        refresh();
    }

    /**
     * Releases previously reserved seats.
     */
    public void release(int seats) {

        if (status == Domain.RideStatus.CANCELLED
                || status == Domain.RideStatus.COMPLETED) {
            return;
        }

        if (seats < 1) {
            throw new ApiException.BadRequest(
                    "Released seat count must be positive");
        }

        if (availableSeats + seats > totalSeats) {
            throw new ApiException.Conflict(
                    "Seat release would exceed total ride capacity");
        }

        availableSeats += seats;

        refresh();
    }

    /**
     * Cancels the ride.
     */
    public void cancel() {

        if (status == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict(
                    "Ride is already cancelled");
        }

        if (status == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict(
                    "Completed ride cannot be cancelled");
        }

        status = Domain.RideStatus.CANCELLED;
        availableSeats = 0;
    }

    public void cancelByAdmin() {
        cancel();
    }

    /**
     * Marks the ride as completed.
     */
    public void complete() {

        if (status == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict(
                    "Cancelled ride cannot be completed");
        }

        if (status == Domain.RideStatus.COMPLETED) {
            throw new ApiException.Conflict(
                    "Ride is already completed");
        }

        status = Domain.RideStatus.COMPLETED;
    }

    /**
     * Keeps ride availability synchronized with seat count.
     */
    private void refresh() {

        if (status == Domain.RideStatus.CANCELLED
                || status == Domain.RideStatus.COMPLETED) {
            return;
        }

        status = availableSeats == 0
                ? Domain.RideStatus.FULL
                : Domain.RideStatus.AVAILABLE;
    }

    public Long getId() {
        return id;
    }

    public Long getRiderId() {
        return riderId;
    }

    public String getOrigin() {
        return origin;
    }

    public String getDestination() {
        return destination;
    }

    public LocalDate getTravelDate() {
        return travelDate;
    }

    public LocalTime getDepartureTime() {
        return departureTime;
    }

    public Domain.VehicleType getVehicleType() {
        return vehicleType;
    }

    public String getVehicleModel() {
        return vehicleModel;
    }

    public int getTotalSeats() {
        return totalSeats;
    }

    public int getAvailableSeats() {
        return availableSeats;
    }

    public BigDecimal getFarePerSeat() {
        return farePerSeat;
    }

    public String getAdditionalNotes() {
        return additionalNotes;
    }

    public Domain.RideStatus getStatus() {
        return status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public Double getOriginLat() {
        return originLatitude == null
                ? null
                : originLatitude.doubleValue();
    }

    public Double getOriginLng() {
        return originLongitude == null
                ? null
                : originLongitude.doubleValue();
    }

    public Double getDestinationLat() {
        return destinationLatitude == null
                ? null
                : destinationLatitude.doubleValue();
    }

    public Double getDestinationLng() {
        return destinationLongitude == null
                ? null
                : destinationLongitude.doubleValue();
    }
}
