const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9]{10,15}$/;

export function normalizeFullName(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizeEmail(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function normalizePhone(value) {
  return String(value ?? "").replace(/[\s\-()]/g, "");
}

function validateFullName(value) {
  if (!value) return "Full name is required.";
  if (value.length < 2) return "Full name must be at least 2 characters.";
  if (value.length > 80) return "Full name must be 80 characters or fewer.";
  return null;
}

function validateEmail(value) {
  if (!value) return "Email is required.";
  if (value.length > 254) return "Email is too long.";
  if (!EMAIL_PATTERN.test(value)) return "Enter a valid email address.";
  return null;
}

function validatePhone(value) {
  if (!value) return "Phone number is required.";
  if (!PHONE_PATTERN.test(value)) {
    return "Enter a valid phone number with 10 to 15 digits.";
  }
  return null;
}

function validatePassword(value) {
  if (!value) return "Password is required.";
  if (value.length < 8) return "Password must be at least 8 characters.";
  if (value.length > 72) return "Password must be 72 characters or fewer.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export function validateRegistrationInput(body = {}) {
  const values = {
    fullName: normalizeFullName(body.fullName),
    email: normalizeEmail(body.email),
    phone: normalizePhone(body.phone),
    password: typeof body.password === "string" ? body.password : "",
    confirmPassword: typeof body.confirmPassword === "string" ? body.confirmPassword : "",
  };

  const errors = {};

  const fullNameError = validateFullName(values.fullName);
  if (fullNameError) errors.fullName = fullNameError;

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const phoneError = validatePhone(values.phone);
  if (phoneError) errors.phone = phoneError;

  const passwordError = validatePassword(values.password);
  if (passwordError) errors.password = passwordError;

  if (!values.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return { values, errors };
}

export function validateLoginInput(body = {}) {
  const values = {
    email: normalizeEmail(body.email),
    password: typeof body.password === "string" ? body.password : "",
  };

  const errors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) errors.password = "Password is required.";

  return { values, errors };
}

export function validateProfileInput(body = {}) {
  const values = {
    fullName: normalizeFullName(body.fullName),
    phone: normalizePhone(body.phone),
  };

  const errors = {};

  const fullNameError = validateFullName(values.fullName);
  if (fullNameError) errors.fullName = fullNameError;

  const phoneError = validatePhone(values.phone);
  if (phoneError) errors.phone = phoneError;

  return { values, errors };
}
