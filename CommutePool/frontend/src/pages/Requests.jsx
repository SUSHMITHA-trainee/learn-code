import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  ClipboardList,
  CalendarDays,
  Clock3,
  MapPin,
  Users,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Check,
  Ban,
  CarFront,
} from "lucide-react";

import api, { getErrorMessage } from "../api";

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("cp_user") || "null");
  } catch {
    return null;
  }
}

function getArray(data) {
  if (Array.isArray(data)) return data;
  return data?.content || data?.requests || data?.rides || [];
}

function getStatus(request) {
  return String(request.status || "UNKNOWN").toUpperCase();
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
  return value ? String(value).slice(0, 5) : "Time unavailable";
}

function formatDateTime(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).replace("T", " ");
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getStatusClass(status) {
  switch (status) {
    case "CONFIRMED":
      return "accepted";

    case "REJECTED":
    case "CANCELLED":
    case "EXPIRED":
      return "rejected";

    case "PENDING":
    case "WAITING_LIST":
    case "AWAITING_CONFIRMATION":
      return "pending";

    default:
      return "pending";
  }
}

function getHomePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  return "/passenger";
}

function getRoleTitle(role) {
  if (role === "ADMIN") return "All Ride Requests";
  if (role === "DRIVER") return "Incoming Ride Requests";
  return "My Ride Requests";
}

function getRoleDescription(role) {
  if (role === "ADMIN") {
    return "Monitor ride requests across the CommutePool platform.";
  }

  if (role === "DRIVER") {
    return "Review passenger requests and manage your ride bookings.";
  }

  return "Track your ride requests, waiting-list position and booking confirmations.";
}

function getStatusDescription(status) {
  switch (status) {
    case "PENDING":
      return "Waiting for the Rider to accept or reject this request.";

    case "WAITING_LIST":
      return "Waiting for seats to become available. Promotion is automatic.";

    case "AWAITING_CONFIRMATION":
      return "Both Rider and Passenger must confirm before the deadline.";

    case "CONFIRMED":
      return "Both Rider and Passenger have confirmed this booking.";

    case "REJECTED":
      return "The Rider rejected this request.";

    case "EXPIRED":
      return "The confirmation deadline expired.";

    case "CANCELLED":
      return "This ride request has been cancelled.";

    default:
      return "Request status information is unavailable.";
  }
}

