import { useEffect, useState } from "react";
import {
  UserRound,
  Mail,
  Phone,
  Save,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import api, { getErrorMessage } from "../api";

export default function Profile() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadProfile() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/profile");
      const data = response.data;

      setForm({
        fullName: data.fullName || "",
        email: data.email || "",
        phone: data.phone || "",
      });

      localStorage.setItem(
        "cp_user",
        JSON.stringify({
          ...JSON.parse(localStorage.getItem("cp_user") || "{}"),
          fullName: data.fullName || "",
          email: data.email || "",
          phone: data.phone || "",
        }),
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (form.fullName.trim().length < 2) {
      setError("Please enter a valid full name.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (form.phone && !/^[0-9+\-\s]{10,15}$/.test(form.phone.trim())) {
      setError("Please enter a valid phone number.");
      return;
    }

    try {
      setSaving(true);

      const response = await api.put("/profile", {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });

      const updated = response.data || form;

      setForm({
        fullName: updated.fullName || form.fullName,
        email: updated.email || form.email,
        phone: updated.phone || form.phone,
      });

      localStorage.setItem(
        "cp_user",
        JSON.stringify({
          ...JSON.parse(localStorage.getItem("cp_user") || "{}"),
          fullName: updated.fullName || form.fullName,
          email: updated.email || form.email,
          phone: updated.phone || form.phone,
        }),
      );

      setMessage("Your profile has been updated successfully.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="empty-state">Loading your profile...</div>;
  }

  return (
    <div className="profile-page">
      <div className="page-header">
        <div>
          <h1>My profile</h1>
          <p>Manage your personal information.</p>
        </div>
      </div>

      <section className="profile-overview">
        <div className="profile-avatar">
          {(form.fullName || "M").charAt(0).toUpperCase()}
        </div>

        <div className="profile-overview-info">
          <h2>{form.fullName || "CommutePool Member"}</h2>
          <p>{form.email}</p>
          <span>
            <ShieldCheck size={14} />
            CommutePool member
          </span>
        </div>
      </section>

      <form className="form-card profile-form" onSubmit={handleSubmit}>
        <div className="form-section-heading">
          <h2>Personal information</h2>
          <p>Update your account details below.</p>
        </div>

        <div className="form-grid">
          <div>
            <label className="field-label" htmlFor="profile-name">
              Full name
            </label>

            <div className="profile-input-wrap">
              <UserRound size={17} />

              <input
                id="profile-name"
                name="fullName"
                value={form.fullName}
                onChange={updateField}
                maxLength={100}
                required
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="profile-email">
              Email address
            </label>

            <div className="profile-input-wrap">
              <Mail size={17} />

              <input
                id="profile-email"
                type="email"
                name="email"
                value={form.email}
                onChange={updateField}
                required
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="profile-phone">
              Phone number
            </label>

            <div className="profile-input-wrap">
              <Phone size={17} />

              <input
                id="profile-phone"
                type="tel"
                name="phone"
                value={form.phone}
                onChange={updateField}
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}

        {message && (
          <p className="success-text" role="status">
            {message}
          </p>
        )}

        <div className="profile-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={loadProfile}
            disabled={saving}
          >
            <RefreshCw size={16} />
            Reload
          </button>

          <button type="submit" className="primary-button" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
