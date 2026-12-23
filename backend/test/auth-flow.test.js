import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "otp-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
  OTP_DEBUG: "false",
  OTP_EXPIRY_MINUTES: "5",
  OTP_RESEND_SECONDS: "60",
  OTP_MAX_ATTEMPTS: "5",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
});

const {
  login,
  register,
  resendOtp,
  sendOtp,
  verifyOtpController,
} = await import("../src/controllers/auth.controller.js");
const { updateUserProfile } = await import("../src/services/auth.service.js");
const { env } = await import("../src/config/env.js");
const { default: OTPChallenge } = await import("../src/models/OTPChallenge.js");
const { default: User } = await import("../src/models/User.js");
const { verifyAuthToken, verifyOtpToken } = await import("../src/utils/auth-token.js");
const { hashOtp } = await import("../src/utils/otp-security.js");

const userId = "507f1f77bcf86cd799439011";
const plainPassword = "correct-horse-battery-1";
const passwordHash = await bcrypt.hash(plainPassword, 4);
const originalFindOne = User.findOne;
const originalFindById = User.findById;
const originalUpdateOne = User.updateOne;
const originalCreate = User.create;

function callHandler(handler, req) {
  return new Promise((resolve, reject) => {
    const cookies = [];
    let statusCode = 200;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        finish({ statusCode, payload, cookies });
        return this;
      },
      cookie(name, value, options) {
        cookies.push({ name, value, options });
        return this;
      },
      clearCookie() {
        return this;
      },
    };

    try {
      handler(req, res, (error) => {
        finish({ error, statusCode, cookies });
      });
    } catch (error) {
      reject(error);
    }
  });
}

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

function installModelMocks(t, { existingUser = null } = {}) {
  const originals = {
    findOne: User.findOne,
    findById: User.findById,
    create: User.create,
    updateOne: User.updateOne,
    findChallenge: OTPChallenge.findOne,
    findChallengeAndUpdate: OTPChallenge.findOneAndUpdate,
    updateChallenge: OTPChallenge.updateOne,
    logError: console.error,
  };

  const created = [];
  const challenges = new Map();
  let pendingUser = existingUser;
  let findOneOverride = null;

  User.findOne = (filter) => {
    if (findOneOverride) return findOneOverride(filter);
    return {
      select: async () => (pendingUser ? { ...pendingUser } : null),
    };
  };
  User.findById = () => ({ select: async () => (pendingUser ? { ...pendingUser } : null) });
  User.create = async (data) => {
    created.push(data);
    pendingUser = {
      _id: userId,
      id: userId,
      createdAt: new Date(),
      ...data,
    };
    return { ...pendingUser };
  };
  User.updateOne = async (filter, update) => {
    if (!pendingUser) return { matchedCount: 0 };
    if (filter._id && String(filter._id) !== String(pendingUser._id)) {
      return { matchedCount: 0 };
    }
    if (filter.accountStatus && filter.accountStatus !== pendingUser.accountStatus) {
      return { matchedCount: 0 };
    }
    if (filter.emailVerified === true && !pendingUser.emailVerified) {
      return { matchedCount: 0 };
    }

    Object.assign(pendingUser, update.$set ?? {});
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
    User.findOne = originals.findOne;
    User.findById = originals.findById;
    User.create = originals.create;
    User.updateOne = originals.updateOne;
    OTPChallenge.findOne = originals.findChallenge;
    OTPChallenge.findOneAndUpdate = originals.findChallengeAndUpdate;
    OTPChallenge.updateOne = originals.updateChallenge;
    console.error = originals.logError;
  });

  return {
    created,
    challenges,
    getUser: () => pendingUser,
    setFindOne: (handler) => {
      findOneOverride = handler;
    },
  };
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
  console.log = (message) => {
    const match = String(message).match(
      /\[Khelo League dev OTP\] Email to .*: (\d{6})$/,
    );
    if (match) logged.push(match[1]);
  };
  t.after(() => {
    env.otp.debug = original.debug;
    env.nodeEnv = original.nodeEnv;
    console.log = original.log;
  });
  return logged;
}

