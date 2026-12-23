import assert from "node:assert/strict";
import net from "node:net";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "otp-test-secret-that-is-never-used-outside-tests-1234567890",
  OTP_DEBUG: "false",
  OTP_EXPIRY_MINUTES: "5",
  OTP_RESEND_SECONDS: "60",
  OTP_MAX_ATTEMPTS: "5",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
});

const { env } = await import("../src/config/env.js");
const {
  buildVerificationEmail,
  sendVerificationEmail,
} = await import("../src/services/otp-delivery.service.js");

test("verification email escapes the recipient name and includes the code", () => {
  const message = buildVerificationEmail("<Jamie & Co>", "123456", 5);

  assert.match(message.subject, /Verify your Khelo League account/);
  assert.match(message.text, /123456/);
  assert.match(message.text, /5 minutes/);
  assert.match(message.html, /&lt;Jamie &amp; Co&gt;/);
  assert.match(message.html, /Verify your email/);
  assert.doesNotMatch(message.html, /<Jamie & Co>/);
});

test("unconfigured email delivery fails cleanly when development fallback is off", async (t) => {
  const original = { otp: { ...env.otp }, smtp: { ...env.smtp } };
  env.otp.debug = false;
  env.smtp = { host: "", port: 587, secure: false, user: "", pass: "", from: "" };

  t.after(() => {
    env.otp = original.otp;
    env.smtp = original.smtp;
  });

  await assert.rejects(
    sendVerificationEmail({
      to: "person@example.com",
      fullName: "Jamie",
      code: "123456",
      expiryMinutes: 5,
    }),
    { code: "OTP_PROVIDER_NOT_CONFIGURED" },
  );
});

test("development fallback logs the code only in development and never returns it", async (t) => {
  const original = {
    debug: env.otp.debug,
    nodeEnv: env.nodeEnv,
    smtp: { ...env.smtp },
    log: console.log,
  };
  env.otp.debug = true;
  env.nodeEnv = "development";
  env.smtp = { host: "", port: 587, secure: false, user: "", pass: "", from: "" };

  const logged = [];
  console.log = (message) => logged.push(String(message));

  t.after(() => {
    env.otp.debug = original.debug;
    env.nodeEnv = original.nodeEnv;
    env.smtp = original.smtp;
    console.log = original.log;
  });

  const result = await sendVerificationEmail({
    to: "person@example.com",
    fullName: "Jamie",
    code: "654321",
  });
  assert.deepEqual(result, {});
  assert.equal("debugCode" in result, false);
  assert.ok(logged.some((entry) => entry.includes("654321")));
  assert.ok(logged.some((entry) => entry.includes("Email")));

  env.nodeEnv = "production";
  const loggedBeforeProduction = logged.length;
  await assert.rejects(
    sendVerificationEmail({
      to: "person@example.com",
      fullName: "Jamie",
      code: "654321",
    }),
    { code: "OTP_PROVIDER_NOT_CONFIGURED" },
  );
  assert.equal(logged.length, loggedBeforeProduction);
});

test("SMTP connection failure surfaces a generic delivery failure", async (t) => {
  const original = { smtp: { ...env.smtp } };
  const server = net.createServer((socket) => socket.destroy());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  env.smtp = {
    host: "127.0.0.1",
    port,
    secure: false,
    user: "smtp-user",
    pass: "smtp-pass",
    from: "noreply@example.com",
  };

  t.after(async () => {
    env.smtp = original.smtp;
    await new Promise((resolve) => server.close(resolve));
  });

  await assert.rejects(
    sendVerificationEmail({
      to: "person@example.com",
      fullName: "Jamie",
      code: "123456",
      expiryMinutes: 5,
    }),
    { code: "OTP_PROVIDER_DELIVERY_FAILED" },
  );
});
