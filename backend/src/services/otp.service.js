import mongoose from "mongoose";
import OTPChallenge from "../models/OTPChallenge.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import {
  canActivateAccount,
  evaluateOtpChallenge,
  generateOtp,
  getOtpSettings,
  hashOtp,
  maskEmail,
} from "../utils/otp-security.js";
import { sendVerificationEmail } from "./otp-delivery.service.js";

const EMAIL_CHANNEL = "email";

function otpError(message, statusCode, extra = {}) {
  const error = new ApiError(statusCode, message);
  Object.assign(error, extra);
  return error;
}

function getChallengeFilter(userId) {
  return { userId, channel: EMAIL_CHANNEL, purpose: "signup" };
}

function emptyStatus() {
  return {
    email: null,
    emailVerified: false,
    complete: false,
    accountStatus: "pending",
    expiresInMinutes: getOtpSettings().expiryMinutes,
    resendAfter: null,
    expiresAt: null,
  };
}

export async function getVerificationStatus(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    return emptyStatus();
  }

  const user = await User.findById(userId).select("email emailVerified accountStatus");
  if (!user) {
    return emptyStatus();
  }

  const challenge = await OTPChallenge.findOne(getChallengeFilter(user._id))
    .select("resendAfter expiresAt verifiedAt")
    .lean();
  const emailVerified = user.emailVerified === true;

  return {
    email: user.email ? maskEmail(user.email) : null,
    emailVerified,
    complete:
      user.accountStatus === "active" && canActivateAccount(emailVerified),
    accountStatus: user.accountStatus || "active",
    expiresInMinutes: getOtpSettings().expiryMinutes,
    resendAfter: challenge?.resendAfter || null,
    expiresAt: challenge?.expiresAt || null,
  };
}

async function activateEmailAccount(userId) {
  const now = new Date();
  const activated = await User.updateOne(
    { _id: userId, accountStatus: "pending" },
    {
      $set: {
        emailVerified: true,
        accountStatus: "active",
        verifiedVia: "Email",
        verifiedAt: now,
      },
    },
  );

  if (activated.matchedCount === 1) return;

  const current = await User.findById(userId).select("accountStatus emailVerified");
  if (current?.accountStatus === "active" && current.emailVerified === true) {
    return;
  }

  throw otpError("This verification session is no longer available.", 410);
}

export async function issueOtp(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    throw otpError("This verification session is no longer available.", 410);
  }

  const user = await User.findById(userId).select(
    "fullName email emailVerified accountStatus",
  );
  if (!user || user.accountStatus !== "pending") {
    throw otpError("This verification session is no longer available.", 410);
  }
  if (!user.email) {
    throw otpError(
      "This verification session has no email address. Please register again.",
      400,
    );
  }
  if (user.emailVerified) {
    throw otpError("Your email address is already verified.", 409);
  }

  const settings = getOtpSettings();
  const now = new Date();
  const otp = generateOtp();
  const otpHash = hashOtp(user._id, otp);
  const expiresAt = new Date(now.getTime() + settings.expiryMinutes * 60_000);
  const resendAfter = new Date(now.getTime() + settings.resendSeconds * 1000);
  const challengeFilter = getChallengeFilter(user._id);
  const updateFilter = {
    ...challengeFilter,
    resendAfter: { $lte: now },
  };

  let challenge;
  try {
    challenge = await OTPChallenge.findOneAndUpdate(
      updateFilter,
      {
        $set: {
          otpHash,
          expiresAt,
          resendAfter,
          attempts: 0,
          verifiedAt: null,
        },
        $setOnInsert: {
          userId: user._id,
          channel: EMAIL_CHANNEL,
          purpose: "signup",
          createdAt: now,
        },
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  if (!challenge || challenge.otpHash !== otpHash) {
    const current = await OTPChallenge.findOne(challengeFilter).select(
      "resendAfter verifiedAt",
    );
    const seconds = current?.resendAfter
      ? Math.max(1, Math.ceil((current.resendAfter.getTime() - Date.now()) / 1000))
      : settings.resendSeconds;
    throw otpError(
      `Please wait ${seconds} seconds before requesting another code.`,
      429,
      { retryAfterSeconds: seconds },
    );
  }

  try {
    await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      code: otp,
      expiryMinutes: settings.expiryMinutes,
    });
  } catch (error) {
    await OTPChallenge.updateOne(
      { _id: challenge._id, otpHash, verifiedAt: null },
      { $set: { otpHash: null, expiresAt: now, resendAfter: now } },
    );

    const providerNotConfigured = error.code === "OTP_PROVIDER_NOT_CONFIGURED";
    console.error(
      "OTP delivery failed:",
      providerNotConfigured ? "provider-not-configured" : "provider-error",
    );

    if (providerNotConfigured) {
      throw otpError(
        "Email verification is not configured on the server. Please contact support.",
        503,
      );
    }
    throw otpError(
      "We could not deliver a verification email. Please try again later.",
      502,
    );
  }

  return { resendAfter };
}

