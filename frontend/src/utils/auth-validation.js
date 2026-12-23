const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

function normalizePhone(value) {
  return String(value ?? "")
    .trim()
    .replace(/[\s().-]/g, "");
}

function validateEmailIfPresent(value, errors) {
  const email = String(value ?? "").trim();

  if (!email) return;

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }
}

function validatePhoneIfPresent(value, errors) {
  const rawPhone = String(value ?? "").trim();

  if (!rawPhone) return;

  if (!PHONE_PATTERN.test(normalizePhone(rawPhone))) {
    errors.phone =
      "Enter a valid mobile number with country code (for example, +15551234567).";
  }
}

function validateFullName(value, errors) {
  const fullName = String(value ?? "").trim().replace(/\s+/g, " ");

  if (!fullName) {
    errors.fullName = "Full name is required.";
  } else if (fullName.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (fullName.length > 80) {
    errors.fullName = "Full name must be 80 characters or fewer.";
  }
}

export function validateSignupForm(values) {
  const errors = {};

  validateFullName(values.fullName, errors);

  const email = String(values.email ?? "").trim();

  if (!email) {
    errors.email = "Email address is required.";
  } else {
    validateEmailIfPresent(email, errors);
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  } else if (values.password.length > 72) {
    errors.password = "Password must be 72 characters or fewer.";
  } else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = "Password must include at least one letter and one number.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function validateLoginForm(values) {
  const errors = {};
  const identifier = String(values.identifier ?? "").trim();

  if (!identifier) {
    errors.identifier = "Enter your email address or mobile number.";
  } else {
    const email = identifier.toLowerCase();
    const phone = normalizePhone(identifier);

    if (!EMAIL_PATTERN.test(email) && !PHONE_PATTERN.test(phone)) {
      errors.identifier =
        "Enter a valid email address or mobile number with country code.";
    }
  }

  if (!values.password) {
    errors.password = "Password is required.";
  }

  return errors;
}

export function validateOtpCode(value) {
  const code = String(value ?? "").trim();

  if (!code) return "Enter the verification code.";
  if (!/^\d{6}$/.test(code)) return "Enter the 6-digit verification code.";

  return null;
}

export function validateProfileForm(values) {
  const errors = {};

  validateFullName(values.fullName, errors);
  validatePhoneIfPresent(values.phone, errors);

  return errors;
}
