package com.commutepool;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.util.*;

@RestControllerAdvice
class ControllerSupport {
}

@RestController
@RequestMapping("/api/profile")
class ProfileController {

    private final UserRepository users;

    ProfileController(UserRepository u) {
        users = u;
    }

    @GetMapping
    public Object me(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long id) {

        UserAccount u = users.findById(id)
                .orElseThrow(() -> new ApiException.NotFound("User not found"));

        return Map.of(
                "id", u.getId(),
                "fullName", u.getFullName(),
                "email", u.getEmail(),
                "phone", u.getPhone() == null ? "" : u.getPhone());
    }

    record ProfileUpdate(
            @NotBlank @Size(min = 2, max = 100) String fullName,
            @Size(max = 25) String phone) {
    }

    @PutMapping
    public Object update(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long id,
            @Valid @RequestBody ProfileUpdate x) {

        UserAccount u = users.findById(id)
                .orElseThrow(() -> new ApiException.NotFound("User not found"));

        u.update(x.fullName().trim(), x.phone());

        return Map.of(
                "id", u.getId(),
                "fullName", u.getFullName(),
                "email", u.getEmail(),
                "phone", u.getPhone() == null ? "" : u.getPhone());
    }
}

@RestController
@RequestMapping("/api/rides")
class RideController {

    private final RideService service;
    private final RideRepository rides;

    RideController(RideService s, RideRepository r) {
        service = s;
        rides = r;
    }

    @PostMapping
    public Ride create(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long id,
            @Valid @RequestBody RideService.RideInput x) {

        return service.create(id, x);
    }

    @GetMapping("/{id}")
    public Ride get(@PathVariable Long id) {
        return rides.findById(id)
                .orElseThrow(() -> new ApiException.NotFound("Ride not found"));
    }

    @GetMapping("/mine")
    public List<Ride> mine(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long id) {

        return service.mine(id);
    }

    @GetMapping("/search")
    public List<Ride> search(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,

            @RequestParam(required = false) String origin,
            @RequestParam(required = false) String destination,

            @RequestParam Double originLat,
            @RequestParam Double originLng,

            @RequestParam Double destinationLat,
            @RequestParam Double destinationLng,

            @RequestParam LocalDate date,
            @RequestParam(required = false) LocalTime time,
            @RequestParam(defaultValue = "1") Integer seats) {

        return service.search(
                user,
                origin,
                destination,
                originLat,
                originLng,
                destinationLat,
                destinationLng,
                date,
                time,
                seats);
    }

    @PutMapping("/{id}")
    public Ride update(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long id,
            @Valid @RequestBody RideService.RideInput x) {

        return service.update(user, id, x);
    }

    @DeleteMapping("/{id}")
    public Map<String, String> cancel(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long id) {

        service.cancel(user, id);
        return Map.of("message", "Ride cancelled");
    }

    @PostMapping("/{id}/complete")
    public Map<String, String> complete(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long id) {

        service.complete(user, id);
        return Map.of("message", "Ride marked completed");
    }
}

@RestController
@RequestMapping("/api")
class RequestController {

    private final RequestService service;

    RequestController(RequestService s) {
        service = s;
    }

    record CreateRequest(
            @Min(1) @Max(8) int seats,
            @NotNull Double pickupLat,
            @NotNull Double pickupLng,
            @NotNull Double destinationLat,
            @NotNull Double destinationLng) {
    }

    @PostMapping("/rides/{rideId}/requests")
    public RideRequest request(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long rideId,
            @Valid @RequestBody CreateRequest x) {

        return service.request(
                user,
                rideId,
                x.seats(),
                x.pickupLat(),
                x.pickupLng(),
                x.destinationLat(),
                x.destinationLng());
    }

    @GetMapping("/rides/{rideId}/requests")
    public List<RequestService.RequestView> forRide(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long rideId) {

        return service.forRide(user, rideId);
    }

    @PostMapping("/rides/{rideId}/requests/{requestId}/accept")
    public RideRequest accept(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long rideId,
            @PathVariable Long requestId) {

        return service.accept(user, rideId, requestId);
    }

    @PostMapping("/rides/{rideId}/requests/{requestId}/reject")
    public RideRequest reject(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long rideId,
            @PathVariable Long requestId) {

        return service.reject(user, rideId, requestId);
    }

    @GetMapping("/requests/mine")
    public List<RequestService.RequestView> mine(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user) {

        return service.mine(user);
    }

    @PostMapping("/requests/{id}/confirm")
    public RideRequest confirm(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long id) {

        return service.confirm(user, id);
    }

    @PostMapping("/requests/{id}/cancel")
    public RideRequest cancel(
            @org.springframework.security.core.annotation.AuthenticationPrincipal(expression = "id") Long user,
            @PathVariable Long id) {

        return service.cancel(user, id);
    }
}

/**
 * Location search using the free Open-Meteo Geocoding API.
 * No API key is required.
 */
@RestController
@RequestMapping("/api/locations")
class LocationController {

    private final RestClient restClient;

    LocationController(RestClient.Builder builder) {
        this.restClient = builder.build();
    }

    @GetMapping("/autocomplete")
    public Map<String, Object> autocomplete(
            @RequestParam(name = "input") String input) {

        String query = input == null ? "" : input.trim();

        if (query.length() < 2) {
            return Map.of("suggestions", List.of());
        }

        try {
            Map<?, ?> response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("geocoding-api.open-meteo.com")
                            .path("/v1/search")
                            .queryParam("name", query)
                            .queryParam("count", 8)
                            .queryParam("language", "en")
                            .queryParam("format", "json")
                            .queryParam("countryCode", "IN")
                            .build())
                    .retrieve()
                    .body(Map.class);

            List<Map<String, Object>> suggestions = new ArrayList<>();

            if (response != null
                    && response.get("results") instanceof List<?> results) {

                for (Object item : results) {

                    if (!(item instanceof Map<?, ?> place)) {
                        continue;
                    }

                    Object id = place.get("id");
                    Object name = place.get("name");
                    Object latitude = place.get("latitude");
                    Object longitude = place.get("longitude");

                    if (id == null || name == null
                            || !(latitude instanceof Number)
                            || !(longitude instanceof Number)) {
                        continue;
                    }

                    List<String> parts = new ArrayList<>();

                    addPart(parts, name);
                    addPart(parts, place.get("admin2"));
                    addPart(parts, place.get("admin1"));
                    addPart(parts, place.get("country"));

                    Map<String, Object> suggestion = new LinkedHashMap<>();

                    suggestion.put("id", id.toString());
                    suggestion.put("label", String.join(", ", parts));
                    suggestion.put(
                            "latitude",
                            ((Number) latitude).doubleValue());
                    suggestion.put(
                            "longitude",
                            ((Number) longitude).doubleValue());

                    suggestions.add(suggestion);
                }
            }

            return Map.of("suggestions", suggestions);

        } catch (Exception ex) {

            System.err.println(
                    "Open-Meteo location search failed: " + ex.getMessage());

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Location search service is unavailable.");
        }
    }

    private void addPart(List<String> parts, Object value) {

        if (value == null) {
            return;
        }

        String text = value.toString().trim();

        if (!text.isBlank() && !parts.contains(text)) {
            parts.add(text);
        }
    }
}