export async function startOtpVerification(user) {
  try {
    await issueOtp(user._id);
    return {
      delivered: true,
      reason: null,
      message: null,
      failedChannels: [],
    };
  } catch (error) {
    if (!error.statusCode) throw error;

    const reason =
      error.statusCode === 429
        ? "cooldown"
        : error.statusCode === 503
          ? "not_configured"
          : "failed";
    return {
      delivered: false,
      reason,
      message: error.message,
      failedChannels: reason === "cooldown" ? [] : ["email"],
    };
  }
}

export async function verifyOtp(userId, rawOtp) {
  if (!mongoose.isValidObjectId(userId)) {
    throw otpError("This verification session is no longer available.", 410);
  }

  const settings = getOtpSettings();
  const otp =
    typeof rawOtp === "string"
      ? rawOtp.trim()
      : typeof rawOtp === "number"
        ? String(rawOtp)
        : "";
  const user = await User.findById(userId).select(
    "email emailVerified accountStatus",
  );
  if (!user || user.accountStatus !== "pending") {
    throw otpError("This verification session is no longer available.", 410);
  }
  if (!user.email) {
    throw otpError(
      "This verification session has no email address. Please register again.",
      400,
    );
  }
  if (user.emailVerified) {
    throw otpError("Your email address is already verified.", 409);
  }

  const challengeFilter = getChallengeFilter(user._id);
  for (let retry = 0; retry < 5; retry += 1) {
    const challenge = await OTPChallenge.findOne(challengeFilter);
    const now = new Date();
    const evaluation = evaluateOtpChallenge(
      challenge,
      user._id,
      otp,
      now,
      settings.maxAttempts,
    );

    if (evaluation.status === "unavailable") {
      throw otpError("The code is invalid or expired. Request a new one.", 410);
    }
    if (evaluation.status === "used") {
      throw otpError("This code has already been used.", 409);
    }
    if (evaluation.status === "expired") {
      throw otpError("This code has expired. Request a new one.", 410);
    }
    if (evaluation.status === "exhausted") {
      throw otpError(
        "Too many incorrect attempts. Request a new code after the resend cooldown.",
        429,
      );
    }

    if (evaluation.status === "valid") {
      const verified = await OTPChallenge.findOneAndUpdate(
        {
          _id: challenge._id,
          attempts: challenge.attempts,
          otpHash: challenge.otpHash,
          verifiedAt: null,
          expiresAt: { $gt: now },
        },
        { $set: { verifiedAt: now, otpHash: null } },
        { returnDocument: "after" },
      );
      if (!verified) continue;
      await activateEmailAccount(user._id);
      return getVerificationStatus(user._id);
    }

    const attempt = await OTPChallenge.updateOne(
      {
        _id: challenge._id,
        attempts: challenge.attempts,
        otpHash: challenge.otpHash,
        verifiedAt: null,
        expiresAt: { $gt: now },
      },
      { $inc: { attempts: 1 } },
    );
    if (attempt.modifiedCount !== 1) continue;
    if (challenge.attempts + 1 >= settings.maxAttempts) {
      throw otpError(
        "Too many incorrect attempts. Request a new code after the resend cooldown.",
        429,
      );
    }
    throw otpError("That verification code is incorrect.", 400);
  }

  throw otpError("This code was just used or changed. Please try again.", 409);
}
