import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams, Navigate } from "react-router-dom";
import {
  Search,
  Plus,
  MapPin,
  CalendarDays,
  Clock3,
  Users,
  CarFront,
  ArrowRight,
  RefreshCw,
  X,
  CheckCircle,
  Pencil,
} from "lucide-react";

import api, { getErrorMessage } from "../api";
import LocationAutocomplete from "../components/LocationAutocomplete";
import RideMap from "../components/RideMap";

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("cp_user") || "{}");
  } catch {
    return {};
  }
}

function hasRole(role) {
  return getUser().activeRole === role;
}

function getHomePath() {
  const role = getUser().activeRole;

  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  if (role === "PASSENGER") return "/passenger";

  return "/login";
}

function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "Date not available";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  return value ? String(value).slice(0, 5) : "--:--";
}

function getRideId(ride) {
  return ride.id ?? ride.rideId;
}

function getStatusClass(status) {
  return String(status || "AVAILABLE")
    .toLowerCase()
    .replaceAll("_", "-");
}

function getRideForm(ride) {
  return {
    origin: ride.origin || "",
    destination: ride.destination || "",
    travelDate: ride.travelDate || "",
    departureTime:
      formatTime(ride.departureTime) === "--:--"
        ? ""
        : formatTime(ride.departureTime),
    vehicleType: ride.vehicleType || "CAR",
    totalSeats: String(ride.totalSeats ?? 3),
    originCoordinates:
      ride.originLat != null && ride.originLng != null
        ? {
            latitude: Number(ride.originLat),
            longitude: Number(ride.originLng),
          }
        : null,
    destinationCoordinates:
      ride.destinationLat != null && ride.destinationLng != null
        ? {
            latitude: Number(ride.destinationLat),
            longitude: Number(ride.destinationLng),
          }
        : null,
  };
}

