
package com.commutepool;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RideRepository extends JpaRepository<Ride, Long> {

    List<Ride> findByRiderIdOrderByTravelDateDesc(Long riderId);

    List<Ride> findByTravelDateAndStatus(
            LocalDate travelDate,
            Domain.RideStatus status);

    List<Ride> findByTravelDateAndStatusIn(
            LocalDate travelDate,
            Collection<Domain.RideStatus> statuses);

    boolean existsByRiderId(Long riderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Ride r WHERE r.id = :rideId")
    Optional<Ride> findLocked(@Param("rideId") Long rideId);
}