function registrationRequest({
  email = "",
  phone = "",
  password = plainPassword,
  confirmPassword = plainPassword,
  extra = {},
} = {}) {
  return {
    body: {
      fullName: "Jamie Parker",
      email,
      phone,
      password,
      confirmPassword,
      ...extra,
    },
  };
}

test("email registration creates a pending User without collecting phone, ignores role escalation, and sends only email OTP", async (t) => {
  const state = installModelMocks(t);
  const response = await callHandler(
    register,
    registrationRequest({
      email: " Jamie@Example.com ",
      phone: "+1 (555) 123-4567",
      extra: { role: "Admin", accountStatus: "active" },
    }),
  );

  assert.equal(response.statusCode, 201);
  assert.equal(state.created.length, 1);
  assert.equal(state.created[0].fullName, "Jamie Parker");
  assert.equal(state.created[0].email, "jamie@example.com");
  assert.equal("phone" in state.created[0], false);
  assert.equal(state.created[0].role, "User");
  assert.equal(state.created[0].accountStatus, "pending");
  assert.equal(state.created[0].emailVerified, false);
  assert.equal("phoneVerified" in state.created[0], false);
  assert.equal("verificationMethod" in state.created[0], false);
  assert.notEqual(state.created[0].passwordHash, plainPassword);
  assert.equal(
    await bcrypt.compare(plainPassword, state.created[0].passwordHash),
    true,
  );
  assert.deepEqual([...state.challenges.keys()], ["email"]);
  assert.equal(state.challenges.get("email").otpHash, null);

  const { payload, cookies } = response;
  assert.equal(payload.success, true);
  assert.match(payload.message, /Check your email/);
  assert.equal(payload.email, "j****@example.com");
  assert.equal("phone" in payload, false);
  assert.equal("verificationMethod" in payload, false);
  assert.equal(payload.delivery.delivered, false);
  assert.equal(payload.delivery.reason, "not_configured");
  assert.deepEqual(payload.delivery.failedChannels, ["email"]);
  assert.match(payload.delivery.message, /Email verification is not configured/);
  assert.equal(payload.token, undefined);
  assert.equal(payload.user, undefined);
  assert.equal(cookies.length, 0);
  assert.deepEqual(verifyOtpToken(payload.verificationToken), { id: userId });
});

test("registration requires a valid email even when a mobile number is supplied", async (t) => {
  const state = installModelMocks(t);

  const missingEmail = await callHandler(
    register,
    registrationRequest({ phone: "+1 (555) 123-4567" }),
  );
  assert.equal(missingEmail.error?.statusCode, 422);
  assert.match(missingEmail.error.errors.email, /required/i);
  assert.equal(state.created.length, 0);

  const invalidEmail = await callHandler(
    register,
    registrationRequest({ email: "not-an-email", phone: "+1 (555) 123-4567" }),
  );
  assert.equal(invalidEmail.error?.statusCode, 422);
  assert.match(invalidEmail.error.errors.email, /valid email/i);
  assert.equal(state.created.length, 0);
});

