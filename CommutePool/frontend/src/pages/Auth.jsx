import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  ArrowRight,
  MapPin,
  Users,
  ShieldCheck,
  Eye,
  EyeOff,
  Compass,
} from "lucide-react";

import api, { getErrorMessage } from "../api";
import { validators } from "../utils/validation";

function AuthFrame({ children }) {
  return (
    <div className="auth-v2-page">
      <section className="auth-v2-visual">
        <div className="auth-v2-brand">
          <div className="auth-v2-brand-mark">
            <Compass size={23} />
          </div>
          CommutePool
        </div>

        <div className="auth-v2-intro">
          <span className="auth-v2-kicker">YOUR COMMUNITY. YOUR COMMUTE.</span>

          <h1>
            Better journeys.
            <br />
            <span>Happen together.</span>
          </h1>

          <p>
            Find rides, connect with fellow commuters and make everyday travel
            more affordable.
          </p>

          <div className="auth-v2-benefits">
            <div className="auth-v2-benefit">
              <div className="auth-v2-benefit-icon">
                <MapPin size={19} />
              </div>
              Discover rides along your route
            </div>

            <div className="auth-v2-benefit">
              <div className="auth-v2-benefit-icon">
                <Users size={19} />
              </div>
              Travel together and share costs
            </div>

            <div className="auth-v2-benefit">
              <div className="auth-v2-benefit-icon">
                <ShieldCheck size={19} />
              </div>
              Manage your journeys confidently
            </div>
          </div>
        </div>

        <div className="auth-v2-footer">
          © {new Date().getFullYear()} CommutePool. Shared journeys, simpler
          commutes.
        </div>
      </section>

      <section className="auth-v2-panel">
        <div className="auth-v2-card">{children}</div>
      </section>
    </div>
  );
}

function getDefaultRole(roles) {
  if (roles.includes("ADMIN")) return "ADMIN";
  if (roles.includes("PASSENGER")) return "PASSENGER";
  if (roles.includes("DRIVER")) return "DRIVER";
  return null;
}

function getRoleDashboard(role) {
  switch (role) {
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

function FieldError({ message }) {
  if (!message) return null;

  return (
    <div className="auth-v2-error" role="alert">
      {message}
    </div>
  );
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const registered = location.state?.registered;

  function validateLogin() {
    const newErrors = {};

    newErrors.email = validators.email(email);

    if (!password) {
      newErrors.password = "Password is required.";
    }

    setErrors(newErrors);

    return !Object.values(newErrors).some(Boolean);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading || !validateLogin()) return;

    try {
      setLoading(true);

      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      const data = response.data;

      if (!data?.token) {
        throw new Error("The server did not return an authentication token.");
      }

      const roles = Array.isArray(data.roles)
        ? data.roles.map((role) => String(role).toUpperCase())
        : [];

      const activeRole = getDefaultRole(roles);

      if (!activeRole) {
        throw new Error(
          "No valid role is assigned to this account. Please contact the administrator.",
        );
      }

      const user = {
        userId: data.userId,
        fullName: data.fullName,
        email: data.email,
        roles,
        activeRole,
      };

      localStorage.setItem("cp_token", data.token);
      localStorage.setItem("cp_user", JSON.stringify(user));
      localStorage.removeItem("cp_pending_email");

      navigate(getRoleDashboard(activeRole), {
        replace: true,
      });
    } catch (err) {
      setErrors({
        form: getErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame>
      <span className="auth-v2-kicker">WELCOME BACK</span>

      <h2>Sign in</h2>

      <p>Enter your account details to continue your journey.</p>

      {registered && (
        <div className="auth-v2-success">
          Registration successful. Please sign in.
        </div>
      )}

      <FieldError message={errors.form} />

      <form className="auth-v2-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-v2-field">
          <label htmlFor="login-email">Email address</label>

          <input
            id="login-email"
            className="auth-v2-input"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            aria-invalid={Boolean(errors.email)}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((previous) => ({
                ...previous,
                email: "",
                form: "",
              }));
            }}
          />

          <FieldError message={errors.email} />
        </div>

        <div className="auth-v2-field">
          <label htmlFor="login-password">Password</label>

          <div className="auth-v2-password">
            <input
              id="login-password"
              className="auth-v2-input"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              aria-invalid={Boolean(errors.password)}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((previous) => ({
                  ...previous,
                  password: "",
                  form: "",
                }));
              }}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <FieldError message={errors.password} />
        </div>

        <button type="submit" className="auth-v2-submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
          {!loading && <ArrowRight size={17} />}
        </button>
      </form>

      <div className="auth-v2-switch">
        Don't have an account?
        <Link to="/register">Create account</Link>
      </div>
    </AuthFrame>
  );
}

