import assert from "node:assert/strict";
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

const { default: OTPChallenge } = await import("../src/models/OTPChallenge.js");
const { default: User } = await import("../src/models/User.js");
const {
  getVerificationStatus,
  issueOtp,
  verifyOtp,
} = await import("../src/services/otp.service.js");
const { env } = await import("../src/config/env.js");
const { hashOtp } = await import("../src/utils/otp-security.js");

const userId = "507f1f77bcf86cd799439011";

function makeFindOneResult(value) {
  const clone = () => (value ? { ...value } : null);
  const chain = {
    select() {
      return chain;
    },
    lean() {
      return Promise.resolve(clone());
    },
    then(resolve, reject) {
      return Promise.resolve(clone()).then(resolve, reject);
    },
  };
  return chain;
}

function installOtpMocks(
  t,
  {
    initialAttempts = 0,
    emailVerified = false,
    accountStatus = "pending",
    userOverrides = {},
    challengeOverrides = {},
    hasChallenge = true,
  } = {},
) {
  const originals = {
    findUser: User.findById,
    updateUser: User.updateOne,
    findChallenge: OTPChallenge.findOne,
    findChallengeAndUpdate: OTPChallenge.findOneAndUpdate,
    updateChallenge: OTPChallenge.updateOne,
    logError: console.error,
  };

  const user = {
    _id: userId,
    fullName: "Test User",
    email: "person@example.com",
    emailVerified,
    accountStatus,
    ...userOverrides,
  };

  const challenges = new Map();
  if (hasChallenge) {
    challenges.set("email", {
      _id: "email-challenge",
      userId,
      channel: "email",
      purpose: "signup",
      otpHash: hashOtp(userId, "123456"),
      attempts: initialAttempts,
      expiresAt: new Date(Date.now() + 60_000),
      resendAfter: new Date(Date.now() + 60_000),
      verifiedAt: null,
      ...challengeOverrides,
    });
  }

  User.findById = () => ({ select: async () => ({ ...user }) });
  User.updateOne = async (filter, update) => {
    if (filter._id && String(filter._id) !== String(user._id)) {
      return { matchedCount: 0 };
    }
    if (filter.accountStatus && filter.accountStatus !== user.accountStatus) {
      return { matchedCount: 0 };
    }
    if (filter.emailVerified === true && !user.emailVerified) {
      return { matchedCount: 0 };
    }

    Object.assign(user, update.$set);
    return { matchedCount: 1 };
  };

  OTPChallenge.findOne = (filter) => {
    const current = challenges.get(filter.channel ?? "email");
    if (!current) return makeFindOneResult(null);
    if (filter.userId && String(current.userId) !== String(filter.userId)) {
      return makeFindOneResult(null);
    }
    if (filter.purpose && current.purpose !== filter.purpose) {
      return makeFindOneResult(null);
    }
    return makeFindOneResult(current);
  };

  OTPChallenge.findOneAndUpdate = async (filter, update) => {
    if (filter._id) {
      const challenge = [...challenges.values()].find(
        (entry) => entry._id === filter._id,
      );
      if (
        !challenge ||
        challenge.attempts !== filter.attempts ||
        challenge.otpHash !== filter.otpHash ||
        challenge.verifiedAt
      ) {
        return null;
      }
      if (
        filter.expiresAt?.$gt &&
        new Date(challenge.expiresAt) <= new Date(filter.expiresAt.$gt)
      ) {
        return null;
      }

      Object.assign(challenge, update.$set);
      return { ...challenge };
    }

    const existing = challenges.get(filter.channel);
    if (
      existing &&
      filter.resendAfter?.$lte &&
      new Date(existing.resendAfter) > new Date(filter.resendAfter.$lte)
    ) {
      const duplicate = new Error("duplicate challenge");
      duplicate.code = 11000;
      throw duplicate;
    }

    let challenge = existing;
    if (!challenge) {
      challenge = {
        _id: `${filter.channel}-challenge`,
        ...(update.$setOnInsert ?? {}),
      };
      challenges.set(filter.channel, challenge);
    }
    Object.assign(challenge, update.$set ?? {});
    return { ...challenge };
  };

  OTPChallenge.updateOne = async (filter, update) => {
    const challenge = [...challenges.values()].find(
      (entry) => entry._id === filter._id,
    );
    if (!challenge) return { modifiedCount: 0 };
    if (filter.attempts !== undefined && challenge.attempts !== filter.attempts) {
      return { modifiedCount: 0 };
    }
    if (filter.otpHash !== undefined && challenge.otpHash !== filter.otpHash) {
      return { modifiedCount: 0 };
    }
    if (filter.verifiedAt === null && challenge.verifiedAt) {
      return { modifiedCount: 0 };
    }

    if (update.$inc?.attempts) {
      if (
        filter.expiresAt?.$gt &&
        new Date(challenge.expiresAt) <= new Date(filter.expiresAt.$gt)
      ) {
        return { modifiedCount: 0 };
      }
      challenge.attempts += update.$inc.attempts;
      return { modifiedCount: 1 };
    }

    Object.assign(challenge, update.$set);
    return { modifiedCount: 1 };
  };

  console.error = () => {};

  t.after(() => {
    User.findById = originals.findUser;
    User.updateOne = originals.updateUser;
    OTPChallenge.findOne = originals.findChallenge;
    OTPChallenge.findOneAndUpdate = originals.findChallengeAndUpdate;
    OTPChallenge.updateOne = originals.updateChallenge;
    console.error = originals.logError;
  });

  return { user, challenges };
}