export default function Requests() {
  const user = getUser();
  const role = user?.activeRole;

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadRequests = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        if (role === "ADMIN") {
          const response = await api.get("/admin/requests");

          setRequests(
            getArray(response.data).map((request) => ({
              ...request,
            })),
          );
        } else if (role === "DRIVER") {
          const ridesResponse = await api.get("/rides/mine");
          const rides = getArray(ridesResponse.data);

          const results = await Promise.all(
            rides.map(async (ride) => {
              const rideId = ride.id ?? ride.rideId;

              if (rideId == null) return [];

              const response = await api.get(`/rides/${rideId}/requests`);

              return getArray(response.data).map((request) => ({
                ...request,
                ride: request.ride || ride,
                rideId,
              }));
            }),
          );

          setRequests(results.flat());
        } else {
          const response = await api.get("/requests/mine");

          setRequests(getArray(response.data));
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [role],
  );

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function performAction(request, action) {
    if (busyId !== null) return;

    const requestId = request.id ?? request.requestId;
    const rideId = request.rideId ?? request.ride?.id ?? request.ride?.rideId;

    if (requestId == null) {
      setError("Request ID is missing.");
      return;
    }

    if (role === "DRIVER" && rideId == null) {
      setError("Ride ID is missing for this request.");
      return;
    }

    const actionMessages = {
      accept: "Accept this passenger's request?",
      reject: "Reject this passenger's request?",
      confirm: "Confirm your participation in this booking?",
      cancel: "Cancel this ride request?",
    };

    if (!window.confirm(actionMessages[action])) {
      return;
    }

    setBusyId(requestId);
    setError("");
    setMessage("");

    try {
      if (role === "DRIVER" && action === "accept") {
        await api.post(`/rides/${rideId}/requests/${requestId}/accept`);

        setMessage(
          "Request accepted. Both parties must now confirm the booking.",
        );
      } else if (role === "DRIVER" && action === "reject") {
        await api.post(`/rides/${rideId}/requests/${requestId}/reject`);

        setMessage("Ride request rejected.");
      } else if (
        (role === "DRIVER" || role === "PASSENGER") &&
        action === "confirm"
      ) {
        await api.post(`/requests/${requestId}/confirm`);

        setMessage("Your confirmation has been submitted successfully.");
      } else if (role === "PASSENGER" && action === "cancel") {
        await api.post(`/requests/${requestId}/cancel`);

        setMessage("Ride request cancelled successfully.");
      }

      await loadRequests(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  if (!user || !user.activeRole) {
    return <Navigate to="/login" replace />;
  }

  if (!["ADMIN", "DRIVER", "PASSENGER"].includes(role)) {
    return <Navigate to="/login" replace />;
  }

  const pendingCount = requests.filter(
    (request) => getStatus(request) === "PENDING",
  ).length;

  const confirmedCount = requests.filter(
    (request) => getStatus(request) === "CONFIRMED",
  ).length;

  const waitingCount = requests.filter(
    (request) => getStatus(request) === "WAITING_LIST",
  ).length;

  const awaitingCount = requests.filter(
    (request) => getStatus(request) === "AWAITING_CONFIRMATION",
  ).length;

  return (
    <div className="requests-page">
      <div className="page-header">
        <div>
          <span className="admin-page-kicker">
            {role === "ADMIN" ? "PLATFORM MANAGEMENT" : "RIDE MANAGEMENT"}
          </span>

          <h1>{getRoleTitle(role)}</h1>

          <p>{getRoleDescription(role)}</p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => loadRequests(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw size={16} className={refreshing ? "spin-icon" : ""} />

          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="admin-users-alert error-alert" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="admin-users-alert success-alert" role="status">
          {message}
        </div>
      )}

      {/* Statistics */}

      <div className="dashboard-stats">
        <div className="dashboard-stat-card">
          <div className="stat-icon stat-blue">
            <ClipboardList size={20} />
          </div>

          <div>
            <span>Total requests</span>
            <strong>{loading ? "—" : requests.length}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-violet">
            <Clock3 size={20} />
          </div>

          <div>
            <span>Pending requests</span>
            <strong>{loading ? "—" : pendingCount}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-blue">
            <CheckCircle2 size={20} />
          </div>

          <div>
            <span>Confirmed requests</span>
            <strong>{loading ? "—" : confirmedCount}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-violet">
            <Users size={20} />
          </div>

          <div>
            <span>Awaiting confirmation</span>
            <strong>{loading ? "—" : awaitingCount}</strong>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-icon stat-coral">
            <Clock3 size={20} />
          </div>

          <div>
            <span>Waiting list</span>
            <strong>{loading ? "—" : waitingCount}</strong>
          </div>
        </div>
      </div>

      {/* Request list */}

      <div className="page-header">
        <div>
          <h2>Request details</h2>
          <p>Review the current status and available actions.</p>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <RefreshCw size={22} className="spin-icon" />
          <p>Loading requests...</p>
        </div>
      ) : requests.length === 0 ? (
        <div className="empty-state">
          <ClipboardList size={35} />

          <h3>No ride requests found</h3>

          <p>
            {role === "DRIVER"
              ? "You have not received any requests for your rides yet."
              : role === "ADMIN"
                ? "There are no ride requests on the platform yet."
                : "You have not submitted any ride requests yet."}
          </p>
        </div>
      ) : (
        <div className="requests-list">
          {requests.map((request, index) => {
            const requestId = request.id ?? request.requestId;
            const id = requestId ?? index;

            const status = getStatus(request);
            const ride = request.ride || {};

            const rideId = request.rideId ?? ride.id ?? ride.rideId;

            const isBusy = busyId === requestId;

            const canAccept = role === "DRIVER" && status === "PENDING";

            const canReject =
              role === "DRIVER" && ["PENDING", "WAITING_LIST"].includes(status);

            const canConfirm =
              ["DRIVER", "PASSENGER"].includes(role) &&
              status === "AWAITING_CONFIRMATION" &&
              (role === "DRIVER"
                ? !request.riderConfirmed
                : !request.passengerConfirmed);

            const canCancel =
              role === "PASSENGER" &&
              [
                "PENDING",
                "WAITING_LIST",
                "AWAITING_CONFIRMATION",
                "CONFIRMED",
              ].includes(status);

            return (
              <article className="content-card request-card" key={id}>
                <div className="request-card-header">
                  <div>
                    <span className="request-card-label">
                      REQUEST #{requestId ?? "—"}
                    </span>

                    <h3>
                      {ride.origin || "Ride details unavailable"}
                      {ride.destination ? ` → ${ride.destination}` : ""}
                    </h3>
                  </div>

                  <span className={`status ${getStatusClass(status)}`}>
                    {status.replaceAll("_", " ")}
                  </span>
                </div>

                {/* Ride details and participant details */}

                <div className="request-card-details">
                  <div>
                    <MapPin size={16} />
                    <span>Ride ID: {rideId ?? "—"}</span>
                  </div>

                  {/* Passenger sees rider immediately after Ride ID */}

                  {role === "PASSENGER" && (
                    <>
                      <div>
                        <CarFront size={16} />
                        <span>
                          Rider:{" "}
                          <strong>
                            {request.riderName || "Name unavailable"}
                          </strong>
                        </span>
                      </div>

                      <div>
                        <span>
                          Rider phone: {request.riderPhone || "Not provided"}
                        </span>
                      </div>
                    </>
                  )}

                  {/* Driver sees passenger immediately after Ride ID */}

                  {role === "DRIVER" && (
                    <>
                      <div>
                        <Users size={16} />
                        <span>
                          Passenger:{" "}
                          <strong>
                            {request.passengerName || "Name unavailable"}
                          </strong>
                        </span>
                      </div>

                      <div>
                        <span>
                          Passenger phone:{" "}
                          {request.passengerPhone || "Not provided"}
                        </span>
                      </div>
                    </>
                  )}

                  <div>
                    <CalendarDays size={16} />
                    <span>{formatDate(ride.travelDate)}</span>
                  </div>

                  <div>
                    <Clock3 size={16} />
                    <span>{formatTime(ride.departureTime)}</span>
                  </div>

                  <div>
                    <Users size={16} />
                    <span>
                      Seats requested: {request.seatsRequested ?? "—"}
                    </span>
                  </div>

                  {request.distanceKm != null && (
                    <div>
                      <MapPin size={16} />
                      <span>
                        Passenger distance:{" "}
                        {Number(request.distanceKm).toFixed(2)} km
                      </span>
                    </div>
                  )}

                  {request.farePerSeat != null && (
                    <div>
                      <CarFront size={16} />
                      <span>
                        Passenger fare per seat: ₹{request.farePerSeat}
                      </span>
                    </div>
                  )}
                </div>

                {/* Admin information */}

                {role === "ADMIN" && (
                  <div className="request-card-details">
                    <div>
                      <Users size={16} />
                      <span>Passenger ID: {request.passengerId ?? "—"}</span>
                    </div>

                    <div>
                      <CarFront size={16} />
                      <span>
                        Rider ID:{" "}
                        {request.riderId ?? ride.riderId ?? "Not available"}
                      </span>
                    </div>

                    <div>
                      <span>
                        Passenger: {request.passengerName || "Not available"}
                      </span>
                    </div>

                    <div>
                      <span>Rider: {request.riderName || "Not available"}</span>
                    </div>
                  </div>
                )}

                {/* Confirmation information */}

                {status === "AWAITING_CONFIRMATION" && (
                  <div className="request-confirmation-panel">
                    <h4>Booking confirmation</h4>

                    <div className="request-card-details">
                      <div>
                        <CheckCircle2 size={16} />

                        <span>
                          Rider:{" "}
                          {request.riderConfirmed ? "Confirmed" : "Pending"}
                        </span>
                      </div>

                      <div>
                        <CheckCircle2 size={16} />

                        <span>
                          Passenger:{" "}
                          {request.passengerConfirmed ? "Confirmed" : "Pending"}
                        </span>
                      </div>
                    </div>

                    <p>
                      <Clock3 size={15} />
                      Confirmation deadline:{" "}
                      {formatDateTime(request.confirmationDeadline)}
                    </p>
                  </div>
                )}

                {status === "CONFIRMED" && (
                  <div className="request-confirmation-panel">
                    <p>
                      <CheckCircle2 size={16} />
                      Both parties have confirmed this booking.
                    </p>

                    {request.confirmedAt && (
                      <p>Confirmed on: {formatDateTime(request.confirmedAt)}</p>
                    )}
                  </div>
                )}

                {/* Status description */}

                <p className="request-status-description">
                  {getStatusDescription(status)}
                </p>

                {/* Request footer */}

                <div className="request-card-footer">
                  <span>Requested on: {formatDate(request.createdAt)}</span>

                  <div className="request-card-actions">
                    {canAccept && (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => performAction(request, "accept")}
                        disabled={busyId !== null}
                      >
                        <Check size={15} />
                        Accept
                      </button>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => performAction(request, "reject")}
                        disabled={busyId !== null}
                      >
                        <XCircle size={15} />
                        Reject
                      </button>
                    )}

                    {canConfirm && (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => performAction(request, "confirm")}
                        disabled={busyId !== null}
                      >
                        <CheckCircle2 size={15} />

                        {role === "DRIVER"
                          ? "Confirm as Rider"
                          : "Confirm booking"}
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => performAction(request, "cancel")}
                        disabled={busyId !== null}
                      >
                        <Ban size={15} />
                        Cancel request
                      </button>
                    )}

                    {isBusy && <RefreshCw size={17} className="spin-icon" />}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
