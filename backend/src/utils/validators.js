import { isValidEmail, normalizeEmail, normalizePhone } from "./otp-security.js";

export function normalizeFullName(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function validateFullName(value) {
  if (!value) return "Full name is required.";
  if (value.length < 2) return "Full name must be at least 2 characters.";
  if (value.length > 80) return "Full name must be 80 characters or fewer.";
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
  const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
  const email = normalizeEmail(rawEmail);

  const values = {
    fullName: normalizeFullName(body.fullName),
    email,
    password: typeof body.password === "string" ? body.password : "",
    confirmPassword: typeof body.confirmPassword === "string" ? body.confirmPassword : "",
  };

  const errors = {};

  const fullNameError = validateFullName(values.fullName);
  if (fullNameError) errors.fullName = fullNameError;

  if (!rawEmail) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }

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
  const rawIdentifier =
    typeof body.identifier === "string"
      ? body.identifier.trim()
      : typeof body.email === "string"
        ? body.email.trim()
        : "";
  const email = normalizeEmail(rawIdentifier);
  const phone = normalizePhone(rawIdentifier);
  const isEmail = isValidEmail(email);

  const values = {
    identifier: rawIdentifier,
    email,
    phone,
    isEmail,
    password: typeof body.password === "string" ? body.password : "",
  };

  const errors = {};

  if (!rawIdentifier) {
    errors.identifier = "Enter your email address or mobile number.";
  } else if (!isEmail && !phone) {
    errors.identifier =
      "Enter a valid email address or mobile number with country code.";
  }

  if (!values.password) errors.password = "Password is required.";

  return { values, errors };
}

export function validateProfileInput(body = {}) {
  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const values = {
    fullName: normalizeFullName(body.fullName),
    phone: rawPhone ? normalizePhone(rawPhone) : "",
  };

  const errors = {};

  const fullNameError = validateFullName(values.fullName);
  if (fullNameError) errors.fullName = fullNameError;

  if (rawPhone && !values.phone) {
    errors.phone =
      "Enter a valid mobile number with country code (for example, +15551234567).";
  }

  return { values, errors };
}
