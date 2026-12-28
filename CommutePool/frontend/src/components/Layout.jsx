import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Search,
  Plus,
  CarFront,
  ClipboardList,
  UserRound,
  LogOut,
  Bell,
  Menu,
  X,
  Compass,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("cp_user") || "{}");
  } catch {
    return {};
  }
}

function getHomePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  if (role === "PASSENGER") return "/passenger";
  return "/login";
}

const roleNames = {
  ADMIN: "Administrator",
  DRIVER: "Rider",
  PASSENGER: "Passenger",
};

export default function Layout() {
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const user = getUser();
  const roles = Array.isArray(user.roles) ? user.roles : [];
  const activeRole = user.activeRole || roles[0] || "PASSENGER";

  const isAdmin = activeRole === "ADMIN";
  const isDriver = activeRole === "DRIVER";
  const isPassenger = activeRole === "PASSENGER";

  const adminLinks = [
    { to: "/admin", label: "Overview", icon: LayoutDashboard },
    { to: "/admin/users", label: "Manage users", icon: UserRound },
    { to: "/admin/rides", label: "Manage rides", icon: CarFront },
    { to: "/admin/requests", label: "Ride requests", icon: ClipboardList },
    { to: "/profile", label: "My profile", icon: UserRound },
  ];

  const driverLinks = [
    { to: "/driver", label: "Overview", icon: LayoutDashboard },
    { to: "/post", label: "Offer a ride", icon: Plus },
    { to: "/my-rides", label: "My rides", icon: CarFront },
    {
      to: "/driver/requests",
      label: "Incoming requests",
      icon: ClipboardList,
    },
    { to: "/profile", label: "My profile", icon: UserRound },
  ];

  const passengerLinks = [
    { to: "/passenger", label: "Overview", icon: LayoutDashboard },
    { to: "/search", label: "Find a ride", icon: Search },
    { to: "/requests", label: "My requests", icon: ClipboardList },
    { to: "/profile", label: "My profile", icon: UserRound },
  ];

  const links = isAdmin ? adminLinks : isDriver ? driverLinks : passengerLinks;

  function switchRole(nextRole) {
    if (!roles.includes(nextRole)) return;

    const updatedUser = {
      ...user,
      activeRole: nextRole,
    };

    localStorage.setItem("cp_user", JSON.stringify(updatedUser));

    setRoleMenuOpen(false);
    setMobileOpen(false);

    navigate(getHomePath(nextRole), { replace: true });
    window.location.reload();
  }

  function logout() {
    localStorage.removeItem("cp_token");
    localStorage.removeItem("cp_user");
    navigate("/login", { replace: true });
  }

  function closeMenu() {
    setMobileOpen(false);
    setRoleMenuOpen(false);
  }

  const initial = (user.fullName || "M").trim().charAt(0).toUpperCase();
  const roleLabel = roleNames[activeRole] || "Member";

  const notificationPath = isAdmin
    ? "/admin/requests"
    : isDriver
      ? "/driver/requests"
      : "/requests";

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={closeMenu}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Compass size={23} strokeWidth={2.4} />
          </div>

          <div className="brand-name">
            Commute<span>Pool</span>
          </div>

          <button
            className="mobile-close"
            onClick={closeMenu}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {roles.length > 1 && (
          <div className="role-switcher">
            <div className="role-switcher-label">CURRENT MODE</div>

            <button
              type="button"
              className="role-switcher-button"
              onClick={() => setRoleMenuOpen((open) => !open)}
              aria-expanded={roleMenuOpen}
            >
              <span>{roleLabel}</span>
              <ChevronDown size={17} />
            </button>

            {roleMenuOpen && (
              <div className="role-switcher-menu">
                {roles.map((role) => (
                  <button
                    type="button"
                    key={role}
                    className={activeRole === role ? "selected" : ""}
                    onClick={() => switchRole(role)}
                  >
                    <span>{roleNames[role] || role}</span>
                    {activeRole === role && <ShieldCheck size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="nav-caption">MAIN MENU</div>

        <nav className="sidebar-nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/admin" || to === "/driver" || to === "/passenger"}
              onClick={closeMenu}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={19} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-promo">
          <div className="promo-icon">
            {isAdmin ? <ShieldCheck size={22} /> : <CarFront size={22} />}
          </div>

          <h3>
            {isAdmin
              ? "Control your platform."
              : isPassenger
                ? "Find your next journey."
                : "Make every journey count."}
          </h3>

          <p>
            {isAdmin
              ? "Manage users, rides and platform activity."
              : isPassenger
                ? "Discover rides and travel together."
                : "Share your ride with fellow commuters."}
          </p>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => {
                navigate(isPassenger ? "/search" : "/post");
                closeMenu();
              }}
            >
              {isPassenger ? "Find a ride" : "Offer a ride"}
              <span>→</span>
            </button>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="avatar">{initial}</div>

          <div className="member-info">
            <strong>{user.fullName || "Member"}</strong>
            <span>{roleLabel}</span>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={logout}
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <div className="topbar-heading">
                Welcome back, {user.fullName?.split(" ")[0] || "there"}
              </div>

              <div className="topbar-subtitle">
                {isAdmin
                  ? "Manage your CommutePool platform."
                  : isPassenger
                    ? "Let's make your next journey better."
                    : "Manage your rides and passengers."}
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="notification-button"
              title="Notifications"
              onClick={() => navigate(notificationPath)}
            >
              <Bell size={19} />
            </button>

            <button
              type="button"
              className="topbar-profile"
              onClick={() => navigate("/profile")}
            >
              <div className="avatar small-avatar">{initial}</div>
              <span>{user.fullName || "Member"}</span>
            </button>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
