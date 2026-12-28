export const validators = {
  fullName(value) {
    const name = value?.trim() || "";

    if (!name) return "Full name is required.";

    if (name.length < 2) {
      return "Name must contain at least 2 characters.";
    }

    if (name.length > 100) {
      return "Name cannot exceed 100 characters.";
    }

    if (!/^[\p{L}\p{M}]+(?:[ .'-][\p{L}\p{M}]+)*$/u.test(name)) {
      return "Please enter a valid name.";
    }

    return "";
  },

  email(value) {
    const email = value?.trim() || "";

    if (!email) return "Email address is required.";

    if (email.length > 150) {
      return "Email cannot exceed 150 characters.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return "Please enter a valid email address.";
    }

    return "";
  },

  phone(value) {
    const phone = value?.trim() || "";

    if (!phone) return "Phone number is required.";

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return "Enter a valid 10-digit Indian mobile number.";
    }

    return "";
  },

  password(value) {
    if (!value) return "Password is required.";

    if (value.length < 8) {
      return "Password must contain at least 8 characters.";
    }

    if (value.length > 72) {
      return "Password cannot exceed 72 characters.";
    }

    if (!/[A-Z]/.test(value)) {
      return "Password must contain an uppercase letter.";
    }

    if (!/[a-z]/.test(value)) {
      return "Password must contain a lowercase letter.";
    }

    if (!/[0-9]/.test(value)) {
      return "Password must contain a number.";
    }

    if (!/[^A-Za-z0-9]/.test(value)) {
      return "Password must contain a special character.";
    }

    return "";
  },

  confirmPassword(password, confirmPassword) {
    if (!confirmPassword) {
      return "Please confirm your password.";
    }

    if (password !== confirmPassword) {
      return "Passwords do not match.";
    }

    return "";
  },

  role(value) {
    if (!["DRIVER", "PASSENGER"].includes(value)) {
      return "Please select a valid role.";
    }

    return "";
  },
};