test("registration sends email OTP immediately, resend enforces cooldown, and activation requires the new code", async (t) => {
  const loggedCodes = enableDevDelivery(t);
  const state = installModelMocks(t);
  const response = await callHandler(
    register,
    registrationRequest({
      email: "jamie@example.com",
      phone: "+15551234567",
    }),
  );

  assert.equal(response.statusCode, 201);
  assert.equal(response.payload.delivery.delivered, true);
  assert.equal(response.payload.delivery.reason, null);
  assert.deepEqual(response.payload.delivery.failedChannels, []);
  assert.equal(loggedCodes.length, 1);
  assert.match(loggedCodes[0], /^\d{6}$/);
  assert.ok(state.challenges.get("email").otpHash);
  assert.notEqual(state.challenges.get("email").otpHash, loggedCodes[0]);
  assert.equal(
    state.challenges.get("email").otpHash,
    hashOtp(userId, loggedCodes[0]),
  );
  assert.equal(response.cookies.length, 0);

  const cooldown = await callHandler(resendOtp, { user: { id: userId }, body: {} });
  assert.equal(cooldown.error?.statusCode, 429);
  assert.match(cooldown.error.message, /Please wait/);
  assert.ok(cooldown.error.retryAfterSeconds > 0);

  let oldCode = loggedCodes[0];
  let newCode = oldCode;
  for (let attempt = 0; attempt < 3 && newCode === oldCode; attempt += 1) {
    state.challenges.get("email").resendAfter = new Date(Date.now() - 1000);
    const resend = await callHandler(resendOtp, { user: { id: userId }, body: {} });
    assert.equal(resend.error, undefined);
    assert.equal(resend.statusCode, 200);
    assert.equal("debugCode" in resend.payload, false);
    assert.equal("otp" in resend.payload, false);
    assert.equal(resend.cookies.length, 0);
    newCode = loggedCodes[loggedCodes.length - 1];
  }
  assert.notEqual(newCode, oldCode);

  const invalidOld = await callHandler(verifyOtpController, {
    user: { id: userId },
    body: { otp: oldCode },
  });
  assert.equal(invalidOld.error?.statusCode, 400);
  assert.equal(state.getUser().accountStatus, "pending");

  const verify = await callHandler(verifyOtpController, {
    user: { id: userId },
    body: { otp: newCode },
  });
  assert.equal(verify.error, undefined);
  assert.equal(verify.statusCode, 200);
  assert.equal(verify.payload.complete, true);
  assert.equal(verify.payload.accountStatus, "active");
  assert.equal(verify.payload.emailVerified, true);
  assert.equal("otp" in verify.payload, false);
  assert.equal("debugCode" in verify.payload, false);
  assert.equal(verify.cookies.length, 0);
  assert.equal(state.getUser().verifiedVia, "Email");
  assert.ok(state.getUser().verifiedAt instanceof Date);
});

