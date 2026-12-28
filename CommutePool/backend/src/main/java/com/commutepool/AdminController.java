package com.commutepool;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService admin;

    public AdminController(AdminService admin) {
        this.admin = admin;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        return admin.dashboard();
    }

    @GetMapping("/users")
    public List<Map<String, Object>> allUsers() {
        return admin.allUsers()
                .stream()
                .map(this::userResponse)
                .toList();
    }

    @GetMapping("/users/role/{role}")
    public List<Map<String, Object>> usersByRole(
            @PathVariable Role role) {

        return admin.usersByRole(role)
                .stream()
                .map(this::userResponse)
                .toList();
    }

    record UserUpdate(
            @NotBlank @Size(min = 2, max = 100) String fullName,
            @Size(max = 25) String phone) {
    }

    @PutMapping("/users/{id}")
    public Map<String, Object> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody UserUpdate request) {

        return userResponse(
                admin.updateUser(
                        id,
                        request.fullName(),
                        request.phone()));
    }

    @PostMapping("/users/{id}/roles/{role}")
    public Map<String, Object> addRole(
            @PathVariable Long id,
            @PathVariable Role role) {

        return userResponse(admin.changeRole(id, role));
    }

    @DeleteMapping("/users/{id}/roles/{role}")
    public Map<String, Object> removeRole(
            @PathVariable Long id,
            @PathVariable Role role) {

        return userResponse(admin.removeRole(id, role));
    }

    @PostMapping("/users/{id}/deactivate")
    public Map<String, Object> deactivateUser(
            @PathVariable Long id) {

        return userResponse(admin.deactivateUser(id));
    }

    @PostMapping("/users/{id}/activate")
    public Map<String, Object> activateUser(
            @PathVariable Long id) {

        return userResponse(admin.activateUser(id));
    }

    @DeleteMapping("/users/{id}")
    public Map<String, String> deleteUser(
            @PathVariable Long id) {

        admin.deleteUser(id);

        return Map.of(
                "message",
                "User deleted successfully");
    }

    @GetMapping("/rides")
    public List<Ride> allRides() {
        return admin.allRides();
    }

    @PutMapping("/rides/{id}")
    public Ride updateRide(
            @PathVariable Long id,
            @Valid @RequestBody RideService.RideInput request) {

        return admin.updateRide(id, request);
    }

    @PostMapping("/rides/{id}/cancel")
    public Map<String, String> cancelRide(
            @PathVariable Long id) {

        admin.cancelRide(id);

        return Map.of(
                "message",
                "Ride cancelled successfully");
    }

    @DeleteMapping("/rides/{id}")
    public Map<String, String> deleteRide(
            @PathVariable Long id) {

        admin.deleteRide(id);

        return Map.of(
                "message",
                "Ride deleted successfully");
    }

    @GetMapping("/requests")
    public List<RideRequest> allRequests() {
        return admin.allRequests();
    }

    private Map<String, Object> userResponse(UserAccount user) {

        return Map.of(
                "id", user.getId(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "phone", user.getPhone() == null ? "" : user.getPhone(),
                "accountStatus", user.getAccountStatus(),
                "roles", user.getRoles(),
                "createdAt", user.getCreatedAt() == null
                        ? ""
                        : user.getCreatedAt().toString());
    }
}
