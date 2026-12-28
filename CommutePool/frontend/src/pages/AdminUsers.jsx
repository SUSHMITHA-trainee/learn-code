import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Users,
  RefreshCw,
  Pencil,
  UserCheck,
  UserX,
  Trash2,
  X,
  ShieldCheck,
  Plus,
  Minus,
} from "lucide-react";

import api, { getErrorMessage } from "../api";

function getUsersArray(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.users)) return data.users;
  return [];
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getAccountStatus(user) {
  return String(user.accountStatus || "UNKNOWN").toUpperCase();
}

function getRoleLabel(role) {
  if (role === "DRIVER") return "Rider";
  if (role === "PASSENGER") return "Passenger";
  if (role === "ADMIN") return "Admin";
  return role;
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyUserId, setBusyUserId] = useState(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedUser, setSelectedUser] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const [roleUserId, setRoleUserId] = useState("");

  const loadUsers = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await api.get("/admin/users");
      setUsers(getUsersArray(response.data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !searchValue ||
        String(user.fullName || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(user.email || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(user.phone || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(user.id ?? "").includes(searchValue);

      const roles = Array.isArray(user.roles) ? user.roles : [];

      const matchesRole = roleFilter === "ALL" || roles.includes(roleFilter);

      const matchesStatus =
        statusFilter === "ALL" || getAccountStatus(user) === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const activeCount = users.filter(
    (user) => getAccountStatus(user) === "ACTIVE",
  ).length;

  const inactiveCount = users.filter(
    (user) => getAccountStatus(user) === "INACTIVE",
  ).length;

  const roleManagementUser = users.find(
    (user) => String(user.id) === String(roleUserId),
  );

  function showSuccess(message) {
    setSuccess(message);
    setError("");
  }

  function openEdit(user) {
    setSelectedUser(user);
    setEditName(user.fullName || "");
    setEditPhone(user.phone || "");
    setError("");
    setSuccess("");
  }

  function closeEdit() {
    if (saving) return;
    setSelectedUser(null);
  }

  async function saveUser(event) {
    event.preventDefault();

    if (!selectedUser) return;

    if (editName.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.put(`/admin/users/${selectedUser.id}`, {
        fullName: editName.trim(),
        phone: editPhone.trim(),
      });

      setSelectedUser(null);
      showSuccess("User details updated successfully.");
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(user, role, action) {
    if (!user || busyUserId !== null) return;

    const roleLabel = getRoleLabel(role);

    const confirmed = window.confirm(
      `${action === "add" ? "Add" : "Remove"} the ${roleLabel} role ${
        action === "add" ? "to" : "from"
      } ${user.fullName}?`,
    );

    if (!confirmed) return;

    setBusyUserId(user.id);
    setError("");
    setSuccess("");

    try {
      if (action === "add") {
        await api.post(`/admin/users/${user.id}/roles/${role}`);
      } else {
        await api.delete(`/admin/users/${user.id}/roles/${role}`);
      }

      showSuccess(
        `${roleLabel} role ${action === "add" ? "added" : "removed"} successfully.`,
      );

      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyUserId(null);
    }
  }

  async function toggleAccount(user) {
    if (!user || busyUserId !== null) return;

    const isActive = getAccountStatus(user) === "ACTIVE";
    const action = isActive ? "deactivate" : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.fullName}'s account?`,
    );

    if (!confirmed) return;

    setBusyUserId(user.id);
    setError("");
    setSuccess("");

    try {
      await api.post(`/admin/users/${user.id}/${action}`);

      showSuccess(
        `Account ${isActive ? "deactivated" : "activated"} successfully.`,
      );

      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyUserId(null);
    }
  }

  async function deleteUser(user) {
    if (!user || busyUserId !== null) return;

    const confirmed = window.confirm(
      `Delete ${user.fullName}'s account permanently? This action cannot be undone. The backend will prevent deletion if the user has ride or request history.`,
    );

    if (!confirmed) return;

    setBusyUserId(user.id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/admin/users/${user.id}`);

      showSuccess("User deleted successfully.");

      if (String(roleUserId) === String(user.id)) {
        setRoleUserId("");
      }

      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyUserId(null);
    }
  }

  function handleRoleAction(role, action) {
    if (!roleManagementUser) {
      setError("Please select a user first.");
      return;
    }

    const roles = Array.isArray(roleManagementUser.roles)
      ? roleManagementUser.roles
      : [];

    const hasRole = roles.includes(role);

    if (action === "add" && hasRole) {
      setError(`${getRoleLabel(role)} role is already assigned.`);
      return;
    }

    if (action === "remove" && !hasRole) {
      setError(`${getRoleLabel(role)} role is not assigned.`);
      return;
    }

    changeRole(roleManagementUser, role, action);
  }

  return (
    <div className="admin-users-page">
      <div className="page-header admin-users-header">
        <div>
          <span className="admin-page-kicker">ADMINISTRATION</span>
          <h1>Manage Users</h1>
          <p>View and manage registered CommutePool members.</p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => loadUsers(true)}
          disabled={refreshing || loading}
        >
          <RefreshCw size={16} className={refreshing ? "spin-icon" : ""} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="admin-user-summary">
        <div className="admin-user-summary-card">
          <div className="admin-user-summary-icon blue">
            <Users size={20} />
          </div>
          <div>
            <span>Total users</span>
            <strong>{users.length}</strong>
          </div>
        </div>

        <div className="admin-user-summary-card">
          <div className="admin-user-summary-icon green">
            <UserCheck size={20} />
          </div>
          <div>
            <span>Active users</span>
            <strong>{activeCount}</strong>
          </div>
        </div>

        <div className="admin-user-summary-card">
          <div className="admin-user-summary-icon orange">
            <UserX size={20} />
          </div>
          <div>
            <span>Inactive users</span>
            <strong>{inactiveCount}</strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="admin-users-alert error-alert">
          {error}
          <button type="button" onClick={() => setError("")} aria-label="Close">
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="admin-users-alert success-alert">
          {success}
          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="content-card admin-users-card">
        <div className="admin-users-toolbar">
          <div className="admin-users-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by name, email, phone or ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter by role"
          >
            <option value="ALL">All roles</option>
            <option value="DRIVER">Rider</option>
            <option value="PASSENGER">Passenger</option>
            <option value="ADMIN">Admin</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by account status"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <div className="admin-users-table-heading">
          <div>
            <h2>Registered Members</h2>
            <p>
              Showing {filteredUsers.length} of {users.length} users
            </p>
          </div>
        </div>

        {loading ? (
          <div className="admin-users-loading">
            <RefreshCw size={22} className="spin-icon" />
            <span>Loading users...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-users-empty">
            <Users size={32} />
            <h3>No users found</h3>
            <p>Try changing your search or filter options.</p>
          </div>
        ) : (
          <div className="admin-users-table-wrap">
            <table className="admin-users-table">
              <thead>
                <tr>
                  <th>USER</th>
                  <th>CONTACT</th>
                  <th>ROLES</th>
                  <th>JOINED</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => {
                  const roles = Array.isArray(user.roles) ? user.roles : [];

                  const isActive = getAccountStatus(user) === "ACTIVE";

                  const isAdmin = roles.includes("ADMIN");
                  const isBusy = busyUserId === user.id;

                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-user-identity">
                          <div className="admin-user-avatar">
                            {(user.fullName || "U").charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <strong>{user.fullName || "Unnamed user"}</strong>
                            <span>ID: {user.id}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="admin-user-contact">
                          <span>{user.email || "—"}</span>
                          <span>{user.phone || "No phone number"}</span>
                        </div>
                      </td>

                      <td>
                        <div className="admin-user-roles">
                          {roles.length > 0 ? (
                            roles.map((role) => (
                              <span
                                key={role}
                                className={`admin-role-badge role-${String(
                                  role,
                                ).toLowerCase()}`}
                              >
                                {getRoleLabel(role)}
                              </span>
                            ))
                          ) : (
                            <span className="admin-no-role">No role</span>
                          )}
                        </div>
                      </td>

                      <td>{formatDate(user.createdAt)}</td>

                      <td>
                        <span
                          className={`admin-account-status ${
                            isActive ? "active" : "inactive"
                          }`}
                        >
                          <span />
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div className="admin-user-actions">
                          <button
                            type="button"
                            title="Edit user"
                            aria-label={`Edit ${user.fullName}`}
                            onClick={() => openEdit(user)}
                            disabled={busyUserId !== null}
                          >
                            <Pencil size={16} />
                          </button>

                          {!isAdmin && (
                            <>
                              <button
                                type="button"
                                title={
                                  isActive
                                    ? "Deactivate account"
                                    : "Activate account"
                                }
                                aria-label={
                                  isActive
                                    ? "Deactivate account"
                                    : "Activate account"
                                }
                                onClick={() => toggleAccount(user)}
                                disabled={busyUserId !== null}
                              >
                                {isBusy ? (
                                  <RefreshCw size={16} className="spin-icon" />
                                ) : isActive ? (
                                  <UserX size={16} />
                                ) : (
                                  <UserCheck size={16} />
                                )}
                              </button>

                              <button
                                type="button"
                                title="Delete user"
                                aria-label={`Delete ${user.fullName}`}
                                className="delete-action"
                                onClick={() => deleteUser(user)}
                                disabled={busyUserId !== null}
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card admin-role-management">
        <div className="admin-role-heading">
          <div className="admin-role-heading-icon">
            <ShieldCheck size={20} />
          </div>

          <div>
            <h2>Role Management</h2>
            <p>Add or remove Rider and Passenger roles for a member.</p>
          </div>
        </div>

        <div className="admin-role-controls">
          <select
            value={roleUserId}
            onChange={(event) => setRoleUserId(event.target.value)}
            aria-label="Select user for role management"
          >
            <option value="">Select a user</option>

            {users
              .filter(
                (user) =>
                  !(Array.isArray(user.roles) && user.roles.includes("ADMIN")),
              )
              .map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName || "Unnamed user"} — {user.email || "No email"}
                </option>
              ))}
          </select>

          <button
            type="button"
            className="secondary-button"
            onClick={() => handleRoleAction("DRIVER", "add")}
            disabled={!roleManagementUser || busyUserId !== null}
          >
            <Plus size={16} />
            Add Rider
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => handleRoleAction("PASSENGER", "add")}
            disabled={!roleManagementUser || busyUserId !== null}
          >
            <Plus size={16} />
            Add Passenger
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => handleRoleAction("DRIVER", "remove")}
            disabled={!roleManagementUser || busyUserId !== null}
          >
            <Minus size={16} />
            Remove Rider
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => handleRoleAction("PASSENGER", "remove")}
            disabled={!roleManagementUser || busyUserId !== null}
          >
            <Minus size={16} />
            Remove Passenger
          </button>
        </div>
      </section>

      {selectedUser && (
        <div className="admin-modal-backdrop" onMouseDown={closeEdit}>
          <section
            className="admin-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-edit-modal-header">
              <div>
                <span className="admin-page-kicker">USER DETAILS</span>
                <h2 id="edit-user-title">Edit Member</h2>
                <p>Update the member's basic information.</p>
              </div>

              <button
                type="button"
                onClick={closeEdit}
                disabled={saving}
                aria-label="Close edit dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveUser}>
              <label htmlFor="edit-user-name">Full name</label>
              <input
                id="edit-user-name"
                type="text"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                minLength={2}
                maxLength={100}
                required
              />

              <label htmlFor="edit-user-email">Email address</label>
              <input
                id="edit-user-email"
                type="email"
                value={selectedUser.email || ""}
                disabled
              />

              <label htmlFor="edit-user-phone">Phone number</label>
              <input
                id="edit-user-phone"
                type="text"
                value={editPhone}
                onChange={(event) => setEditPhone(event.target.value)}
                maxLength={25}
              />

              <div className="admin-edit-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeEdit}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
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
