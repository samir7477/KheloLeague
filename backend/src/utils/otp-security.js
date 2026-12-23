import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
const EMAIL_CHANNEL = "email";

export function getOtpSettings() {
  return {
    expiryMinutes: env.otp.expiryMinutes,
    resendSeconds: env.otp.resendSeconds,
    maxAttempts: env.otp.maxAttempts,
  };
}

export function generateOtp() {
  return randomInt(100000, 1000000).toString();
}

export function hashOtp(userId, otp) {
  const secret = env.jwtSecret;
  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET must be at least 32 characters before generating OTP challenges.",
    );
  }

  return createHmac("sha256", secret)
    .update(`${userId}:${EMAIL_CHANNEL}:${otp}`)
    .digest("hex");
}

export function compareOtpHash(storedHash, userId, otp) {
  if (
    typeof otp !== "string" ||
    !/^\d{6}$/.test(otp) ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const actual = Buffer.from(hashOtp(userId, otp), "hex");
  let expected;

  try {
    expected = Buffer.from(storedHash, "hex");
  } catch {
    return false;
  }

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function normalizePhone(value) {
  if (typeof value !== "string") return "";

  const normalized = value.trim().replace(/[\s().-]/g, "");
  return PHONE_PATTERN.test(normalized) ? normalized : "";
}

export function isValidEmail(value) {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    EMAIL_PATTERN.test(value)
  );
}

export function evaluateOtpChallenge(
  challenge,
  userId,
  otp,
  now,
  maxAttempts,
) {
  if (
    !challenge ||
    String(challenge.userId) !== String(userId) ||
    challenge.channel !== EMAIL_CHANNEL
  ) {
    return { status: "unavailable" };
  }

  if (challenge.verifiedAt) return { status: "used" };
  if (new Date(challenge.expiresAt).getTime() <= now.getTime()) {
    return { status: "expired" };
  }
  if (challenge.attempts >= maxAttempts) return { status: "exhausted" };

  return compareOtpHash(challenge.otpHash, userId, otp)
    ? { status: "valid" }
    : { status: "invalid" };
}

export function canActivateAccount(emailVerified) {
  return emailVerified === true;
}

export function maskEmail(email) {
  if (typeof email !== "string" || !email) return "";

  const [name, domain] = email.split("@");
  if (!domain) return "";

  return `${name.slice(0, 1)}${"*".repeat(Math.max(1, Math.min(name.length - 1, 8)))}@${domain}`;
}