test("send-otp returns an already-verified status for active accounts", async (t) => {
  installModelMocks(t, {
    existingUser: {
      _id: userId,
      fullName: "Active User",
      email: "active@example.com",
      emailVerified: true,
      accountStatus: "active",
    },
  });

  const response = await callHandler(sendOtp, { user: { id: userId }, body: {} });
  assert.equal(response.error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(response.payload.complete, true);
  assert.match(response.payload.message, /already verified/);
});

test("send-otp and resend-otp work without a channel body field", async (t) => {
  const loggedCodes = enableDevDelivery(t);
  const state = installModelMocks(t);

  await callHandler(
    register,
    registrationRequest({ email: "jamie@example.com" }),
  );
  assert.equal(loggedCodes.length, 1);
  assert.equal("debugCode" in state.challenges.get("email"), false);

  state.challenges.get("email").resendAfter = new Date(Date.now() - 1000);
  const send = await callHandler(sendOtp, { user: { id: userId }, body: {} });
  assert.equal(send.error, undefined);
  assert.equal(send.statusCode, 200);
  assert.equal(loggedCodes.length, 2);
  assert.equal("debugCode" in send.payload, false);
  assert.equal("otp" in send.payload, false);
  assert.ok(send.payload.resendAfter instanceof Date);

  state.challenges.get("email").resendAfter = new Date(Date.now() - 1000);
  const resend = await callHandler(resendOtp, { user: { id: userId }, body: {} });
  assert.equal(resend.error, undefined);
  assert.equal(resend.statusCode, 200);
  assert.equal(loggedCodes.length, 3);
  assert.equal("debugCode" in resend.payload, false);
  assert.equal("otp" in resend.payload, false);
  assert.ok(resend.payload.resendAfter instanceof Date);
});

test("pending registration with the same details resumes without creating a new account", async (t) => {
  const loggedCodes = enableDevDelivery(t);
  const pendingUser = {
    _id: userId,
    fullName: "Jamie Parker",
    email: "jamie@example.com",
    phone: "+15551234567",
    passwordHash,
    role: "User",
    emailVerified: false,
    accountStatus: "pending",
  };
  const state = installModelMocks(t, { existingUser: pendingUser });

  const response = await callHandler(
    register,
    registrationRequest({
      email: "jamie@example.com",
      phone: "+1 (555) 123-4567",
    }),
  );

  assert.equal(response.statusCode, 200);
  assert.match(response.payload.message, /Verification session resumed/);
  assert.equal(state.created.length, 0);
  assert.equal(loggedCodes.length, 1);
  assert.deepEqual(verifyOtpToken(response.payload.verificationToken), {
    id: userId,
  });
});

test("pending registration with different details, active duplicate, and duplicate key are rejected", async (t) => {
  const pendingUser = {
    _id: userId,
    fullName: "Jamie Parker",
    email: "jamie@example.com",
    phone: undefined,
    passwordHash,
    role: "User",
    emailVerified: false,
    accountStatus: "pending",
  };
  const state = installModelMocks(t, { existingUser: pendingUser });

  const differentPassword = await callHandler(register, {
    body: {
      fullName: "Jamie Parker",
      email: "jamie@example.com",
      password: "different-password-1",
      confirmPassword: "different-password-1",
    },
  });
  assert.equal(differentPassword.error?.statusCode, 409);
  assert.equal(differentPassword.cookies.length, 0);

  state.setFindOne(() => ({
    select: async () => ({
      _id: userId,
      email: "jamie@example.com",
      passwordHash,
      accountStatus: "active",
      role: "User",
    }),
  }));
  const activeDuplicate = await callHandler(
    register,
    registrationRequest({ email: "jamie@example.com" }),
  );
  assert.equal(activeDuplicate.error?.statusCode, 409);
  assert.equal(state.created.length, 0);

  state.setFindOne(() => ({ select: async () => null }));
  const originalCreate = User.create;
  User.create = async () => {
    const error = new Error("duplicate key");
    error.code = 11000;
    throw error;
  };
  t.after(() => {
    User.create = originalCreate;
  });
  const duplicateKey = await callHandler(
    register,
    registrationRequest({ email: "new@example.com" }),
  );
  assert.equal(duplicateKey.error?.statusCode, 409);
});

function loginMock(t, { accountStatus = "active", overrides = {} } = {}) {
  const captured = {};
  const user = {
    _id: userId,
    fullName: "Test User",
    email: "person@example.com",
    phone: "+15551234567",
    role: "User",
    passwordHash,
    emailVerified: false,
    accountStatus,
    verifiedVia: null,
    verifiedAt: null,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    ...overrides,
  };
  User.findOne = (filter) => {
    captured.query = filter;
    return { select: async () => ({ ...user }) };
  };
  User.findById = () => ({ select: async () => ({ ...user }) });
  User.updateOne = async (filter, update) => {
    if (filter.accountStatus && filter.accountStatus !== user.accountStatus) {
      return { matchedCount: 0 };
    }
    if (filter.emailVerified === true && !user.emailVerified) {
      return { matchedCount: 0 };
    }
    Object.assign(user, update.$set);
    return { matchedCount: 1 };
  };

  t.after(() => {
    User.findOne = originalFindOne;
    User.findById = originalFindById;
    User.updateOne = originalUpdateOne;
    User.create = originalCreate;
  });

  return { user, captured };
}

test("pending unverified and suspended accounts cannot log in or receive access tokens", async (t) => {
  loginMock(t, { accountStatus: "pending", overrides: { emailVerified: false } });
  const pending = await callHandler(login, {
    body: { identifier: "person@example.com", password: plainPassword },
  });
  assert.equal(pending.error?.statusCode, 403);
  assert.match(pending.error.message, /Verify your email address/);
  assert.equal(pending.cookies.length, 0);
  assert.equal(pending.payload?.token, undefined);

  loginMock(t, { accountStatus: "suspended" });
  const suspended = await callHandler(login, {
    body: { identifier: "person@example.com", password: plainPassword },
  });
  assert.equal(suspended.error?.statusCode, 403);
  assert.equal(suspended.cookies.length, 0);
  assert.equal(suspended.payload?.token, undefined);
});

test("active accounts sign in and receive an httpOnly auth cookie without private fields", async (t) => {
  loginMock(t, {
    accountStatus: "active",
    overrides: { emailVerified: true, verifiedVia: "Email", verifiedAt: new Date() },
  });
  const active = await callHandler(login, {
    body: { identifier: "  Person@Example.com ", password: plainPassword },
  });

  assert.equal(active.error, undefined);
  assert.equal(active.statusCode, 200);
  assert.equal(active.cookies.length, 1);
  assert.equal(active.cookies[0].name, "kl_token");
  assert.equal(active.cookies[0].options.httpOnly, true);
  assert.equal(active.cookies[0].options.sameSite, "lax");
  const payload = verifyAuthToken(active.cookies[0].value);
  assert.equal(payload.sub, userId);
  assert.equal(payload.role, "User");
  assert.equal(active.payload.user.id, userId);
  assert.equal(active.payload.user.passwordHash, undefined);
  assert.equal("phoneVerified" in active.payload.user, false);
  assert.equal("verificationMethod" in active.payload.user, false);
  assert.equal(active.payload.user.isVerified, true);
  assert.equal(active.payload.token, undefined);
});

test("login accepts normalized email or phone identifiers", async (t) => {
  const emailMock = loginMock(t, {
    overrides: { emailVerified: true, verifiedVia: "Email" },
  });
  await callHandler(login, {
    body: { identifier: "  Person@Example.com ", password: plainPassword },
  });
  assert.deepEqual(emailMock.captured.query, { email: "person@example.com" });

  const phoneMock = loginMock(t);
  await callHandler(login, {
    body: { identifier: "+1 (555) 123-4567", password: plainPassword },
  });
  assert.deepEqual(phoneMock.captured.query, { phone: "+15551234567" });
});

test("pending account already marked email-verified is activated on login", async (t) => {
  const { user } = loginMock(t, {
    accountStatus: "pending",
    overrides: { emailVerified: true, verifiedVia: null, verifiedAt: null },
  });

  const response = await callHandler(login, {
    body: { identifier: "person@example.com", password: plainPassword },
  });

  assert.equal(response.error, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(user.accountStatus, "active");
  assert.equal(user.verifiedVia, "Email");
  assert.equal(response.cookies.length, 1);
  assert.equal(response.cookies[0].options.httpOnly, true);
});

test("profile phone updates do not change email verification state", async (t) => {
  const originalExists = User.exists;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  let capturedUpdate;

  User.exists = async () => null;
  User.findByIdAndUpdate = async (id, update) => {
    capturedUpdate = { id, update };
    return {
      _id: id,
      fullName: "New Name",
      email: "person@example.com",
      phone: "+15557654321",
      role: "User",
      emailVerified: true,
      verifiedVia: "Email",
      verifiedAt: new Date(),
      accountStatus: "active",
    };
  };
  t.after(() => {
    User.exists = originalExists;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  });

  const user = await updateUserProfile(
    {
      _id: userId,
      fullName: "Old Name",
      email: "person@example.com",
      phone: "+15551234567",
      emailVerified: true,
      verifiedVia: "Email",
    },
    { fullName: "New Name", phone: "+1 (555) 765-4321" },
  );

  assert.equal(capturedUpdate.update.$set.fullName, "New Name");
  assert.equal(capturedUpdate.update.$set.phone, "+15557654321");
  assert.equal("emailVerified" in capturedUpdate.update.$set, false);
  assert.equal("verifiedVia" in capturedUpdate.update.$set, false);
  assert.equal(user.emailVerified, true);
  assert.equal(user.phone, "+15557654321");
});