export function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    role: "PASSENGER",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
      form: "",
    }));
  }

  function validateRegistration() {
    const newErrors = {
      fullName: validators.fullName(form.fullName),
      email: validators.email(form.email),
      phone: validators.phone(form.phone),
      password: validators.password(form.password),
      confirmPassword: validators.confirmPassword(
        form.password,
        form.confirmPassword,
      ),
      role: validators.role(form.role),
    };

    setErrors(newErrors);

    return !Object.values(newErrors).some(Boolean);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading || !validateRegistration()) return;

    try {
      setLoading(true);

      await api.post("/auth/register", {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        role: form.role,
      });

      localStorage.setItem("cp_pending_email", form.email.trim());

      navigate("/login", {
        replace: true,
        state: { registered: true },
      });
    } catch (err) {
      setErrors({
        form: getErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame>
      <span className="auth-v2-kicker">GET STARTED</span>

      <h2>Create account</h2>

      <p>Join CommutePool and make your journeys better.</p>

      <FieldError message={errors.form} />

      <form className="auth-v2-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-v2-field">
          <label htmlFor="register-name">Full name</label>

          <input
            id="register-name"
            className="auth-v2-input"
            name="fullName"
            placeholder="Enter your full name"
            value={form.fullName}
            onChange={updateField}
            maxLength={100}
            aria-invalid={Boolean(errors.fullName)}
          />

          <FieldError message={errors.fullName} />
        </div>

        <div className="auth-v2-field">
          <label htmlFor="register-email">Email address</label>

          <input
            id="register-email"
            className="auth-v2-input"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={updateField}
            aria-invalid={Boolean(errors.email)}
          />

          <FieldError message={errors.email} />
        </div>

        <div className="auth-v2-field">
          <label htmlFor="register-phone">Phone number</label>

          <input
            id="register-phone"
            className="auth-v2-input"
            type="tel"
            name="phone"
            placeholder="10-digit Indian mobile number"
            value={form.phone}
            onChange={updateField}
            maxLength={10}
            aria-invalid={Boolean(errors.phone)}
          />

          <FieldError message={errors.phone} />
        </div>

        <div className="auth-v2-field">
          <label htmlFor="register-role">Register as</label>

          <select
            id="register-role"
            className="auth-v2-input"
            name="role"
            value={form.role}
            onChange={updateField}
            aria-invalid={Boolean(errors.role)}
          >
            <option value="PASSENGER">Passenger - Find and book rides</option>

            <option value="DRIVER">Rider - Offer rides to passengers</option>
          </select>

          <FieldError message={errors.role} />
        </div>

        <div className="auth-v2-field">
          <label htmlFor="register-password">Password</label>

          <div className="auth-v2-password">
            <input
              id="register-password"
              className="auth-v2-input"
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Create a strong password"
              value={form.password}
              onChange={updateField}
              maxLength={72}
              aria-invalid={Boolean(errors.password)}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <FieldError message={errors.password} />

          <small>
            Use at least 8 characters with uppercase, lowercase, a number and a
            special character.
          </small>
        </div>

        <div className="auth-v2-field">
          <label htmlFor="register-confirm">Confirm password</label>

          <input
            id="register-confirm"
            className="auth-v2-input"
            type={showPassword ? "text" : "password"}
            name="confirmPassword"
            placeholder="Enter password again"
            value={form.confirmPassword}
            onChange={updateField}
            maxLength={72}
            aria-invalid={Boolean(errors.confirmPassword)}
          />

          <FieldError message={errors.confirmPassword} />
        </div>

        <button type="submit" className="auth-v2-submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
          {!loading && <ArrowRight size={17} />}
        </button>
      </form>

      <div className="auth-v2-switch">
        Already have an account?
        <Link to="/login">Sign in</Link>
      </div>
    </AuthFrame>
  );
}
