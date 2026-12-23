import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "otp-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
  OTP_DEBUG: "false",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
});

const { createApp } = await import("../src/app.js");
const { env } = await import("../src/config/env.js");
const { default: User } = await import("../src/models/User.js");
const { authorize, protect, requireOtpVerification } = await import(
  "../src/middleware/auth.middleware.js"
);
const { signAuthToken, signVerificationToken } = await import(
  "../src/utils/auth-token.js"
);

const userId = "507f1f77bcf86cd799439011";

function runMiddleware(middleware, req) {
  return new Promise((resolve) => {
    middleware(req, {}, (error) => resolve({ error, req }));
  });
}

test("OTP verification middleware only accepts verification-only Bearer tokens", async () => {
  const verificationToken = signVerificationToken({ _id: userId, role: "User" });
  const accessToken = signAuthToken({ _id: userId, role: "User" });

  const valid = await runMiddleware(requireOtpVerification, {
    headers: { authorization: `Bearer ${verificationToken}` },
  });
  assert.equal(valid.error, undefined);
  assert.deepEqual(valid.req.user, { id: userId });

  const withAccessToken = await runMiddleware(requireOtpVerification, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  assert.equal(withAccessToken.error?.statusCode, 401);

  const missing = await runMiddleware(requireOtpVerification, { headers: {} });
  assert.equal(missing.error?.statusCode, 401);
});

test("protect rejects verification-only tokens and non-active accounts", async (t) => {
  const verificationToken = signVerificationToken({ _id: userId, role: "User" });
  const rejected = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${verificationToken}` },
    cookies: {},
  });
  assert.equal(rejected.error?.statusCode, 401);

  const originalFindById = User.findById;
  const accessToken = signAuthToken({ _id: userId, role: "User" });
  let status = "pending";
  User.findById = async () => ({ _id: userId, accountStatus: status });

  t.after(() => {
    User.findById = originalFindById;
  });

  const pending = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${accessToken}` },
    cookies: {},
  });
  assert.equal(pending.error?.statusCode, 403);

  status = "suspended";
  const suspended = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${accessToken}` },
    cookies: {},
  });
  assert.equal(suspended.error?.statusCode, 403);

  status = "active";
  const active = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${accessToken}` },
    cookies: {},
  });
  assert.equal(active.error, undefined);
  assert.equal(active.req.user.accountStatus, "active");
});

test("admin authorization allows only the Admin role", () => {
  const guard = authorize("Admin");
  const admin = { user: { id: userId, role: "Admin" } };
  const regular = { user: { id: userId, role: "User" } };

  let adminError = "not-called";
  guard(admin, {}, (error) => {
    adminError = error;
  });
  assert.equal(adminError, undefined);

  let userError;
  guard(regular, {}, (error) => {
    userError = error;
  });
  assert.equal(userError?.statusCode, 403);

  let anonymousError;
  guard({}, {}, (error) => {
    anonymousError = error;
  });
  assert.equal(anonymousError?.statusCode, 401);
});

test("trust proxy is opt-in and applied when configured", (t) => {
  const original = env.trustProxy;
  t.after(() => {
    env.trustProxy = original;
  });

  env.trustProxy = false;
  assert.equal(createApp().get("trust proxy"), false);

  env.trustProxy = 1;
  assert.equal(createApp().get("trust proxy"), 1);
});

test("HTTP auth routes expose the pending-account email verification flow", async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, "127.0.0.1", () => resolve(started));
  });
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
      }),
  );

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const verificationToken = signVerificationToken({ _id: userId, role: "User" });

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).success, true);

  const register = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const registerBody = await register.json();
  assert.equal(register.status, 422);
  assert.equal(registerBody.success, false);
  assert.ok(registerBody.errors.fullName);
  assert.ok(registerBody.errors.email);
  assert.ok(registerBody.errors.password);

  const phoneOnly = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Phone Only",
      phone: "+15551234567",
      password: "Password123",
      confirmPassword: "Password123",
    }),
  });
  const phoneOnlyBody = await phoneOnly.json();
  assert.equal(phoneOnly.status, 422);
  assert.match(phoneOnlyBody.errors.email, /required/i);

  const login = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const loginBody = await login.json();
  assert.equal(login.status, 422);
  assert.ok(loginBody.errors.identifier);
  assert.ok(loginBody.errors.password);

  const oldRequestOtp = await fetch(`${baseUrl}/auth/register/request-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(oldRequestOtp.status, 404);

  const me = await fetch(`${baseUrl}/auth/me`);
  assert.equal(me.status, 401);

  const meWithVerificationToken = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${verificationToken}` },
  });
  assert.equal(meWithVerificationToken.status, 401);

  const sendOtp = await fetch(`${baseUrl}/auth/send-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(sendOtp.status, 401);

  const badToken = await fetch(`${baseUrl}/auth/verification-status`, {
    headers: { Authorization: "Bearer not-a-valid-token" },
  });
  assert.equal(badToken.status, 401);
});
