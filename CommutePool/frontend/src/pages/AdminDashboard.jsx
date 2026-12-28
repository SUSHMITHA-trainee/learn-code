import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  CarFront,
  ClipboardList,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

import api, { getErrorMessage } from "../api";

const initialStats = {
  totalUsers: 0,
  activeUsers: 0,
  inactiveUsers: 0,
  totalRides: 0,
  totalRequests: 0,
};

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await api.get("/admin/dashboard");

      const data = response.data || {};

      setStats({
        totalUsers: Number(data.totalUsers ?? 0),
        activeUsers: Number(data.activeUsers ?? 0),
        inactiveUsers: Number(data.inactiveUsers ?? 0),
        totalRides: Number(data.totalRides ?? 0),
        totalRequests: Number(data.totalRequests ?? 0),
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cards = [
    {
      label: "Total users",
      value: stats.totalUsers,
      description: "Registered members",
      icon: Users,
      color: "stat-blue",
    },
    {
      label: "Active users",
      value: stats.activeUsers,
      description: "Currently active accounts",
      icon: UserCheck,
      color: "stat-violet",
    },
    {
      label: "Inactive users",
      value: stats.inactiveUsers,
      description: "Deactivated accounts",
      icon: UserX,
      color: "stat-coral",
    },
    {
      label: "Total rides",
      value: stats.totalRides,
      description: "Posted journeys",
      icon: CarFront,
      color: "stat-blue",
    },
    {
      label: "Total requests",
      value: stats.totalRequests,
      description: "Ride booking requests",
      icon: ClipboardList,
      color: "stat-violet",
    },
  ];

  const managementLinks = [
    {
      title: "Manage Users",
      description:
        "View members, update details, manage roles and account status.",
      icon: Users,
      path: "/admin/users",
      color: "stat-blue",
    },
    {
      title: "Manage Rides",
      description: "Review posted journeys and manage ride availability.",
      icon: CarFront,
      path: "/admin/rides",
      color: "stat-violet",
    },
    {
      title: "Manage Requests",
      description: "Monitor ride requests and their confirmation statuses.",
      icon: ClipboardList,
      path: "/admin/requests",
      color: "stat-coral",
    },
  ];

  return (
    <div className="dashboard-page admin-dashboard">
      <section className="dashboard-hero admin-hero">
        <div className="hero-content">
          <div className="hero-kicker">
            <span className="hero-kicker-dot" />
            PLATFORM MANAGEMENT
          </div>

          <h1>
            Welcome to
            <br />
            <span>CommutePool Admin.</span>
          </h1>

          <p>
            Monitor platform activity, manage registered members and oversee
            shared journeys from one place.
          </p>
        </div>

        <div className="hero-decoration">
          <div className="hero-circle hero-circle-one" />
          <div className="hero-circle hero-circle-two" />

          <div className="hero-route-card">
            <div className="route-card-top">
              <span className="route-live-dot" />
              Administration
            </div>

            <div className="route-visual">
              <div className="route-point">
                <span className="route-pin pickup-pin" />
                <div>
                  <small>PLATFORM</small>
                  <strong>CommutePool</strong>
                </div>
              </div>

              <div className="route-line" />

              <div className="route-point">
                <span className="route-pin destination-pin" />
                <div>
                  <small>MANAGEMENT</small>
                  <strong>Users and rides</strong>
                </div>
              </div>
            </div>

            <div className="route-card-footer">
              <Users size={16} />
              Platform overview
            </div>
          </div>
        </div>
      </section>

      <section className="dashboard-search-section">
        <div className="section-heading section-heading-row">
          <div>
            <span className="eyebrow">PLATFORM OVERVIEW</span>
            <h2>Dashboard statistics</h2>
            <p>Current summary of your CommutePool platform.</p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => loadDashboard(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "spin-icon" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="dashboard-error" role="alert">
            <span>{error}</span>

            <button
              type="button"
              className="secondary-button"
              onClick={() => loadDashboard()}
              disabled={loading}
            >
              Try again
            </button>
          </div>
        )}

        <div className="dashboard-stats admin-stats">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <div className="dashboard-stat-card" key={card.label}>
                <div className={`stat-icon ${card.color}`}>
                  <Icon size={21} />
                </div>

                <div>
                  <span>{card.label}</span>
                  <strong>
                    {loading ? "—" : card.value.toLocaleString("en-IN")}
                  </strong>
                  <small>{card.description}</small>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="content-card admin-welcome-card">
        <div className="form-section-heading">
          <div className="admin-role-heading">
            <div className="admin-role-heading-icon">
              <ShieldCheck size={20} />
            </div>

            <div>
              <h2>Administration centre</h2>
              <p>Manage the main areas of your CommutePool platform.</p>
            </div>
          </div>
        </div>

        <div className="admin-management-grid">
          {managementLinks.map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                className="admin-management-card"
                key={item.path}
                onClick={() => navigate(item.path)}
              >
                <div className={`stat-icon ${item.color}`}>
                  <Icon size={21} />
                </div>

                <div className="admin-management-card-content">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>

                <ArrowRight size={18} className="admin-management-arrow" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
