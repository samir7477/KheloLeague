import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "bootstrap-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
  OTP_DEBUG: "false",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
  ADMIN_EMAIL: "",
  ADMIN_PASSWORD: "",
});

const { default: User } = await import("../src/models/User.js");
const { ensureAdminAccountFromEnv } = await import(
  "../src/services/admin-bootstrap.service.js"
);

function withUserMock(mocks, run) {
  const originals = {};
  for (const [key, value] of Object.entries(mocks)) {
    originals[key] = User[key];
    User[key] = value;
  }
  return Promise.resolve()
    .then(run)
    .finally(() => {
      for (const [key, value] of Object.entries(originals)) {
        User[key] = value;
      }
    });
}

test("admin bootstrap is skipped when ADMIN_EMAIL and ADMIN_PASSWORD are unset", async () => {
  const result = await ensureAdminAccountFromEnv({ email: "", password: "" });
  assert.equal(result.status, "skipped");
});

test("admin bootstrap validates email and password configuration", async () => {
  await assert.rejects(
    ensureAdminAccountFromEnv({ email: "", password: "StrongPass1" }),
    /ADMIN_EMAIL is required/,
  );
  await assert.rejects(
    ensureAdminAccountFromEnv({ email: "admin@example.com", password: "" }),
    /ADMIN_PASSWORD is required/,
  );
  await assert.rejects(
    ensureAdminAccountFromEnv({ email: "not-an-email", password: "StrongPass1" }),
    /valid email/,
  );
  await assert.rejects(
    ensureAdminAccountFromEnv({ email: "admin@example.com", password: "short1" }),
    /8 to 72 characters/,
  );
  await assert.rejects(
    ensureAdminAccountFromEnv({ email: "admin@example.com", password: "onlyletters" }),
    /at least one letter and one number/,
  );
});

test("admin bootstrap creates an active verified Admin when the email does not exist", async () => {
  let createdPayload;
  let usedHash;

  const result = await withUserMock(
    {
      findOne: () => ({ select: async () => null }),
      create: async (payload) => {
        createdPayload = payload;
        usedHash = payload.passwordHash;
        return { _id: "507f1f77bcf86cd799439021", ...payload };
      },
    },
    () =>
      ensureAdminAccountFromEnv({
        email: "Admin@Example.com",
        password: "StrongPass1",
      }),
  );

  assert.equal(result.status, "created");
  assert.equal(result.userId, "507f1f77bcf86cd799439021");
  assert.equal(createdPayload.email, "admin@example.com");
  assert.equal(createdPayload.role, "Admin");
  assert.equal(createdPayload.emailVerified, true);
  assert.equal(createdPayload.accountStatus, "active");
  assert.equal(createdPayload.verifiedVia, "Email");
  assert.ok(createdPayload.verifiedAt instanceof Date);
  assert.ok(await bcrypt.compare("StrongPass1", usedHash));
});

test("admin bootstrap promotes and syncs an existing account", async () => {
  const oldHash = await bcrypt.hash("OldPass123", 4);
  let updatePayload;
  let updateId;

  const result = await withUserMock(
    {
      findOne: (filter) => {
        assert.deepEqual(filter, { email: "admin@example.com" });
        return {
          select: async () => ({
            _id: "507f1f77bcf86cd799439022",
            role: "User",
            accountStatus: "suspended",
            emailVerified: false,
            verifiedVia: null,
            verifiedAt: null,
            passwordHash: oldHash,
          }),
        };
      },
      findByIdAndUpdate: async (id, update, options) => {
        updateId = id;
        updatePayload = { update, options };
        return { _id: id, ...update.$set };
      },
    },
    () =>
      ensureAdminAccountFromEnv({
        email: "admin@example.com",
        password: "NewStrongPass1",
      }),
  );

  assert.equal(result.status, "updated");
  assert.equal(result.userId, "507f1f77bcf86cd799439022");
  assert.equal(updateId, "507f1f77bcf86cd799439022");
  assert.equal(updatePayload.update.$set.role, "Admin");
  assert.equal(updatePayload.update.$set.accountStatus, "active");
  assert.equal(updatePayload.update.$set.emailVerified, true);
  assert.equal(updatePayload.update.$set.verifiedVia, "Email");
  assert.ok(updatePayload.update.$set.verifiedAt instanceof Date);
  assert.ok(
    await bcrypt.compare("NewStrongPass1", updatePayload.update.$set.passwordHash),
  );
  assert.equal(updatePayload.options.runValidators, true);
});

test("admin bootstrap leaves an already-correct Admin unchanged", async () => {
  const hash = await bcrypt.hash("SamePass123", 4);

  const result = await withUserMock(
    {
      findOne: () => ({
        select: async () => ({
          _id: "507f1f77bcf86cd799439023",
          role: "Admin",
          accountStatus: "active",
          emailVerified: true,
          verifiedVia: "Email",
          verifiedAt: new Date("2026-01-01T00:00:00.000Z"),
          passwordHash: hash,
        }),
      }),
      findByIdAndUpdate: async () => {
        throw new Error("should not update");
      },
    },
    () =>
      ensureAdminAccountFromEnv({
        email: "admin@example.com",
        password: "SamePass123",
      }),
  );

  assert.equal(result.status, "unchanged");
  assert.equal(result.userId, "507f1f77bcf86cd799439023");
});
