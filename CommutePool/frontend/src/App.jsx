import React, { useEffect, useState } from "react";
import { api, token } from "./api";
import RideMap from "./RideMap";
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export default function App() {
  const [auth, setAuth] = useState(!!token()),
    [mode, setMode] = useState("login"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [message, setMessage] = useState(""),
    [rides, setRides] = useState([]),
    [mine, setMine] = useState([]),
    [requests, setRequests] = useState([]),
    [incoming, setIncoming] = useState([]),
    [origin, setOrigin] = useState(""),
    [destination, setDestination] = useState(""),
    [date, setDate] = useState(today()),
    [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    origin: "",
    destination: "",
    travelDate: today(),
    departureTime: "09:00",
    vehicleType: "CAR",
    totalSeats: 3,
    farePerSeat: 0,
    originLat: "",
    originLng: "",
    destinationLat: "",
    destinationLng: "",
  });
  async function load() {
    try {
      const [a, b] = await Promise.all([
        api("/rides/mine"),
        api("/requests/mine"),
      ]);
      setMine(a);
      setRequests(b);
      const all = await Promise.all(
        a.map((r) => api(`/rides/${r.id}/requests`).catch(() => [])),
      );
      setIncoming(all.flat());
    } catch (e) {
      setMessage(e.message);
    }
  }
  useEffect(() => {
    if (auth) load();
  }, [auth]);
  async function submitAuth(e) {
    e.preventDefault();
    try {
      const data = await api(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(
          mode === "login"
            ? { email, password }
            : { fullName: name, email, password, phone: "" },
        ),
      });
      localStorage.setItem("cp_token", data.token);
      setAuth(true);
      setMessage("Welcome to CommutePool");
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function search(e) {
    e.preventDefault();
    try {
      setRides(
        await api(
          `/rides/search?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&date=${date}&seats=1`,
        ),
      );
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function createRide(e) {
    e.preventDefault();
    try {
      await api("/rides", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          totalSeats: Number(form.totalSeats),
          farePerSeat: Number(form.farePerSeat),
          originLat: form.originLat === "" ? null : Number(form.originLat),
          originLng: form.originLng === "" ? null : Number(form.originLng),
          destinationLat:
            form.destinationLat === "" ? null : Number(form.destinationLat),
          destinationLng:
            form.destinationLng === "" ? null : Number(form.destinationLng),
        }),
      });
      setMessage("Ride published");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function requestRide(id) {
    try {
      await api(`/rides/${id}/requests`, {
        method: "POST",
        body: JSON.stringify({ seats: 1 }),
      });
      setMessage("Request submitted");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }
  async function action(path) {
    try {
      await api(path, { method: "POST" });
      setMessage("Updated successfully");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }
  if (!auth)
    return (
      <main className="auth">
        <section className="panel">
          <h1>CommutePool</h1>
          <p>Share your journey. Make commuting easier.</p>
          <div className="tabs">
            <button onClick={() => setMode("login")}>Login</button>
            <button onClick={() => setMode("register")}>Register</button>
          </div>
          <form onSubmit={submitAuth}>
            {mode === "register" && (
              <input
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password (8+ characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength="8"
              required
            />
            <button className="primary">
              {mode === "login" ? "Login" : "Create account"}
            </button>
          </form>
          {message && <p className="notice">{message}</p>}
        </section>
      </main>
    );
  return (
    <main>
      <header>
        <div>
          <h1>CommutePool</h1>
          <p>Find and share your commute</p>
        </div>
        <button
          onClick={() => {
            localStorage.removeItem("cp_token");
            setAuth(false);
          }}
        >
          Logout
        </button>
      </header>
      {message && <p className="notice">{message}</p>}
      <section className="panel">
        <h2>Find a ride</h2>
        <form className="grid" onSubmit={search}>
          <input
            placeholder="Starting point"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
          />
          <input
            placeholder="Destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
          <input
            type="date"
            value={date}
            min={today()}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="primary">Search rides</button>
        </form>
        {rides.map((r) => (
          <article className="ride" key={r.id}>
            <div>
              <b>
                {r.origin} → {r.destination}
              </b>
              <p>
                {r.travelDate} at {r.departureTime} · {r.vehicleType}
              </p>
              <p>
                {r.availableSeats} seats · ₹{r.farePerSeat} per seat
              </p>
              <button onClick={() => requestRide(r.id)}>Request seat</button>
              <button onClick={() => setSelected(r)}>Map</button>
            </div>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Publish a ride</h2>
        <form className="grid" onSubmit={createRide}>
          {["origin", "destination"].map((k) => (
            <input
              key={k}
              placeholder={k === "origin" ? "Starting point" : "Destination"}
              value={form[k]}
              required
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          ))}
          <input
            type="date"
            min={today()}
            value={form.travelDate}
            onChange={(e) => setForm({ ...form, travelDate: e.target.value })}
          />
          <input
            type="time"
            value={form.departureTime}
            onChange={(e) =>
              setForm({ ...form, departureTime: e.target.value })
            }
          />
          <select
            value={form.vehicleType}
            onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
          >
            <option>CAR</option>
            <option>MOTORCYCLE</option>
            <option>SCOOTER</option>
          </select>
          <input
            type="number"
            min="1"
            max="8"
            value={form.totalSeats}
            onChange={(e) => setForm({ ...form, totalSeats: e.target.value })}
          />
          <input
            type="number"
            min="0"
            step=".01"
            value={form.farePerSeat}
            onChange={(e) => setForm({ ...form, farePerSeat: e.target.value })}
          />
          <input
            type="number"
            step="any"
            placeholder="Start latitude (optional)"
            value={form.originLat}
            onChange={(e) => setForm({ ...form, originLat: e.target.value })}
          />
          <input
            type="number"
            step="any"
            placeholder="Start longitude (optional)"
            value={form.originLng}
            onChange={(e) => setForm({ ...form, originLng: e.target.value })}
          />
          <input
            type="number"
            step="any"
            placeholder="Destination latitude (optional)"
            value={form.destinationLat}
            onChange={(e) =>
              setForm({ ...form, destinationLat: e.target.value })
            }
          />
          <input
            type="number"
            step="any"
            placeholder="Destination longitude (optional)"
            value={form.destinationLng}
            onChange={(e) =>
              setForm({ ...form, destinationLng: e.target.value })
            }
          />
          <button className="primary">Publish ride</button>
        </form>
      </section>
      <section className="panel">
        <h2>My rides</h2>
        {mine.map((r) => (
          <article className="ride" key={r.id}>
            <b>
              {r.origin} → {r.destination}
            </b>
            <p>
              {r.travelDate} · {r.status} · {r.availableSeats}/{r.totalSeats}{" "}
              seats available
            </p>
            <button onClick={() => setSelected(r)}>Map</button>
            {r.status !== "CANCELLED" && r.status !== "COMPLETED" && (
              <button onClick={() => action(`/rides/${r.id}/complete`)}>
                Mark completed
              </button>
            )}
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Incoming requests</h2>
        {incoming.map((q) => (
          <article className="ride" key={q.id}>
            <b>
              Ride #{q.rideId} · Passenger #{q.passengerId}
            </b>
            <p>
              {q.status} · {q.seatsRequested} seat(s)
            </p>
            {["PENDING"].includes(q.status) && (
              <>
                <button
                  onClick={() =>
                    action(`/rides/${q.rideId}/requests/${q.id}/accept`)
                  }
                >
                  Accept
                </button>
                <button
                  onClick={() =>
                    action(`/rides/${q.rideId}/requests/${q.id}/reject`)
                  }
                >
                  Reject
                </button>
              </>
            )}
          </article>
        ))}
      </section>
      \n{" "}
      <section className="panel">
        <h2>My requests</h2>
        {requests.map((q) => (
          <article className="ride" key={q.id}>
            <b>Ride #{q.rideId}</b>
            <p>
              {q.status} · {q.seatsRequested} seat(s)
            </p>
            {q.status === "AWAITING_CONFIRMATION" && (
              <button onClick={() => action(`/requests/${q.id}/confirm`)}>
                Confirm my seat
              </button>
            )}
            {["PENDING", "WAITING_LIST", "AWAITING_CONFIRMATION"].includes(
              q.status,
            ) && (
              <button onClick={() => action(`/requests/${q.id}/cancel`)}>
                Cancel request
              </button>
            )}
          </article>
        ))}
      </section>
      {selected && (
        <section className="panel">
          <button onClick={() => setSelected(null)}>Close map</button>
          <h2>
            {selected.origin} → {selected.destination}
          </h2>
          <RideMap ride={selected} />
        </section>
      )}
    </main>
  );
}
