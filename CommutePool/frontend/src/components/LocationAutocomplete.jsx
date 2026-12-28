import { useEffect, useRef, useState } from "react";
import { MapPin, LoaderCircle, LocateFixed, X } from "lucide-react";

const PHOTON_API = "https://photon.komoot.io";
const DEBOUNCE_DELAY = 350;
const RESULT_LIMIT = 12;

function isCoordinate(value) {
  return /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(value.trim());
}

function uniqueParts(parts) {
  const seen = new Set();

  return parts
    .filter(Boolean)
    .map((part) => String(part).trim())
    .filter((part) => {
      const normalized = part.toLowerCase();

      if (!normalized || seen.has(normalized)) {
        return false;
      }

      seen.add(normalized);
      return true;
    });
}

function formatPlaceLabel(properties = {}) {
  const parts = uniqueParts([
    properties.name,
    properties.street,
    properties.housenumber,
    properties.district,
    properties.suburb,
    properties.city,
    properties.town,
    properties.village,
    properties.county,
    properties.state,
    properties.country,
  ]);

  return parts.join(", ");
}

function normalizePhotonResults(features) {
  if (!Array.isArray(features)) {
    return [];
  }

  return features
    .map((feature) => {
      const coordinates = feature?.geometry?.coordinates;
      const properties = feature?.properties || {};

      if (!Array.isArray(coordinates) || coordinates.length < 2) {
        return null;
      }

      const longitude = Number(coordinates[0]);
      const latitude = Number(coordinates[1]);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        return null;
      }

      const label = formatPlaceLabel(properties);

      if (!label) {
        return null;
      }

      return {
        id: `${properties.osm_type || "place"}-${properties.osm_id || `${latitude}-${longitude}`}`,
        label,
        latitude,
        longitude,
        country: properties.country || "",
      };
    })
    .filter(Boolean);
}

