import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  MapPin,
  CalendarDays,
  Clock3,
  Users,
  CarFront,
  Pencil,
  X,
  Ban,
  Trash2,
  Save,
  CheckCircle2,
} from "lucide-react";

import api, { getErrorMessage } from "../api";

function getArray(data) {
  if (Array.isArray(data)) return data;
  return data?.content || data?.rides || [];
}

function getRideId(ride) {
  return ride.id ?? ride.rideId;
}

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  return value ? String(value).slice(0, 5) : "--:--";
}

function getStatusClass(status) {
  const value = String(status || "").toLowerCase();

  if (value === "available" || value === "completed") {
    return "accepted";
  }

  if (value === "cancelled") {
    return "rejected";
  }

  return "pending";
}

function getInitialForm(ride) {
  return {
    origin: ride.origin || "",
    destination: ride.destination || "",
    travelDate: ride.travelDate || "",
    departureTime: formatTime(ride.departureTime),
    vehicleType: ride.vehicleType || "CAR",
    totalSeats: String(ride.totalSeats ?? 1),
    farePerSeat: String(ride.farePerSeat ?? 0),
    originLat: ride.originLat ?? "",
    originLng: ride.originLng ?? "",
    destinationLat: ride.destinationLat ?? "",
    destinationLng: ride.destinationLng ?? "",
  };
}

