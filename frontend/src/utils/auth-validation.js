const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9]{10,15}$/;

function normalizePhone(value) {
  return String(value ?? "").replace(/[\s\-()]/g, "");
}

function validateEmail(value, errors) {
  const email = String(value ?? "").trim();

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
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

function validatePhone(value, errors) {
  const phone = normalizePhone(value);

  if (!phone) {
    errors.phone = "Phone number is required.";
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.phone = "Enter a valid phone number with 10 to 15 digits.";
  }
}

export function validateLoginForm(values) {
  const errors = {};

  validateEmail(values.email, errors);

  if (!values.password) {
    errors.password = "Password is required.";
  }

  return errors;
}

export function validateSignupForm(values) {
  const errors = {};

  validateFullName(values.fullName, errors);
  validateEmail(values.email, errors);
  validatePhone(values.phone, errors);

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

export function validateProfileForm(values) {
  const errors = {};

  validateFullName(values.fullName, errors);
  validatePhone(values.phone, errors);

  return errors;
}
