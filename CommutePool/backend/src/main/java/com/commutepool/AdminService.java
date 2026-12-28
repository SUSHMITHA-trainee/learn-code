package com.commutepool;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class AdminService {
    private final UserRepository users;
    private final RideRepository rides;
    private final RideRequestRepository requests;

    public AdminService(UserRepository users, RideRepository rides, RideRequestRepository requests) {
        this.users = users;
        this.rides = rides;
        this.requests = requests;
    }

    @Transactional(readOnly = true)
    public List<UserAccount> allUsers() {
        return users.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public List<UserAccount> usersByRole(Role role) {
        if (role == null) {
            throw new ApiException.BadRequest("Role is required");
        }

        return users.findAllByRole(role);
    }

    @Transactional
    public UserAccount updateUser(Long id, String name, String phone) {
        UserAccount user = getUser(id);
        user.updateByAdmin(name, phone);
        return user;
    }

    @Transactional
    public UserAccount changeRole(Long id, Role role) {
        if (role == null) {
            throw new ApiException.BadRequest("Role is required");
        }

        if (role == Role.ADMIN) {
            throw new ApiException.Forbidden("Use the protected admin promotion process");
        }

        UserAccount user = getUser(id);
        if (user.hasRole(role)) {
            throw new ApiException.Conflict(
                    "User already has this role");
        }
        user.addRole(role);
        return user;
    }

    @Transactional
    public UserAccount removeRole(Long id, Role role) {
        if (role == null || role == Role.ADMIN) {
            throw new ApiException.Forbidden("ADMIN role cannot be removed through this operation");
        }

        UserAccount user = getUser(id);

        if (!user.hasRole(role)) {
            throw new ApiException.NotFound("User does not have this role");
        }
        user.removeRole(role);
        return user;
    }

    @Transactional
    public UserAccount deactivateUser(Long id) {
        UserAccount user = getUser(id);
        if (user.hasRole(Role.ADMIN)) {
            throw new ApiException.Forbidden("Admin accounts cannot be deactivated through this operation");
        }
        user.deactivate();
        return user;
    }

    @Transactional
    public UserAccount activateUser(Long id) {
        UserAccount user = getUser(id);
        user.activate();
        return user;
    }

    @Transactional
    public void deleteUser(Long id) {
        UserAccount user = getUser(id);

        if (user.hasRole(Role.ADMIN)) {
            throw new ApiException.Forbidden("Admin accounts cannot be deleted through this operation");
        }

        boolean hasRides = rides.existsByRiderId(id);
        boolean hasRequests = requests.existsByPassengerId(id);

        if (hasRides || hasRequests) {
            throw new ApiException.Conflict(
                    "User has ride history. Deactivate the account instead.");
        }
        users.delete(user);
    }

    @Transactional(readOnly = true)
    public List<Ride> allRides() {
        return rides.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    @Transactional
    public Ride updateRide(Long id, RideService.RideInput input) {
        Ride ride = getRide(id);
        ride.updateByAdmin(
                input.origin(),
                input.destination(),
                input.travelDate(),
                input.departureTime(),
                input.vehicleType(),
                input.totalSeats(),
                input.farePerSeat());
        return ride;
    }

    @Transactional
    public void cancelRide(Long id) {
        Ride ride = rides.findLocked(id).orElseThrow(() -> new ApiException.NotFound("Ride not found"));

        if (ride.getStatus() == Domain.RideStatus.CANCELLED) {
            throw new ApiException.Conflict("Ride is already cancelled");
        }

        for (RideRequest request : requests.findByRideIdOrderByCreatedAtAsc(id)) {
            request.cancelForRide();
        }
        ride.cancelByAdmin();
    }

    @Transactional
    public void deleteRide(Long id) {
        Ride ride = getRide(id);
        if (requests.existsByRideId(id)) {
            throw new ApiException.Conflict("Ride has request history. Cancel it instead of deleting.");
        }
        rides.delete(ride);
    }

    @Transactional(readOnly = true)
    public List<RideRequest> allRequests() {
        return requests.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> dashboard() {
        long totalUsers = users.count();
        long activeUsers = users.countByAccountStatus("ACTIVE");
        long totalRides = rides.count();
        long totalRequests = requests.count();

        return Map.of(
                "totalUsers", totalUsers,
                "activeUsers", activeUsers,
                "inactiveUsers", totalUsers - activeUsers,
                "totalRides", totalRides,
                "totalRequests", totalRequests);
    }

    private UserAccount getUser(Long id) {
        return users.findById(id).orElseThrow(() -> new ApiException.NotFound("User not found"));
    }

    private Ride getRide(Long id) {
        return rides.findById(id).orElseThrow(() -> new ApiException.NotFound("Ride not found"));
    }
}
