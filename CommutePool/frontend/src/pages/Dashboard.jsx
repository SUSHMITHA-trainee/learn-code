import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Search,
  CalendarDays,
  Users,
  CarFront,
  Clock3,
  Wallet,
  Plus,
  ArrowUpRight,
} from "lucide-react";

import api, { getErrorMessage } from "../api";
import LocationAutocomplete from "../components/LocationAutocomplete";

function getActiveRole() {
  try {
    return JSON.parse(localStorage.getItem("cp_user") || "{}").activeRole;
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const activeRole = getActiveRole();

  const isPassenger = activeRole === "PASSENGER";
  const isDriver = activeRole === "DRIVER";

  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState({
    origin: "",
    destination: "",
    originCoordinates: null,
    destinationCoordinates: null,
    date: "",
    seats: "1",
  });

  const [currentLocationField, setCurrentLocationField] = useState(null);

  function handleOriginCurrentLocation(isSelected) {
    setCurrentLocationField((current) => {
      if (isSelected) return "origin";
      return current === "origin" ? null : current;
    });
  }

  function handleDestinationCurrentLocation(isSelected) {
    setCurrentLocationField((current) => {
      if (isSelected) return "destination";
      return current === "destination" ? null : current;
    });
  }

  useEffect(() => {
    if (!isDriver) {
      setRides([]);
      setLoading(false);
      return;
    }

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/rides/mine");
        const data = response.data;

        setRides(
          Array.isArray(data) ? data : data?.content || data?.rides || [],
        );
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [isDriver]);

  function updateCoordinates(field, coordinates) {
    setSearch((previous) => ({
      ...previous,
      [field]: coordinates,
    }));
    setError("");
  }

  function handleSearch(event) {
    event.preventDefault();

    const origin = search.origin.trim();
    const destination = search.destination.trim();

    if (!origin || !destination) {
      setError("Please enter both pickup and destination.");
      return;
    }

    if (origin.toLowerCase() === destination.toLowerCase()) {
      setError("Pickup and destination cannot be the same.");
      return;
    }

    const validCoordinates = (coordinates) => {
      if (!coordinates) return false;

      const latitude = Number(coordinates.latitude);
      const longitude = Number(coordinates.longitude);

      return (
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
      );
    };

    if (!validCoordinates(search.originCoordinates)) {
      setError("Please select your pickup location from the suggestions.");
      return;
    }

    if (!validCoordinates(search.destinationCoordinates)) {
      setError("Please select your destination from the suggestions.");
      return;
    }

    setError("");

    const params = new URLSearchParams({
      origin,
      destination,
      originLat: String(search.originCoordinates.latitude),
      originLng: String(search.originCoordinates.longitude),
      destinationLat: String(search.destinationCoordinates.latitude),
      destinationLng: String(search.destinationCoordinates.longitude),
      seats: search.seats,
    });

    if (search.date) {
      params.set("date", search.date);
    }

    navigate(`/search?${params.toString()}`);
  }

  function updateLocationField(field, value) {
    setSearch((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "origin" ? { originCoordinates: null } : {}),
      ...(field === "destination" ? { destinationCoordinates: null } : {}),
    }));

    setError("");
  }

  const today = new Date().toISOString().split("T")[0];

  function formatDate(value) {
    if (!value) return "Date not available";

    return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatTime(value) {
    if (!value) return "--:--";
    return String(value).slice(0, 5);
  }

  const upcomingRides = rides
    .filter((ride) => ride.travelDate >= today)
    .slice(0, 3);

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div className="hero-content">
          <div className="hero-kicker">
            <span className="hero-kicker-dot" />
            YOUR JOURNEY STARTS HERE
          </div>

          <h1>
            Better journeys.
            <br />
            <span>Happen together.</span>
          </h1>

          <p>
            Discover rides, connect with fellow commuters and make every trip
            more affordable.
          </p>

          <div className="hero-actions">
            {isPassenger && (
              <button
                type="button"
                className="hero-primary-button"
                onClick={() => navigate("/search")}
              >
                <Search size={18} />
                Find a ride
                <ArrowRight size={17} />
              </button>
            )}

            {isDriver && (
              <button
                type="button"
                className="hero-primary-button"
                onClick={() => navigate("/post")}
              >
                <Plus size={18} />
                Offer a ride
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>

        <div className="hero-decoration">
          <div className="hero-circle hero-circle-one" />
          <div className="hero-circle hero-circle-two" />

          <div className="hero-route-card">
            <div className="route-card-top">
              <span className="route-live-dot" />
              Shared journeys
            </div>

            <div className="route-visual">
              <div className="route-point">
                <span className="route-pin pickup-pin" />
                <div>
                  <small>FROM</small>
                  <strong>Your location</strong>
                </div>
              </div>

              <div className="route-line" />

              <div className="route-point">
                <span className="route-pin destination-pin" />
                <div>
                  <small>TO</small>
                  <strong>Your destination</strong>
                </div>
              </div>
            </div>

            <div className="route-card-footer">
              <Users size={16} />
              Travel together, save together
            </div>
          </div>
        </div>
      </section>

      {isPassenger && (
        <section className="dashboard-search-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">PLAN YOUR JOURNEY</span>
              <h2>Where would you like to go?</h2>
              <p>Find a ride that fits your schedule.</p>
            </div>
          </div>

          <form className="dashboard-search-form" onSubmit={handleSearch}>
            <div className="search-field">
              <LocationAutocomplete
                label="PICKUP LOCATION"
                value={search.origin}
                placeholder="Enter pickup location"
                currentLocationDisabled={currentLocationField === "destination"}
                onChange={(value) => updateLocationField("origin", value)}
                onCoordinatesChange={(coordinates) =>
                  updateCoordinates("originCoordinates", coordinates)
                }
                onCurrentLocationChange={handleOriginCurrentLocation}
              />
            </div>

            <div className="search-divider" />

            <div className="search-field">
              <LocationAutocomplete
                label="DROP LOCATION"
                value={search.destination}
                placeholder="Where are you going?"
                currentLocationDisabled={currentLocationField === "origin"}
                onChange={(value) => updateLocationField("destination", value)}
                onCoordinatesChange={(coordinates) =>
                  updateCoordinates("destinationCoordinates", coordinates)
                }
                onCurrentLocationChange={handleDestinationCurrentLocation}
              />
            </div>

            <div className="search-divider" />

            <div className="search-field date-search-field">
              <label htmlFor="dashboard-date">TRAVEL DATE</label>
              <div className="search-input-wrap">
                <CalendarDays size={19} />
                <input
                  id="dashboard-date"
                  type="date"
                  min={today}
                  value={search.date}
                  onChange={(event) =>
                    setSearch((previous) => ({
                      ...previous,
                      date: event.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="search-divider" />

            <div className="search-field seats-search-field">
              <label htmlFor="dashboard-seats">PASSENGERS</label>
              <div className="search-input-wrap">
                <Users size={19} />
                <select
                  id="dashboard-seats"
                  value={search.seats}
                  onChange={(event) =>
                    setSearch((previous) => ({
                      ...previous,
                      seats: event.target.value,
                    }))
                  }
                >
                  {[1, 2, 3, 4, 5, 6].map((number) => (
                    <option key={number} value={number}>
                      {number} {number === 1 ? "person" : "people"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" className="dashboard-search-button">
              <Search size={19} />
              Search rides
            </button>
          </form>

          {error && (
            <div className="dashboard-error" role="alert">
              {error}
            </div>
          )}
        </section>
      )}

      {isDriver && (
        <section className="dashboard-stats">
          <div className="dashboard-stat-card">
            <div className="stat-icon stat-blue">
              <CarFront size={21} />
            </div>
            <div>
              <span>My posted rides</span>
              <strong>{loading ? "—" : rides.length}</strong>
              <small>All your journeys</small>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="stat-icon stat-violet">
              <CalendarDays size={21} />
            </div>
            <div>
              <span>Upcoming rides</span>
              <strong>{loading ? "—" : upcomingRides.length}</strong>
              <small>Scheduled journeys</small>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="stat-icon stat-coral">
              <Wallet size={21} />
            </div>
            <div>
              <span>Travel smarter</span>
              <strong>Save</strong>
              <small>Share your travel costs</small>
            </div>
          </div>
        </section>
      )}

      {isDriver && (
        <section className="dashboard-bottom-section">
          <div className="upcoming-section">
            <div className="section-heading section-heading-row">
              <div>
                <span className="eyebrow">YOUR ACTIVITY</span>
                <h2>Upcoming journeys</h2>
              </div>

              <button
                className="text-link"
                onClick={() => navigate("/my-rides")}
              >
                View all <ArrowUpRight size={17} />
              </button>
            </div>

            {loading ? (
              <div className="dashboard-empty">Loading your journeys...</div>
            ) : upcomingRides.length === 0 ? (
              <div className="dashboard-empty">
                <div className="empty-icon">
                  <CarFront size={25} />
                </div>

                <h3>No upcoming journeys yet</h3>
                <p>
                  Your posted rides will appear here. You can also explore rides
                  offered by other commuters.
                </p>

                <button
                  className="empty-action"
                  onClick={() => navigate("/post")}
                >
                  Offer a ride <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div className="upcoming-ride-list">
                {upcomingRides.map((ride) => (
                  <div className="upcoming-ride-card" key={ride.id}>
                    <div className="upcoming-ride-date">
                      <CalendarDays size={18} />
                      <span>{formatDate(ride.travelDate)}</span>
                    </div>

                    <div className="upcoming-route">
                      <div>
                        <span className="route-small-dot" />
                        <strong>{ride.origin}</strong>
                      </div>

                      <div className="upcoming-route-line" />

                      <div>
                        <span className="route-small-dot destination-dot" />
                        <strong>{ride.destination}</strong>
                      </div>
                    </div>

                    <div className="upcoming-ride-meta">
                      <span>
                        <Clock3 size={15} />
                        {formatTime(ride.departureTime)}
                      </span>

                      <span>
                        <Users size={15} />
                        {ride.totalSeats ?? "—"} seats
                      </span>

                      <strong>₹{ride.farePerSeat ?? "—"}</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <aside className="dashboard-side-card">
            <div className="side-card-icon">
              <CarFront size={25} />
            </div>

            <span className="eyebrow">SHARE YOUR JOURNEY</span>

            <h2>Have an empty seat?</h2>

            <p>
              Turn your everyday commute into a shared journey. Offer your ride
              and connect with fellow travellers.
            </p>

            <button
              className="side-card-button"
              onClick={() => navigate("/post")}
            >
              Offer a ride <ArrowRight size={17} />
            </button>

            <div className="side-card-decoration">COMMUTEPOOL</div>
          </aside>
        </section>
      )}

      {isPassenger && (
        <section className="dashboard-bottom-section">
          <div className="upcoming-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR NEXT JOURNEY</span>
                <h2>Ready to find a ride?</h2>
                <p>
                  Search for a shared journey that matches your pickup,
                  destination and schedule.
                </p>
              </div>
            </div>

            <div className="dashboard-empty">
              <div className="empty-icon">
                <Search size={25} />
              </div>

              <h3>Find your next commute</h3>
              <p>
                Choose your pickup and destination to discover available rides.
              </p>

              <button
                type="button"
                className="empty-action"
                onClick={() => navigate("/search")}
              >
                Find a ride <ArrowRight size={16} />
              </button>
            </div>
          </div>

          <aside className="dashboard-side-card">
            <div className="side-card-icon">
              <CarFront size={25} />
            </div>

            <span className="eyebrow">COMMUTEPOOL</span>

            <h2>Travel together</h2>

            <p>
              Find shared journeys, connect with commuters and make your daily
              travel easier.
            </p>

            <button
              type="button"
              className="side-card-button"
              onClick={() => navigate("/search")}
            >
              Find a ride <ArrowRight size={17} />
            </button>

            <div className="side-card-decoration">COMMUTEPOOL</div>
          </aside>
        </section>
      )}
    </div>
  );
}
