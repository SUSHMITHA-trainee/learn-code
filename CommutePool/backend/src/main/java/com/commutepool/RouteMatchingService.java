package com.commutepool;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class RouteMatchingService {
    private static final String OSRM_HOST = "router.project-osrm.org";
    private static final BigDecimal RATE_PER_KM = new BigDecimal("10.00");

    private static final double SNAP_TOLERANCE_METRES = 100.0;

    private static final double EARTH_RADIUS_METRES = 6371000.0;

    private final RestClient restClient;

    public RouteMatchingService(RestClient.Builder builder) {
        this.restClient = builder.build();
    }

    public List<List<Double>> getDriverRouteCoordinates(Ride ride) {

        validateRideCoordinates(ride);

        List<List<Double>> geoJson = getDriverRoute(
                ride.getOriginLat(),
                ride.getOriginLng(),
                ride.getDestinationLat(),
                ride.getDestinationLng());

        List<List<Double>> leafletCoordinates = new ArrayList<>();

        for (List<Double> coordinate : geoJson) {
            leafletCoordinates.add(
                    List.of(coordinate.get(1), coordinate.get(0)));
        }

        return leafletCoordinates;
    }

    public boolean isDestinationOnDriverRoute(
            Ride ride,
            double passengerDestinationLat,
            double passengerDestinationLng) {

        validateRideCoordinates(ride);

        validateCoordinates(
                passengerDestinationLat,
                passengerDestinationLng);

        List<List<Double>> route = getDriverRoute(
                ride.getOriginLat(),
                ride.getOriginLng(),
                ride.getDestinationLat(),
                ride.getDestinationLng());

        List<Double> snapped = snapToRoad(
                passengerDestinationLat,
                passengerDestinationLng);

        double destinationProgress = getRouteProgress(
                snapped.get(1),
                snapped.get(0),
                route);

        if (destinationProgress < 0) {
            return false;
        }
        return destinationProgress > 50.0;
    }

    public BigDecimal calculatePassengerDistanceKm(
            double pickupLat,
            double pickupLng,
            double destinationLat,
            double destinationLng) {

        validateCoordinates(pickupLat, pickupLng);
        validateCoordinates(destinationLat, destinationLng);

        String coordinates = pickupLng + "," + pickupLat + ";"
                + destinationLng + "," + destinationLat;

        Map<?, ?> response;

        try {
            response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host(OSRM_HOST)
                            .path("/route/v1/driving/{coordinates}")
                            .queryParam("overview", "false")
                            .build(coordinates))
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {
            throw new ApiException.Conflict(
                    "Road distance service is temporarily unavailable");
        }

        if (response == null
                || !"Ok".equals(response.get("code"))
                || !(response.get("routes") instanceof List<?> routes)
                || routes.isEmpty()
                || !(routes.get(0) instanceof Map<?, ?> route)
                || !(route.get("distance") instanceof Number distance)) {

            throw new ApiException.Conflict(
                    "Unable to calculate passenger road distance");
        }

        double kilometres = distance.doubleValue() / 1000.0;

        if (!Double.isFinite(kilometres) || kilometres <= 0) {
            throw new ApiException.Conflict(
                    "Invalid passenger road distance");
        }

        return BigDecimal.valueOf(kilometres)
                .setScale(2, RoundingMode.HALF_UP);
    }

    public BigDecimal calculatePassengerFare(BigDecimal distanceKm) {

        if (distanceKm == null || distanceKm.signum() <= 0) {
            throw new ApiException.BadRequest(
                    "Valid passenger road distance is required");
        }

        return distanceKm
                .multiply(RATE_PER_KM)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private List<List<Double>> getDriverRoute(
            double originLat,
            double originLng,
            double destinationLat,
            double destinationLng) {

        String coordinates = originLng + "," + originLat + ";"
                + destinationLng + "," + destinationLat;

        Map<?, ?> response;

        try {
            response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host(OSRM_HOST)
                            .path("/route/v1/driving/{coordinates}")
                            .queryParam("overview", "full")
                            .queryParam("geometries", "geojson")
                            .build(coordinates))
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {
            throw new ApiException.Conflict(
                    "Driver road route service is temporarily unavailable");
        }

        if (response == null
                || !"Ok".equals(response.get("code"))
                || !(response.get("routes") instanceof List<?> routes)
                || routes.isEmpty()
                || !(routes.get(0) instanceof Map<?, ?> route)
                || !(route.get("geometry") instanceof Map<?, ?> geometry)
                || !(geometry.get("coordinates") instanceof List<?> rawCoordinates)) {

            throw new ApiException.Conflict(
                    "Unable to retrieve the driver's road route");
        }

        List<List<Double>> result = new ArrayList<>();

        for (Object item : rawCoordinates) {

            if (!(item instanceof List<?> coordinate)
                    || coordinate.size() < 2
                    || !(coordinate.get(0) instanceof Number)
                    || !(coordinate.get(1) instanceof Number)) {

                throw new ApiException.Conflict(
                        "Invalid route geometry returned");
            }

            result.add(List.of(
                    ((Number) coordinate.get(0)).doubleValue(),
                    ((Number) coordinate.get(1)).doubleValue()));
        }

        if (result.size() < 2) {
            throw new ApiException.Conflict(
                    "Driver route geometry is unavailable");
        }

        return result;
    }

    private List<Double> snapToRoad(
            double latitude,
            double longitude) {

        String coordinate = longitude + "," + latitude;

        Map<?, ?> response;

        try {
            response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host(OSRM_HOST)
                            .path("/nearest/v1/driving/{coordinate}")
                            .queryParam("number", 1)
                            .build(coordinate))
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {
            throw new ApiException.Conflict(
                    "Road snapping service is temporarily unavailable");
        }

        if (response == null
                || !"Ok".equals(response.get("code"))
                || !(response.get("waypoints") instanceof List<?> waypoints)
                || waypoints.isEmpty()
                || !(waypoints.get(0) instanceof Map<?, ?> waypoint)
                || !(waypoint.get("location") instanceof List<?> location)
                || location.size() < 2
                || !(location.get(0) instanceof Number)
                || !(location.get(1) instanceof Number)) {

            throw new ApiException.BadRequest(
                    "Passenger destination could not be matched to a road");
        }

        double snappedLng = ((Number) location.get(0)).doubleValue();

        double snappedLat = ((Number) location.get(1)).doubleValue();

        double snapDistance = distanceMetres(
                latitude,
                longitude,
                snappedLat,
                snappedLng);

        if (snapDistance > SNAP_TOLERANCE_METRES) {
            throw new ApiException.BadRequest(
                    "Passenger destination is too far from a road");
        }

        return List.of(snappedLng, snappedLat);
    }

    private double getRouteProgress(
            double pointLat,
            double pointLng,
            List<List<Double>> route) {

        double cumulativeDistance = 0.0;
        double bestDistance = Double.MAX_VALUE;
        double bestProgress = -1.0;

        for (int i = 0; i < route.size() - 1; i++) {

            List<Double> start = route.get(i);
            List<Double> end = route.get(i + 1);

            double startLat = start.get(1);
            double startLng = start.get(0);

            double endLat = end.get(1);
            double endLng = end.get(0);

            SegmentProjection projection = projectOnSegment(
                    pointLat,
                    pointLng,
                    startLat,
                    startLng,
                    endLat,
                    endLng);

            double segmentLength = distanceMetres(
                    startLat,
                    startLng,
                    endLat,
                    endLng);

            if (projection.distanceMetres < bestDistance) {

                bestDistance = projection.distanceMetres;

                bestProgress = cumulativeDistance
                        + (segmentLength * projection.fraction);
            }

            cumulativeDistance += segmentLength;
        }

        if (bestDistance > SNAP_TOLERANCE_METRES) {
            return -1.0;
        }

        return bestProgress;
    }

    private record SegmentProjection(
            double distanceMetres,
            double fraction) {
    }

    private SegmentProjection projectOnSegment(
            double pointLat,
            double pointLng,
            double startLat,
            double startLng,
            double endLat,
            double endLng) {

        double referenceLat = Math.toRadians(pointLat);

        double x1 = Math.toRadians(startLng - pointLng)
                * Math.cos(referenceLat) * EARTH_RADIUS_METRES;

        double y1 = Math.toRadians(startLat - pointLat)
                * EARTH_RADIUS_METRES;

        double x2 = Math.toRadians(endLng - pointLng)
                * Math.cos(referenceLat) * EARTH_RADIUS_METRES;

        double y2 = Math.toRadians(endLat - pointLat)
                * EARTH_RADIUS_METRES;

        double dx = x2 - x1;
        double dy = y2 - y1;

        double denominator = dx * dx + dy * dy;

        if (denominator == 0.0) {
            return new SegmentProjection(
                    Math.sqrt(x1 * x1 + y1 * y1),
                    0.0);
        }

        double fraction = -(x1 * dx + y1 * dy) / denominator;

        fraction = Math.max(0.0, Math.min(1.0, fraction));

        double closestX = x1 + fraction * dx;
        double closestY = y1 + fraction * dy;

        double distance = Math.sqrt(
                closestX * closestX + closestY * closestY);

        return new SegmentProjection(distance, fraction);
    }

    private double distanceMetres(
            double lat1,
            double lng1,
            double lat2,
            double lng2) {

        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1))
                        * Math.cos(Math.toRadians(lat2))
                        * Math.sin(dLng / 2)
                        * Math.sin(dLng / 2);

        return EARTH_RADIUS_METRES * 2.0
                * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
    }

    private void validateRideCoordinates(Ride ride) {

        if (ride == null
                || ride.getOriginLat() == null
                || ride.getOriginLng() == null
                || ride.getDestinationLat() == null
                || ride.getDestinationLng() == null) {

            throw new ApiException.BadRequest(
                    "Driver route coordinates are required");
        }

        validateCoordinates(
                ride.getOriginLat(),
                ride.getOriginLng());

        validateCoordinates(
                ride.getDestinationLat(),
                ride.getDestinationLng());
    }

    private void validateCoordinates(
            double latitude,
            double longitude) {

        if (!Double.isFinite(latitude)
                || latitude < -90.0
                || latitude > 90.0
                || !Double.isFinite(longitude)
                || longitude < -180.0
                || longitude > 180.0) {

            throw new ApiException.BadRequest(
                    "Invalid geographic coordinates");
        }
    }
}