export default function LocationAutocomplete({
  label,
  value = "",
  onChange,
  onCoordinatesChange,
  placeholder = "Search any place or address",
  currentLocationDisabled = false,
  onCurrentLocationChange,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [locationBias, setLocationBias] = useState(null);

  const containerRef = useRef(null);
  const controllerRef = useRef(null);
  const requestIdRef = useRef(0);
  const selectedValueRef = useRef(null);
  const locationRequestRef = useRef(false);
  const locationPromiseRef = useRef(null);

  function getLocationBias() {
    if (locationBias) {
      return Promise.resolve(locationBias);
    }

    if (locationPromiseRef.current) {
      return locationPromiseRef.current;
    }

    if (!navigator.geolocation) {
      return Promise.resolve(null);
    }

    locationRequestRef.current = true;

    locationPromiseRef.current = new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          setLocationBias(coordinates);
          resolve(coordinates);
        },
        (err) => {
          console.warn(
            "Could not detect current location for search ranking:",
            err.message,
          );

          resolve(null);
        },
        {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000,
        },
      );
    }).finally(() => {
      locationPromiseRef.current = null;
    });

    return locationPromiseRef.current;
  }

  useEffect(() => {
    const query = value.trim();
    const requestId = ++requestIdRef.current;

    controllerRef.current?.abort();
    controllerRef.current = null;

    if (
      query.length < 2 ||
      isCoordinate(query) ||
      selectedValueRef.current === query
    ) {
      setSuggestions([]);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const url = new URL("/api/", PHOTON_API);

        url.searchParams.set("q", query);
        url.searchParams.set("limit", String(RESULT_LIMIT));
        url.searchParams.set("lang", "en");

        if (locationBias) {
          url.searchParams.set("lat", String(locationBias.latitude));

          url.searchParams.set("lon", String(locationBias.longitude));

          url.searchParams.set("zoom", "12");
          url.searchParams.set("location_bias_scale", "0.15");
        }

        const response = await fetch(url.toString(), {
          headers: {
            Accept: "application/json",
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Location search failed: ${response.status}`);
        }

        const data = await response.json();

        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }

        const results = normalizePhotonResults(data.features);

        setSuggestions(results);
        setOpen(true);

        setError(
          results.length
            ? ""
            : "No matching locations found. Try another spelling or include the city or country.",
        );
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          console.error("Location search error:", err);

          setSuggestions([]);
          setError(
            "Location search is temporarily unavailable. Please try again.",
          );
          setOpen(true);
        }
      } finally {
        if (!controller.signal.aborted && requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, DEBOUNCE_DELAY);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, locationBias]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  function selectLocation(place) {
    const address = place.label;

    const coordinates = {
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
    };

    controllerRef.current?.abort();

    selectedValueRef.current = address;

    onChange(address);
    onCoordinatesChange?.(coordinates);
    onCurrentLocationChange?.(false);

    setSuggestions([]);
    setError("");
    setLoading(false);
    setOpen(false);
  }

  function clearLocation() {
    controllerRef.current?.abort();

    selectedValueRef.current = null;

    onChange("");
    onCoordinatesChange?.(null);
    onCurrentLocationChange?.(false);

    setSuggestions([]);
    setError("");
    setLoading(false);
    setOpen(false);
  }

  async function reverseGeocode(latitude, longitude) {
    const url = new URL("/reverse", PHOTON_API);

    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("lang", "en");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Reverse geocoding failed");
    }

    const data = await response.json();
    const features = normalizePhotonResults(data.features);

    return features[0]?.label || "";
  }

  async function useCurrentLocation() {
    if (currentLocationDisabled || loading) {
      return;
    }

    if (!navigator.geolocation) {
      setError("Your browser does not support location detection.");
      setOpen(true);
      return;
    }

    controllerRef.current?.abort();
    selectedValueRef.current = null;

    setLoading(true);
    setError("");
    setSuggestions([]);
    setOpen(false);

    onCurrentLocationChange?.(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        const coordinates = {
          latitude,
          longitude,
        };

        const coordinateText = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

        setLocationBias(coordinates);

        try {
          const address = await reverseGeocode(latitude, longitude);

          const finalAddress = address || coordinateText;

          selectedValueRef.current = finalAddress;
          onChange(finalAddress);
        } catch (err) {
          console.error("Reverse geocoding failed:", err);

          selectedValueRef.current = coordinateText;
          onChange(coordinateText);
        } finally {
          onCoordinatesChange?.(coordinates);

          setLoading(false);
          setError("");
          setSuggestions([]);
          setOpen(false);
        }
      },
      (err) => {
        console.error("Geolocation error:", err);

        onCurrentLocationChange?.(false);

        const messages = {
          1: "Location permission denied. Allow location access in your browser.",
          2: "Your device could not determine its location.",
          3: "Location request timed out. Please try again.",
        };

        setError(
          messages[err.code] || "Unable to detect your current location.",
        );

        setLoading(false);
        setOpen(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 60000,
      },
    );
  }

  return (
    <div className="location-autocomplete" ref={containerRef}>
      {label && <label className="field-label">{label}</label>}

      <div className="location-input">
        <MapPin size={18} />

        <input
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            if (
              value.trim().length >= 2 &&
              !isCoordinate(value) &&
              selectedValueRef.current !== value.trim()
            ) {
              setOpen(true);
            }

            if (!locationRequestRef.current && !locationBias) {
              getLocationBias();
            }
          }}
          onChange={(event) => {
            selectedValueRef.current = null;

            onChange(event.target.value);
            onCoordinatesChange?.(null);
            onCurrentLocationChange?.(false);

            setOpen(true);
            setError("");
          }}
        />

        {loading && <LoaderCircle size={17} className="spin" />}

        {value && !loading && (
          <button
            type="button"
            title="Clear location"
            aria-label="Clear location"
            onClick={clearLocation}
          >
            <X size={16} />
          </button>
        )}

        <button
          type="button"
          title="Use current location"
          aria-label="Use current location"
          disabled={currentLocationDisabled || loading}
          onClick={useCurrentLocation}
          className="current-location-button"
        >
          <LocateFixed size={18} />
        </button>
      </div>

      {open && (suggestions.length > 0 || error) && (
        <div className="location-suggestions">
          {suggestions.map((place) => (
            <button
              type="button"
              key={place.id}
              onClick={() => selectLocation(place)}
            >
              <MapPin size={16} />

              <span>{place.label}</span>
            </button>
          ))}

          {error && <div className="location-error">{error}</div>}
        </div>
      )}
    </div>
  );
}