function enableDevDelivery(t) {
  const original = {
    debug: env.otp.debug,
    nodeEnv: env.nodeEnv,
    log: console.log,
  };
  env.otp.debug = true;
  env.nodeEnv = "development";
  const logged = [];
  console.log = (message) => logged.push(String(message));
  t.after(() => {
    env.otp.debug = original.debug;
    env.nodeEnv = original.nodeEnv;
    console.log = original.log;
  });
  return logged;
}

test("email verification activates the account and marks only email verified", async (t) => {
  const { user } = installOtpMocks(t);
  const status = await verifyOtp(userId, "123456");

  assert.equal(status.emailVerified, true);
  assert.equal(status.accountStatus, "active");
  assert.equal(status.complete, true);
  assert.equal(user.verifiedVia, "Email");
  assert.ok(user.verifiedAt instanceof Date);
});

test("incorrect codes count toward the five-attempt limit without verifying the account", async (t) => {
  const { user, challenges } = installOtpMocks(t);

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const error = await verifyOtp(userId, "654321").catch((result) => result);
    assert.equal(
      error.statusCode,
      attempt === 5 ? 429 : 400,
      `wrong-code attempt ${attempt}`,
    );
  }

  assert.equal(challenges.get("email").attempts, 5);
  assert.equal(user.emailVerified, false);
  assert.equal(user.accountStatus, "pending");
  await assert.rejects(verifyOtp(userId, "123456"), { statusCode: 429 });
});

test("expired codes cannot verify an account", async (t) => {
  const { challenges } = installOtpMocks(t);
  challenges.get("email").expiresAt = new Date(Date.now() - 1);

  await assert.rejects(verifyOtp(userId, "123456"), { statusCode: 410 });
});

test("a reused code cannot verify an account", async (t) => {
  const { challenges } = installOtpMocks(t);
  challenges.get("email").verifiedAt = new Date();
  challenges.get("email").otpHash = null;

  await assert.rejects(verifyOtp(userId, "123456"), { statusCode: 409 });
});

test("missing challenge prevents verification", async (t) => {
  installOtpMocks(t, { hasChallenge: false });

  await assert.rejects(verifyOtp(userId, "123456"), { statusCode: 410 });
});

test("verification status masks email and reports timers", async (t) => {
  installOtpMocks(t);

  const status = await getVerificationStatus(userId);

  assert.equal(status.email, "p*****@example.com");
  assert.equal(status.emailVerified, false);
  assert.equal(status.complete, false);
  assert.equal(status.accountStatus, "pending");
  assert.equal(status.expiresInMinutes, 5);
  assert.ok(status.resendAfter instanceof Date);
  assert.ok(status.expiresAt instanceof Date);
});

test("issuing a new code enforces the resend cooldown", async (t) => {
  const { challenges } = installOtpMocks(t);
  challenges.get("email").resendAfter = new Date(Date.now() + 30_000);

  const error = await issueOtp(userId).catch((result) => result);

  assert.equal(error.statusCode, 429);
  assert.ok(error.retryAfterSeconds > 0);
  assert.ok(error.retryAfterSeconds <= 30);
});

test("failed delivery clears the OTP hash and allows an immediate retry", async (t) => {
  const { challenges } = installOtpMocks(t, { hasChallenge: false });

  const error = await issueOtp(userId).catch((result) => result);

  assert.equal(error.statusCode, 503);
  const stored = challenges.get("email");
  assert.equal(stored.otpHash, null);
  assert.ok(stored.resendAfter.getTime() <= Date.now());
});

test("issuing a code stores a hash and never returns the OTP value", async (t) => {
  const logged = enableDevDelivery(t);
  const { challenges } = installOtpMocks(t, { hasChallenge: false });

  const issued = await issueOtp(userId);

  assert.equal("debugCode" in issued, false);
  assert.equal("otp" in issued, false);
  assert.ok(issued.resendAfter instanceof Date);
  assert.equal(logged.length, 1);
  const code = logged[0].match(/: (\d{6})$/)?.[1];
  assert.match(code, /^\d{6}$/);
  const stored = challenges.get("email");
  assert.equal(stored.otpHash, hashOtp(userId, code));
  assert.notEqual(stored.otpHash, code);
});

test("verified or non-pending accounts cannot issue new codes", async (t) => {
  installOtpMocks(t, { emailVerified: true });
  await assert.rejects(issueOtp(userId), { statusCode: 409 });

  installOtpMocks(t, { accountStatus: "active" });
  await assert.rejects(issueOtp(userId), { statusCode: 410 });
});

test("verification status for an unknown user is empty and unavailable", async (t) => {
  const originalFindById = User.findById;
  User.findById = () => ({ select: async () => null });
  t.after(() => {
    User.findById = originalFindById;
  });

  const status = await getVerificationStatus(userId);
  assert.equal(status.complete, false);
  assert.equal(status.email, null);
  assert.equal(status.emailVerified, false);
});
