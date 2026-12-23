import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "otp-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
});

const { env } = await import("../src/config/env.js");
const {
  clearAuthCookie,
  getBearerToken,
  setAuthCookie,
  signAuthToken,
  signVerificationToken,
  verifyAuthToken,
  verifyOtpToken,
} = await import("../src/utils/auth-token.js");

const user = {
  _id: "507f1f77bcf86cd799439011",
  role: "User",
};

test("verification tokens are short-lived and can only be used for OTP verification", () => {
  const token = signVerificationToken(user);
  const payload = jwt.decode(token);

  assert.equal(payload.tokenUse, "otp-verification");
  assert.equal(payload.sub, String(user._id));
  assert.equal(payload.exp - payload.iat, 30 * 60);
  assert.deepEqual(verifyOtpToken(token), { id: String(user._id) });
  assert.throws(() => verifyAuthToken(token));
});

test("access tokens keep their role and cannot be used to verify OTP", () => {
  const token = signAuthToken(user);
  const payload = verifyAuthToken(token);

  assert.equal(payload.sub, String(user._id));
  assert.equal(payload.role, "User");
  assert.equal(payload.tokenUse, undefined);
  assert.throws(() => verifyOtpToken(token));
});

test("bearer token parsing rejects malformed authorization headers", () => {
  assert.equal(getBearerToken({ headers: {} }), null);
  assert.equal(getBearerToken({ headers: { authorization: "Basic abc" } }), null);
  assert.equal(getBearerToken({ headers: { authorization: "Bearer" } }), null);
  assert.equal(
    getBearerToken({ headers: { authorization: "Bearer token-value" } }),
    "token-value",
  );
});

test("auth cookies are httpOnly, lax, and secure in production", (t) => {
  const original = env.isProduction;
  const cookies = [];
  const cleared = [];
  const res = {
    cookie(name, value, options) {
      cookies.push({ name, value, options });
    },
    clearCookie(name, options) {
      cleared.push({ name, options });
    },
  };

  setAuthCookie(res, "signed-token");
  clearAuthCookie(res);

  assert.equal(cookies[0].name, "kl_token");
  assert.equal(cookies[0].options.httpOnly, true);
  assert.equal(cookies[0].options.sameSite, "lax");
  assert.equal(cookies[0].options.path, "/");
  assert.equal(cookies[0].options.secure, false);
  assert.equal(cookies[0].options.maxAge, 7 * 24 * 60 * 60 * 1000);
  assert.equal(cleared[0].options.httpOnly, true);

  env.isProduction = true;
  setAuthCookie(res, "production-token");
  clearAuthCookie(res);
  assert.equal(cookies[1].options.secure, true);
  assert.equal(cleared[1].options.secure, true);

  t.after(() => {
    env.isProduction = original;
  });
});
