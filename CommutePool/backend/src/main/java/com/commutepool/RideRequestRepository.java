
package com.commutepool;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RideRequestRepository
        extends JpaRepository<RideRequest, Long> {

    boolean existsByRideIdAndPassengerIdAndStatusIn(
            Long rideId,
            Long passengerId,
            List<Domain.RequestStatus> statuses);

    List<RideRequest> findByRideIdOrderByCreatedAtAsc(
            Long rideId);

    Optional<RideRequest> findByIdAndRideId(
            Long id,
            Long rideId);

    List<RideRequest> findByPassengerIdOrderByCreatedAtDesc(
            Long passengerId);

    List<RideRequest> findByStatusAndConfirmationDeadlineBefore(
            Domain.RequestStatus status,
            LocalDateTime deadline);

    boolean existsByPassengerId(Long passengerId);

    boolean existsByRideId(Long rideId);
}