function RideFormFields({
  form,
  updateField,
  updateCoordinates,
  today,
  prefix,
}) {
  const [originIsCurrentLocation, setOriginIsCurrentLocation] = useState(false);

  const [destinationIsCurrentLocation, setDestinationIsCurrentLocation] =
    useState(false);

  return (
    <>
      <div>
        <LocationAutocomplete
          label="Pickup location"
          value={form.origin}
          onChange={(value) => updateField("origin", value)}
          onCoordinatesChange={(coordinates) =>
            updateCoordinates("originCoordinates", coordinates)
          }
          placeholder="Enter starting location"
          currentLocationDisabled={destinationIsCurrentLocation}
          onCurrentLocationChange={setOriginIsCurrentLocation}
        />
      </div>

      <div>
        <LocationAutocomplete
          label="Destination"
          value={form.destination}
          onChange={(value) => updateField("destination", value)}
          onCoordinatesChange={(coordinates) =>
            updateCoordinates("destinationCoordinates", coordinates)
          }
          placeholder="Enter destination"
          currentLocationDisabled={originIsCurrentLocation}
          onCurrentLocationChange={setDestinationIsCurrentLocation}
        />
      </div>

      <div>
        <label className="field-label" htmlFor={`${prefix}-date`}>
          Travel date
        </label>

        <input
          id={`${prefix}-date`}
          className="field-control"
          type="date"
          min={today}
          value={form.travelDate}
          onChange={(event) => updateField("travelDate", event.target.value)}
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor={`${prefix}-time`}>
          Departure time
        </label>

        <input
          id={`${prefix}-time`}
          className="field-control"
          type="time"
          value={form.departureTime}
          onChange={(event) => updateField("departureTime", event.target.value)}
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor={`${prefix}-vehicle`}>
          Vehicle type
        </label>

        <select
          id={`${prefix}-vehicle`}
          className="field-control"
          value={form.vehicleType}
          onChange={(event) => updateField("vehicleType", event.target.value)}
        >
          <option value="CAR">Car</option>
          <option value="MOTORCYCLE">Motorcycle</option>
          <option value="SCOOTER">Scooter</option>
        </select>
      </div>

      <div>
        <label className="field-label" htmlFor={`${prefix}-seats`}>
          Available seats
        </label>

        <select
          id={`${prefix}-seats`}
          className="field-control"
          value={form.totalSeats}
          onChange={(event) => updateField("totalSeats", event.target.value)}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
            <option key={number} value={number}>
              {number} seats
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

function validateRideForm(form, today) {
  if (!form.origin.trim() || !form.destination.trim()) {
    return "Please select both pickup and destination.";
  }

  if (
    form.origin.trim().toLowerCase() === form.destination.trim().toLowerCase()
  ) {
    return "Pickup and destination cannot be the same.";
  }

  if (!form.travelDate || form.travelDate < today) {
    return "Please select a valid travel date.";
  }

  if (!form.departureTime) {
    return "Please select a departure time.";
  }

  if (
    !Number.isInteger(Number(form.totalSeats)) ||
    Number(form.totalSeats) < 1 ||
    Number(form.totalSeats) > 8
  ) {
    return "Available seats must be between 1 and 8.";
  }

  return "";
}

function createRidePayload(form) {
  return {
    origin: form.origin.trim(),
    destination: form.destination.trim(),
    travelDate: form.travelDate,
    departureTime: `${form.departureTime}:00`,
    vehicleType: form.vehicleType,
    totalSeats: Number(form.totalSeats),

    farePerSeat: 0,

    originLat: form.originCoordinates?.latitude ?? null,
    originLng: form.originCoordinates?.longitude ?? null,
    destinationLat: form.destinationCoordinates?.latitude ?? null,
    destinationLng: form.destinationCoordinates?.longitude ?? null,
  };
}

/* =========================================================
   RIDE CARD
   ========================================================= */

function RideCard({ ride, onRequest, requesting, requestedSeats }) {
  const [showDetails, setShowDetails] = useState(false);

  const rideStatus = String(ride.status || "AVAILABLE").toUpperCase();

  const availableSeats = Number(ride.availableSeats ?? ride.totalSeats ?? 0);

  const isClosed = ["CANCELLED", "COMPLETED"].includes(rideStatus);

  const shouldJoinWaitingList =
    rideStatus === "FULL" || availableSeats < Number(requestedSeats || 1);

  return (
    <article className="ride-card">
      <div className="ride-card-header">
        <span className={`status ${getStatusClass(ride.status)}`}>
          {ride.status || "Available"}
        </span>

        <strong className="ride-fare">
          Fare by distance
          <small> calculated for your route</small>
        </strong>
      </div>

      <div className="ride-route">
        <MapPin size={18} color="#3858d6" />
        <strong>{ride.origin}</strong>

        <div className="ride-route-line" />

        <MapPin size={18} color="#ed795f" />
        <strong>{ride.destination}</strong>
      </div>

      <div className="ride-meta">
        <span>
          <CalendarDays size={15} />
          {formatDate(ride.travelDate)}
        </span>

        <span>
          <Clock3 size={15} />
          {formatTime(ride.departureTime)}
        </span>

        <span>
          <Users size={15} />
          {ride.availableSeats ?? ride.totalSeats ?? "—"} seats
        </span>

        <span>
          <CarFront size={15} />
          {ride.vehicleType || "Vehicle"}
        </span>
      </div>

      {showDetails && (
        <div className="ride-details">
          <p>
            <strong>Ride ID:</strong> {getRideId(ride)}
          </p>

          <p>
            <strong>Rider:</strong>{" "}
            {ride.riderName || "Rider details unavailable"}
          </p>
        </div>
      )}

      <div className="ride-card-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => setShowDetails(!showDetails)}
        >
          {showDetails ? "Hide details" : "View details"}
        </button>

        <button
          type="button"
          className="primary-button"
          disabled={requesting || isClosed}
          onClick={() => onRequest(ride)}
        >
          {requesting
            ? "Sending..."
            : shouldJoinWaitingList
              ? "Join Waiting List"
              : "Request seat"}
          <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
}

/* =========================================================
   SEARCH RIDES
   ========================================================= */

export function SearchRides() {
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    origin: searchParams.get("origin") || "",
    destination: searchParams.get("destination") || "",
    date: searchParams.get("date") || "",
    time: searchParams.get("time") || "",
    seats: searchParams.get("seats") || "1",
    // Restore the coordinates passed from the Dashboard search URL.
    originCoordinates:
      searchParams.get("originLat") !== null &&
      searchParams.get("originLng") !== null &&
      Number.isFinite(Number(searchParams.get("originLat"))) &&
      Number.isFinite(Number(searchParams.get("originLng")))
        ? {
            latitude: Number(searchParams.get("originLat")),
            longitude: Number(searchParams.get("originLng")),
          }
        : null,
    destinationCoordinates:
      searchParams.get("destinationLat") !== null &&
      searchParams.get("destinationLng") !== null &&
      Number.isFinite(Number(searchParams.get("destinationLat"))) &&
      Number.isFinite(Number(searchParams.get("destinationLng")))
        ? {
            latitude: Number(searchParams.get("destinationLat")),
            longitude: Number(searchParams.get("destinationLng")),
          }
        : null,
  });

  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [requestingId, setRequestingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [searched, setSearched] = useState(false);

  const today = getToday();

  function updateField(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "origin" ? { originCoordinates: null } : {}),
      ...(name === "destination" ? { destinationCoordinates: null } : {}),
    }));
  }

  function updateCoordinates(name, coordinates) {
    setForm((previous) => ({
      ...previous,
      [name]: coordinates,
    }));
  }

  const searchRides = useCallback(
    async (event) => {
      event?.preventDefault();

      setError("");
      setMessage("");

      if (!form.origin.trim() || !form.destination.trim()) {
        setError("Please enter both pickup and destination.");
        return;
      }

      if (
        form.origin.trim().toLowerCase() ===
        form.destination.trim().toLowerCase()
      ) {
        setError("Pickup and destination cannot be the same.");
        return;
      }

      if (!form.date) {
        setError("Please select a travel date.");
        return;
      }

      if (form.date < today) {
        setError("Please select today or a future date.");
        return;
      }

      if (
        !form.originCoordinates ||
        form.originCoordinates.latitude == null ||
        form.originCoordinates.longitude == null
      ) {
        setError("Please select your pickup location from the suggestions.");
        return;
      }

      if (
        !form.destinationCoordinates ||
        form.destinationCoordinates.latitude == null ||
        form.destinationCoordinates.longitude == null
      ) {
        setError(
          "Please select your destination from the suggestions so we can check whether it is on the driver's route.",
        );
        return;
      }

      try {
        setLoading(true);
        setSearched(true);

        const params = {
          origin: form.origin.trim(),
          destination: form.destination.trim(),
          originLat: Number(form.originCoordinates.latitude),
          originLng: Number(form.originCoordinates.longitude),
          destinationLat: Number(form.destinationCoordinates.latitude),
          destinationLng: Number(form.destinationCoordinates.longitude),
          date: form.date,
          seats: Number(form.seats),
        };

        if (form.time) {
          params.time = form.time;
        }

        const response = await api.get("/rides/search", { params });
        const data = response.data;

        setRides(
          Array.isArray(data) ? data : data?.content || data?.rides || [],
        );
      } catch (err) {
        setRides([]);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [form, today],
  );

  async function requestRide(ride) {
    const id = getRideId(ride);

    if (!id) {
      setError("Ride ID is missing.");
      return;
    }

    if (
      !form.originCoordinates ||
      form.originCoordinates.latitude == null ||
      form.originCoordinates.longitude == null
    ) {
      setError("Please select your pickup location from the suggestions.");
      return;
    }

    if (
      !form.destinationCoordinates ||
      form.destinationCoordinates.latitude == null ||
      form.destinationCoordinates.longitude == null
    ) {
      setError(
        "Please select your destination from the suggestions so we can calculate the route fare.",
      );
      return;
    }

    try {
      setRequestingId(id);
      setError("");
      setMessage("");

      const response = await api.post(`/rides/${id}/requests`, {
        seats: Number(form.seats),
        pickupLat: Number(form.originCoordinates.latitude),
        pickupLng: Number(form.originCoordinates.longitude),
        destinationLat: Number(form.destinationCoordinates.latitude),
        destinationLng: Number(form.destinationCoordinates.longitude),
      });

      const requestStatus = String(
        response?.data?.status || response?.data?.requestStatus || "",
      ).toUpperCase();

      if (requestStatus === "WAITING_LIST") {
        setMessage(
          "Seats are currently unavailable. Your request has been added to the waiting list.",
        );
      } else {
        setMessage("Your ride request has been submitted successfully.");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRequestingId(null);
    }
  }

  if (!hasRole("PASSENGER")) {
    return <Navigate to={getHomePath()} replace />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Find a ride</h1>
          <p>Discover shared journeys that match your plans.</p>
        </div>
      </div>

      <form className="form-card" onSubmit={searchRides}>
        <div className="form-grid">
          <div>
            <LocationAutocomplete
              label="Pickup location"
              value={form.origin}
              onChange={(value) => updateField("origin", value)}
              onCoordinatesChange={(coordinates) =>
                updateCoordinates("originCoordinates", coordinates)
              }
              placeholder="Where are you starting?"
            />
          </div>

          <div>
            <LocationAutocomplete
              label="Destination"
              value={form.destination}
              onChange={(value) => updateField("destination", value)}
              onCoordinatesChange={(coordinates) =>
                updateCoordinates("destinationCoordinates", coordinates)
              }
              placeholder="Where are you going?"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="search-date">
              Travel date
            </label>

            <input
              id="search-date"
              className="field-control"
              type="date"
              min={today}
              value={form.date}
              onChange={(event) => updateField("date", event.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="search-time">
              Preferred time
            </label>

            <input
              id="search-time"
              className="field-control"
              type="time"
              value={form.time}
              onChange={(event) => updateField("time", event.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="search-seats">
              Number of passengers
            </label>

            <select
              id="search-seats"
              className="field-control"
              value={form.seats}
              onChange={(event) => updateField("seats", event.target.value)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
                <option key={number} value={number}>
                  {number} {number === 1 ? "passenger" : "passengers"}
                </option>
              ))}
            </select>
          </div>

          <div className="form-full">
            <button className="primary-button" type="submit" disabled={loading}>
              <Search size={17} />
              {loading ? "Searching..." : "Search available rides"}
            </button>
          </div>
        </div>
      </form>

      {error && <p className="error-text">{error}</p>}
      {message && <p className="success-text">{message}</p>}

      {form.origin && form.destination && (
        <section style={{ marginTop: 24 }}>
          <h2 className="page-section-title">Your route</h2>

          <RideMap
            origin={form.origin}
            destination={form.destination}
            originCoordinates={form.originCoordinates}
            destinationCoordinates={form.destinationCoordinates}
            height={280}
          />
        </section>
      )}

      <section style={{ marginTop: 30 }}>
        <div className="page-header">
          <div>
            <h2>Matching rides</h2>
            <p>
              {loading
                ? "Finding rides..."
                : searched
                  ? `${rides.length} matching ride(s) found`
                  : "Enter your journey details to find rides."}
            </p>
          </div>

          {searched && (
            <button
              type="button"
              className="secondary-button"
              onClick={searchRides}
              disabled={loading}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty-state">Searching for available rides...</div>
        ) : rides.length === 0 ? (
          <div className="empty-state">
            <CarFront size={35} />
            <h3>No matching rides found</h3>
            <p>Try another date or nearby location.</p>
          </div>
        ) : (
          rides.map((ride) => (
            <RideCard
              key={getRideId(ride)}
              ride={ride}
              onRequest={requestRide}
              requesting={requestingId === getRideId(ride)}
              requestedSeats={Number(form.seats)}
            />
          ))
        )}
      </section>
    </div>
  );
}

/* =========================================================
   POST RIDE
   ========================================================= */

export function PostRide() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    origin: "",
    destination: "",
    travelDate: "",
    departureTime: "",
    vehicleType: "CAR",
    totalSeats: "3",
    originCoordinates: null,
    destinationCoordinates: null,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const today = getToday();

  function updateField(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "origin" ? { originCoordinates: null } : {}),
      ...(name === "destination" ? { destinationCoordinates: null } : {}),
    }));
  }

  function updateCoordinates(name, coordinates) {
    setForm((previous) => ({
      ...previous,
      [name]: coordinates,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const validationError = validateRideForm(form, today);

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!form.originCoordinates || !form.destinationCoordinates) {
      setError(
        "Please select both pickup and destination from the suggestions.",
      );
      return;
    }

    try {
      setLoading(true);

      await api.post("/rides", createRidePayload(form));

      setSuccess("Your ride has been published successfully.");

      setTimeout(() => {
        navigate("/my-rides");
      }, 1000);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (!hasRole("DRIVER")) {
    return <Navigate to={getHomePath()} replace />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Offer a ride</h1>
          <p>Share your journey with fellow commuters.</p>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit}>
        <div className="form-section-heading">
          <h2>Journey details</h2>
          <p>Where are you travelling?</p>
        </div>

        <div className="form-grid">
          <RideFormFields
            form={form}
            updateField={updateField}
            updateCoordinates={updateCoordinates}
            today={today}
            prefix="post-ride"
          />

          <div className="form-full">
            <RideMap
              origin={form.origin}
              destination={form.destination}
              originCoordinates={form.originCoordinates}
              destinationCoordinates={form.destinationCoordinates}
              height={280}
            />
          </div>

          {error && (
            <div className="form-full error-text" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="form-full success-text" role="status">
              {success}
            </div>
          )}

          <div className="form-full">
            <button type="submit" className="primary-button" disabled={loading}>
              <Plus size={17} />
              {loading ? "Publishing..." : "Publish ride"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* =========================================================
   EDIT RIDE MODAL
   ========================================================= */

function EditRideModal({ ride, onClose, onUpdated }) {
  const [form, setForm] = useState(() => getRideForm(ride));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const today = getToday();

  function updateField(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "origin" ? { originCoordinates: null } : {}),
      ...(name === "destination" ? { destinationCoordinates: null } : {}),
    }));
  }

  function updateCoordinates(name, coordinates) {
    setForm((previous) => ({
      ...previous,
      [name]: coordinates,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");

    const validationError = validateRideForm(form, today);

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!form.originCoordinates || !form.destinationCoordinates) {
      setError(
        "Please select both pickup and destination from the suggestions.",
      );
      return;
    }

    try {
      setLoading(true);

      await api.put(`/rides/${getRideId(ride)}`, createRidePayload(form));

      onUpdated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="admin-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-ride-title"
      >
        <div className="admin-modal-header">
          <div>
            <h2 id="edit-ride-title">Edit ride</h2>
            <p>Update your journey details.</p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close edit ride"
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <RideFormFields
              form={form}
              updateField={updateField}
              updateCoordinates={updateCoordinates}
              today={today}
              prefix="edit-ride"
            />
          </div>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          <div className="admin-modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>

            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================
   MY RIDES
   ========================================================= */

export function MyRides() {
  const [rides, setRides] = useState([]);
  const [passengerRequests, setPassengerRequests] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [editingRide, setEditingRide] = useState(null);

  const loadRides = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/rides/mine");
      const data = response.data;
      const myRides = Array.isArray(data)
        ? data
        : data?.content || data?.rides || [];

      setRides(myRides);

      // Load the requests for each ride using the existing controller endpoint.
      // A failure for one ride should not prevent the other rides from loading.
      const requestEntries = await Promise.all(
        myRides.map(async (ride) => {
          const rideId = getRideId(ride);

          if (rideId == null) {
            return [String(rideId), { requests: [], error: true }];
          }

          try {
            const requestsResponse = await api.get(`/rides/${rideId}/requests`);
            const requestData = requestsResponse.data;
            const requests = Array.isArray(requestData)
              ? requestData
              : requestData?.content ||
                requestData?.requests ||
                requestData?.rides ||
                [];

            return [String(rideId), { requests, error: false }];
          } catch {
            return [String(rideId), { requests: [], error: true }];
          }
        }),
      );

      setPassengerRequests(Object.fromEntries(requestEntries));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRides();
  }, [loadRides]);

  async function cancelRide(ride) {
    const id = getRideId(ride);

    if (!id) return;

    if (!window.confirm("Are you sure you want to cancel this ride?")) {
      return;
    }

    try {
      setBusyId(id);
      setError("");
      setMessage("");

      await api.delete(`/rides/${id}`);

      setMessage("Your ride has been cancelled successfully.");
      await loadRides();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function completeRide(ride) {
    const id = getRideId(ride);

    if (!id) return;

    if (!window.confirm("Mark this ride as completed?")) {
      return;
    }

    try {
      setBusyId(id);
      setError("");
      setMessage("");

      await api.post(`/rides/${id}/complete`);

      setMessage("Ride marked as completed.");
      await loadRides();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function handleRideUpdated() {
    setEditingRide(null);
    setMessage("Ride details updated successfully.");
    loadRides();
  }

  if (!hasRole("DRIVER")) {
    return <Navigate to={getHomePath()} replace />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My journeys</h1>
          <p>Manage the rides you have offered.</p>
        </div>

        <button
          type="button"
          className="primary-button"
          onClick={() => window.location.assign("/post")}
        >
          <Plus size={16} />
          Offer a ride
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}
      {message && <p className="success-text">{message}</p>}

      {loading ? (
        <div className="empty-state">Loading your rides...</div>
      ) : rides.length === 0 ? (
        <div className="empty-state">
          <CarFront size={35} />
          <h3>You haven't posted any rides</h3>
          <p>Offer a ride to get started.</p>
        </div>
      ) : (
        rides.map((ride) => {
          const id = getRideId(ride);
          const status = String(ride.status || "").toUpperCase();

          const isClosed = ["CANCELLED", "COMPLETED"].includes(status);
          const isBusy = busyId === id;

          return (
            <article className="ride-card" key={id}>
              <div className="ride-card-header">
                <span className={`status ${getStatusClass(status)}`}>
                  {status || "Posted"}
                </span>

                <strong>Passenger fare calculated by distance</strong>
              </div>

              <div className="ride-route">
                <MapPin size={18} color="#3858d6" />
                <strong>{ride.origin}</strong>

                <div className="ride-route-line" />

                <MapPin size={18} color="#ed795f" />
                <strong>{ride.destination}</strong>
              </div>

              <div className="ride-meta">
                <span>
                  <CalendarDays size={15} />
                  {formatDate(ride.travelDate)}
                </span>

                <span>
                  <Clock3 size={15} />
                  {formatTime(ride.departureTime)}
                </span>

                <span>
                  <Users size={15} />
                  {ride.availableSeats ?? "—"} available /{" "}
                  {ride.totalSeats ?? "—"} total seats
                </span>

                <span>
                  <CarFront size={15} />
                  {ride.vehicleType || "Vehicle"}
                </span>
              </div>

              <div className="ride-details" style={{ marginTop: 16 }}>
                <h3 style={{ margin: "0 0 10px" }}>Passengers</h3>

                {passengerRequests[String(id)]?.error ? (
                  <p className="muted-text">
                    Passenger details could not be loaded. Please refresh.
                  </p>
                ) : !passengerRequests[String(id)] ? (
                  <p className="muted-text">Loading passenger details...</p>
                ) : passengerRequests[String(id)].requests.length === 0 ? (
                  <p className="muted-text">
                    No passenger requests for this ride yet.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: 10 }}>
                    {passengerRequests[String(id)].requests.map((request) => {
                      const requestId = request.id ?? request.requestId;
                      const requestStatus = String(request.status || "UNKNOWN")
                        .toLowerCase()
                        .replaceAll("_", " ");

                      return (
                        <div
                          key={
                            requestId ??
                            `${id}-${request.passengerName || "passenger"}`
                          }
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            flexWrap: "wrap",
                            padding: "10px 12px",
                            border: "1px solid #e5e7eb",
                            borderRadius: 10,
                          }}
                        >
                          <div>
                            <strong>
                              {request.passengerName ||
                                "Passenger name unavailable"}
                            </strong>
                            <div
                              style={{
                                fontSize: 13,
                                color: "#64748b",
                                marginTop: 4,
                              }}
                            >
                              {request.seatsRequested ?? "—"} seat(s) requested
                            </div>
                          </div>
                          <span
                            className={`status ${getStatusClass(request.status)}`}
                          >
                            {requestStatus}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!isClosed && (
                <div className="ride-card-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={isBusy}
                    onClick={() => setEditingRide(ride)}
                  >
                    <Pencil size={15} />
                    Edit ride
                  </button>

                  <button
                    type="button"
                    className="danger-button"
                    disabled={isBusy}
                    onClick={() => cancelRide(ride)}
                  >
                    <X size={15} />
                    Cancel ride
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    disabled={isBusy}
                    onClick={() => completeRide(ride)}
                  >
                    <CheckCircle size={15} />
                    Mark completed
                  </button>
                </div>
              )}
            </article>
          );
        })
      )}

      {editingRide && (
        <EditRideModal
          ride={editingRide}
          onClose={() => setEditingRide(null)}
          onUpdated={handleRideUpdated}
        />
      )}
    </div>
  );
}