export default function AdminRides() {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [editingRide, setEditingRide] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadRides = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await api.get("/admin/rides");
      setRides(getArray(response.data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRides();
  }, [loadRides]);

  function updateField(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function openEdit(ride) {
    setEditingRide(ride);
    setForm(getInitialForm(ride));
    setError("");
    setMessage("");
  }

  function closeEdit() {
    if (saving) return;

    setEditingRide(null);
    setForm({});
  }

  async function saveRide(event) {
    event.preventDefault();

    if (!editingRide || saving) return;

    const id = getRideId(editingRide);

    if (id == null) {
      setError("Ride ID is missing.");
      return;
    }

    if (!form.origin.trim() || !form.destination.trim()) {
      setError("Origin and destination are required.");
      return;
    }

    if (
      form.origin.trim().toLowerCase() === form.destination.trim().toLowerCase()
    ) {
      setError("Origin and destination must be different.");
      return;
    }

    if (!form.travelDate || !form.departureTime) {
      setError("Travel date and departure time are required.");
      return;
    }

    if (
      !Number.isInteger(Number(form.totalSeats)) ||
      Number(form.totalSeats) < 1 ||
      Number(form.totalSeats) > 8
    ) {
      setError("Total seats must be between 1 and 8.");
      return;
    }

    if (
      form.farePerSeat === "" ||
      !Number.isFinite(Number(form.farePerSeat)) ||
      Number(form.farePerSeat) < 0
    ) {
      setError("Enter a valid fare per seat.");
      return;
    }

    const optionalNumber = (value) =>
      value === "" || value == null ? null : Number(value);

    const coordinateFields = [
      ["originLat", -90, 90],
      ["destinationLat", -90, 90],
      ["originLng", -180, 180],
      ["destinationLng", -180, 180],
    ];

    for (const [field, min, max] of coordinateFields) {
      const value = form[field];

      if (
        value !== "" &&
        value != null &&
        (!Number.isFinite(Number(value)) ||
          Number(value) < min ||
          Number(value) > max)
      ) {
        setError(`Enter a valid ${field} coordinate.`);
        return;
      }
    }

    const payload = {
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      travelDate: form.travelDate,
      departureTime: `${form.departureTime}:00`,
      vehicleType: form.vehicleType,
      totalSeats: Number(form.totalSeats),
      farePerSeat: Number(form.farePerSeat),
      originLat: optionalNumber(form.originLat),
      originLng: optionalNumber(form.originLng),
      destinationLat: optionalNumber(form.destinationLat),
      destinationLng: optionalNumber(form.destinationLng),
    };

    try {
      setSaving(true);
      setError("");
      setMessage("");

      await api.put(`/admin/rides/${id}`, payload);

      setEditingRide(null);
      setForm({});
      setMessage("Ride details updated successfully.");

      await loadRides();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function cancelRide(ride) {
    const id = getRideId(ride);

    if (id == null || busyId !== null) return;

    if (!window.confirm("Are you sure you want to cancel this ride?")) {
      return;
    }

    try {
      setBusyId(id);
      setError("");
      setMessage("");

      await api.post(`/admin/rides/${id}/cancel`);

      setMessage("Ride cancelled successfully.");
      await loadRides();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRide(ride) {
    const id = getRideId(ride);

    if (id == null || busyId !== null) return;

    if (
      !window.confirm(
        "Are you sure you want to permanently delete this ride? This action cannot be undone.",
      )
    ) {
      return;
    }

    try {
      setBusyId(id);
      setError("");
      setMessage("");

      await api.delete(`/admin/rides/${id}`);

      setRides((previous) => previous.filter((item) => getRideId(item) !== id));

      setMessage("Ride deleted successfully.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const filteredRides = useMemo(() => {
    const term = search.trim().toLowerCase();

    return rides.filter((ride) => {
      const matchesSearch =
        !term ||
        [
          getRideId(ride),
          ride.origin,
          ride.destination,
          ride.riderId,
          ride.riderName,
          ride.vehicleType,
        ].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(term),
        );

      const matchesStatus =
        statusFilter === "ALL" ||
        String(ride.status || "").toUpperCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [rides, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: rides.length,
      available: rides.filter(
        (ride) => String(ride.status).toUpperCase() === "AVAILABLE",
      ).length,
      completed: rides.filter(
        (ride) => String(ride.status).toUpperCase() === "COMPLETED",
      ).length,
      cancelled: rides.filter(
        (ride) => String(ride.status).toUpperCase() === "CANCELLED",
      ).length,
    }),
    [rides],
  );

  return (
    <div className="admin-rides-page">
      <div className="page-header">
        <div>
          <span className="admin-page-kicker">ADMINISTRATION</span>
          <h1>Manage Rides</h1>
          <p>View and manage all journeys across CommutePool.</p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => loadRides(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin-icon" : ""} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="admin-users-alert error-alert" role="alert">
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Close error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {message && (
        <div className="admin-users-alert success-alert" role="status">
          {message}
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Close message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="dashboard-stats admin-stats">
        <div className="dashboard-stat-card">
          <div className="stat-icon stat-blue">
            <CarFront size={20} />
          </div>
          <div>
            <span>Total rides</span>
            <strong>{loading ? "—" : counts.total}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-violet">
            <MapPin size={20} />
          </div>
          <div>
            <span>Available</span>
            <strong>{loading ? "—" : counts.available}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-coral">
            <X size={20} />
          </div>
          <div>
            <span>Cancelled</span>
            <strong>{loading ? "—" : counts.cancelled}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-violet">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Completed</span>
            <strong>{loading ? "—" : counts.completed}</strong>
          </div>
        </div>
      </div>

      <section className="content-card admin-rides-filter">
        <div className="admin-rides-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search by route, rider ID or ride ID..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="field-control"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter rides by status"
        >
          <option value="ALL">All statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="FULL">Full</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </section>

      <div className="page-header">
        <div>
          <h2>All rides</h2>
          <p>
            Showing {filteredRides.length} of {rides.length} rides
          </p>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <RefreshCw size={22} className="spin-icon" />
          <p>Loading rides...</p>
        </div>
      ) : filteredRides.length === 0 ? (
        <div className="empty-state">
          <CarFront size={35} />
          <h3>No rides found</h3>
          <p>Try changing your search or status filter.</p>
        </div>
      ) : (
        filteredRides.map((ride) => {
          const id = getRideId(ride);
          const status = String(ride.status || "").toUpperCase();
          const isBusy = busyId === id;
          const isClosed = ["CANCELLED", "COMPLETED"].includes(status);

          return (
            <article className="ride-card" key={id}>
              <div className="ride-card-header">
                <span className={`status ${getStatusClass(status)}`}>
                  {status || "UNKNOWN"}
                </span>

                <strong>Ride #{id}</strong>
              </div>

              <div className="ride-route">
                <MapPin size={18} color="#3858d6" />
                <strong>{ride.origin || "Origin unavailable"}</strong>

                <div className="ride-route-line" />

                <MapPin size={18} color="#ed795f" />
                <strong>{ride.destination || "Destination unavailable"}</strong>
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
                  {ride.availableSeats ?? "—"} / {ride.totalSeats ?? "—"} seats
                </span>

                <span>
                  <CarFront size={15} />
                  {ride.vehicleType || "Vehicle unavailable"}
                </span>
              </div>

              <div className="ride-details">
                <p>
                  <strong>Rider ID:</strong> {ride.riderId ?? "—"}
                </p>
                <p>
                  <strong>Fare per seat:</strong> ₹{ride.farePerSeat ?? "—"}
                </p>
              </div>

              <div className="ride-card-actions">
                {!isClosed && (
                  <>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => openEdit(ride)}
                      disabled={busyId !== null}
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      type="button"
                      className="danger-button"
                      onClick={() => cancelRide(ride)}
                      disabled={busyId !== null}
                    >
                      {isBusy ? (
                        <RefreshCw size={15} className="spin-icon" />
                      ) : (
                        <Ban size={15} />
                      )}
                      Cancel ride
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="danger-button"
                  onClick={() => deleteRide(ride)}
                  disabled={busyId !== null}
                >
                  {isBusy ? (
                    <RefreshCw size={15} className="spin-icon" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                  Delete
                </button>
              </div>
            </article>
          );
        })
      )}

      {editingRide && (
        <div className="admin-modal-overlay" onMouseDown={closeEdit}>
          <section
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-ride-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <h2 id="edit-ride-title">Edit ride</h2>
                <p>
                  Update the journey details for ride #{getRideId(editingRide)}.
                </p>
              </div>

              <button
                type="button"
                className="secondary-button"
                onClick={closeEdit}
                disabled={saving}
                aria-label="Close edit form"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveRide}>
              <div className="form-grid">
                <div>
                  <label className="field-label" htmlFor="admin-ride-origin">
                    Origin
                  </label>
                  <input
                    id="admin-ride-origin"
                    className="field-control"
                    value={form.origin}
                    onChange={(event) =>
                      updateField("origin", event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label
                    className="field-label"
                    htmlFor="admin-ride-destination"
                  >
                    Destination
                  </label>
                  <input
                    id="admin-ride-destination"
                    className="field-control"
                    value={form.destination}
                    onChange={(event) =>
                      updateField("destination", event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="admin-ride-date">
                    Travel date
                  </label>
                  <input
                    id="admin-ride-date"
                    type="date"
                    className="field-control"
                    value={form.travelDate}
                    onChange={(event) =>
                      updateField("travelDate", event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="admin-ride-time">
                    Departure time
                  </label>
                  <input
                    id="admin-ride-time"
                    type="time"
                    className="field-control"
                    value={form.departureTime}
                    onChange={(event) =>
                      updateField("departureTime", event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="admin-ride-vehicle">
                    Vehicle type
                  </label>
                  <select
                    id="admin-ride-vehicle"
                    className="field-control"
                    value={form.vehicleType}
                    onChange={(event) =>
                      updateField("vehicleType", event.target.value)
                    }
                  >
                    <option value="CAR">Car</option>
                    <option value="BIKE">Bike</option>
                  </select>
                </div>

                <div>
                  <label className="field-label" htmlFor="admin-ride-seats">
                    Total seats
                  </label>
                  <input
                    id="admin-ride-seats"
                    type="number"
                    min="1"
                    max="8"
                    className="field-control"
                    value={form.totalSeats}
                    onChange={(event) =>
                      updateField("totalSeats", event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="admin-ride-fare">
                    Fare per seat (₹)
                  </label>
                  <input
                    id="admin-ride-fare"
                    type="number"
                    min="0"
                    step="0.01"
                    className="field-control"
                    value={form.farePerSeat}
                    onChange={(event) =>
                      updateField("farePerSeat", event.target.value)
                    }
                    required
                  />
                </div>

                {[
                  ["originLat", "Origin latitude"],
                  ["originLng", "Origin longitude"],
                  ["destinationLat", "Destination latitude"],
                  ["destinationLng", "Destination longitude"],
                ].map(([name, label]) => (
                  <div key={name}>
                    <label className="field-label" htmlFor={`admin-${name}`}>
                      {label}
                    </label>
                    <input
                      id={`admin-${name}`}
                      type="number"
                      step="any"
                      className="field-control"
                      value={form[name]}
                      onChange={(event) =>
                        updateField(name, event.target.value)
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeEdit}
                  disabled={saving}
                >
                  Close
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? (
                    <RefreshCw size={16} className="spin-icon" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
