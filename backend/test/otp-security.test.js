import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "otp-test-secret-that-is-never-used-outside-tests-1234567890",
  OTP_DEBUG: "false",
  OTP_EXPIRY_MINUTES: "5",
  OTP_RESEND_SECONDS: "60",
  OTP_MAX_ATTEMPTS: "5",
});

const {
  canActivateAccount,
  compareOtpHash,
  evaluateOtpChallenge,
  generateOtp,
  getOtpSettings,
  hashOtp,
  isValidEmail,
  maskEmail,
  normalizeEmail,
  normalizePhone,
} = await import("../src/utils/otp-security.js");

const userId = "507f1f77bcf86cd799439011";
const now = new Date("2025-01-01T00:00:00.000Z");

test("OTP settings reflect environment defaults", () => {
  assert.deepEqual(getOtpSettings(), {
    expiryMinutes: 5,
    resendSeconds: 60,
    maxAttempts: 5,
  });
});

test("OTP generation returns a six-digit decimal code", () => {
  assert.match(generateOtp(), /^\d{6}$/);
});

test("OTP hashes are compared safely and reject malformed values", () => {
  const hash = hashOtp(userId, "123456");

  assert.equal(compareOtpHash(hash, userId, "123456"), true);
  assert.equal(compareOtpHash(hash, userId, "123455"), false);
  assert.equal(compareOtpHash(hash, "507f1f77bcf86cd799439012", "123456"), false);
  assert.equal(compareOtpHash(hash, userId, "invalid"), false);
  assert.equal(compareOtpHash("not-hex", userId, "123456"), false);
});

test("OTP hashes are keyed per user", () => {
  const first = hashOtp(userId, "123456");
  const second = hashOtp("507f1f77bcf86cd799439012", "123456");

  assert.notEqual(first, second);
});

test("OTP challenge evaluation enforces email channel, expiry, attempts, and one-time use", () => {
  const otpHash = hashOtp(userId, "123456");
  const challenge = {
    userId,
    channel: "email",
    otpHash,
    attempts: 0,
    expiresAt: new Date(now.getTime() + 60_000),
    verifiedAt: null,
  };

  assert.deepEqual(
    evaluateOtpChallenge(challenge, userId, "123456", now, 5),
    { status: "valid" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(
      { ...challenge, channel: "phone" },
      userId,
      "123456",
      now,
      5,
    ),
    { status: "unavailable" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(
      { ...challenge, expiresAt: now },
      userId,
      "123456",
      now,
      5,
    ),
    { status: "expired" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(
      { ...challenge, attempts: 5 },
      userId,
      "123456",
      now,
      5,
    ),
    { status: "exhausted" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(
      { ...challenge, verifiedAt: now, otpHash: null },
      userId,
      "123456",
      now,
      5,
    ),
    { status: "used" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(null, userId, "123456", now, 5),
    { status: "unavailable" },
  );
  assert.deepEqual(
    evaluateOtpChallenge(challenge, "507f1f77bcf86cd799439012", "123456", now, 5),
    { status: "unavailable" },
  );
});

test("email and phone normalization validates contact details", () => {
  assert.equal(normalizeEmail("  Person@Example.com "), "person@example.com");
  assert.equal(isValidEmail("person@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(normalizePhone("+1 (555) 123-4567"), "+15551234567");
  assert.equal(normalizePhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhone("5551234567"), "");
});

test("masked email hides most identifying characters", () => {
  assert.equal(maskEmail("person@example.com"), "p*****@example.com");
});

test("account activation requires a verified email address", () => {
  assert.equal(canActivateAccount(true), true);
  assert.equal(canActivateAccount(false), false);
  assert.equal(canActivateAccount(undefined), false);
});
