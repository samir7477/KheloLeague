import dotenv from "dotenv";

dotenv.config({ quiet: true });

function readPositiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readBoolean(value, fallback = false) {
  if (value === undefined || value === "") return fallback;

  return ["true", "1", "yes", "on"].includes(String(value).toLowerCase());
}

function readTrustProxy(value) {
  if (value === undefined || value === "") return false;

  const normalized = String(value).trim().toLowerCase();
  if (["false", "0", "off", "no"].includes(normalized)) return false;
  if (["true", "on", "yes"].includes(normalized)) return true;

  const hops = Number(normalized);
  return Number.isInteger(hops) && hops > 0 ? hops : value;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET is required. Copy backend/.env.example to backend/.env and set a long random value.",
  );
}

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long.");
}

const parsedTokenDays = Number(process.env.AUTH_TOKEN_TTL_DAYS);
const smtpPort = readPositiveNumber(process.env.SMTP_PORT, 587);
const DEFAULT_EVENT_TIMEZONE = "Asia/Kolkata";

function readEventTimeZone(value) {
  const candidate = String(value ?? "").trim() || DEFAULT_EVENT_TIMEZONE;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date(0));
  } catch {
    throw new Error(
      "EVENT_TIMEZONE must be a valid IANA timezone name (for example Asia/Kolkata).",
    );
  }

  return candidate;
}

function readIntegerInRange(value, fallback, min, max, name) {
  if (value === undefined || String(value).trim() === "") return fallback;

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }

  return parsed;
}

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT) || 5000,
  trustProxy: readTrustProxy(process.env.TRUST_PROXY),
  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/khelo-league",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  jwtSecret,
  authTokenTtlDays:
    Number.isFinite(parsedTokenDays) && parsedTokenDays > 0 ? parsedTokenDays : 7,
  authCookieName: process.env.AUTH_COOKIE_NAME ?? "kl_token",
  otp: {
    expiryMinutes: readPositiveNumber(process.env.OTP_EXPIRY_MINUTES, 5),
    resendSeconds: readPositiveNumber(process.env.OTP_RESEND_SECONDS, 60),
    maxAttempts: readPositiveNumber(process.env.OTP_MAX_ATTEMPTS, 5),
    debug: readBoolean(process.env.OTP_DEBUG, false),
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: smtpPort,
    secure: readBoolean(process.env.SMTP_SECURE, smtpPort === 465),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
  },
  admin: {
    email: (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD ?? "",
  },
  cloudinary: {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME ?? "").trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY ?? "").trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET ?? "").trim(),
  },
  event: {
    timezone: readEventTimeZone(process.env.EVENT_TIMEZONE),
    cleanupHour: readIntegerInRange(
      process.env.EVENT_CLEANUP_HOUR,
      0,
      0,
      23,
      "EVENT_CLEANUP_HOUR",
    ),
  },
};
