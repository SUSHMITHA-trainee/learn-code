import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import Layout from "./components/Layout";
import { Login, Register } from "./pages/Auth";

import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import AdminRides from "./pages/AdminRides";

import Dashboard from "./pages/Dashboard";
import { PostRide, SearchRides, MyRides } from "./pages/Rides";

import Requests from "./pages/Requests";
import Profile from "./pages/Profile";

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("cp_user") || "{}");
  } catch {
    return {};
  }
}

function getHomePath(user = getUser()) {
  switch (user.activeRole) {
    case "ADMIN":
      return "/admin";
    case "DRIVER":
      return "/driver";
    case "PASSENGER":
      return "/passenger";
    default:
      return "/login";
  }
}

function RequireAuth({ children }) {
  const location = useLocation();

  return localStorage.getItem("cp_token") ? (
    children
  ) : (
    <Navigate to="/login" replace state={{ from: location }} />
  );
}

function GuestOnly({ children }) {
  return localStorage.getItem("cp_token") ? (
    <Navigate to={getHomePath()} replace />
  ) : (
    children
  );
}

function RequireRole({ role, children }) {
  const user = getUser();
  const roles = user.roles || [];

  if (!roles.includes(role) || user.activeRole !== role) {
    return <Navigate to={getHomePath(user)} replace />;
  }

  return children;
}

function RoleHome() {
  return <Navigate to={getHomePath()} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* PUBLIC ROUTES */}

      <Route
        path="/login"
        element={
          <GuestOnly>
            <Login />
          </GuestOnly>
        }
      />

      <Route
        path="/register"
        element={
          <GuestOnly>
            <Register />
          </GuestOnly>
        }
      />

      {/* AUTHENTICATED ROUTES */}

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<RoleHome />} />

        {/* SHARED */}

        <Route path="/profile" element={<Profile />} />

        {/* ADMIN */}

        <Route
          path="/admin"
          element={
            <RequireRole role="ADMIN">
              <AdminDashboard />
            </RequireRole>
          }
        />

        <Route
          path="/admin/users"
          element={
            <RequireRole role="ADMIN">
              <AdminUsers />
            </RequireRole>
          }
        />

        <Route
          path="/admin/rides"
          element={
            <RequireRole role="ADMIN">
              <AdminRides />
            </RequireRole>
          }
        />

        <Route
          path="/admin/requests"
          element={
            <RequireRole role="ADMIN">
              <Requests />
            </RequireRole>
          }
        />

        {/* RIDER - BACKEND ROLE: DRIVER */}

        <Route
          path="/driver"
          element={
            <RequireRole role="DRIVER">
              <Dashboard />
            </RequireRole>
          }
        />

        <Route
          path="/post"
          element={
            <RequireRole role="DRIVER">
              <PostRide />
            </RequireRole>
          }
        />

        <Route
          path="/my-rides"
          element={
            <RequireRole role="DRIVER">
              <MyRides />
            </RequireRole>
          }
        />

        <Route
          path="/driver/requests"
          element={
            <RequireRole role="DRIVER">
              <Requests />
            </RequireRole>
          }
        />

        {/* PASSENGER */}

        <Route
          path="/passenger"
          element={
            <RequireRole role="PASSENGER">
              <Dashboard />
            </RequireRole>
          }
        />

        <Route
          path="/search"
          element={
            <RequireRole role="PASSENGER">
              <SearchRides />
            </RequireRole>
          }
        />

        <Route
          path="/requests"
          element={
            <RequireRole role="PASSENGER">
              <Requests />
            </RequireRole>
          }
        />
      </Route>

      {/* FALLBACK */}

      <Route path="*" element={<RoleHome />} />
    </Routes>
  );
}
