import {
  loginUser,
  registerUser,
  removeUserProfileImage,
  updateUserProfile,
  updateUserProfileImage,
} from "../services/auth.service.js";
import {
  getVerificationStatus,
  issueOtp,
  verifyOtp,
} from "../services/otp.service.js";
import { maskEmail } from "../utils/otp-security.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { clearAuthCookie, setAuthCookie } from "../utils/auth-token.js";
import { toPublicUser } from "../utils/public-user.js";

function verificationPayload({ user, verificationToken, delivery }) {
  return {
    success: true,
    verificationToken,
    email: user.email ? maskEmail(user.email) : null,
    delivery,
  };
}

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body);
  const payload = verificationPayload(result);

  res.status(result.resumed ? 200 : 201).json({
    ...payload,
    message: result.resumed
      ? "Verification session resumed. Check your email for a new verification code."
      : "Account created. Check your email for a verification code to activate your account.",
  });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Logged in successfully.",
    user,
  });
});

export function logout(req, res) {
  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
}

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    user: toPublicUser(req.user),
  });
}

export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user, req.body);

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user,
  });
});

export const uploadProfileImage = asyncHandler(async (req, res) => {
  const user = await updateUserProfileImage(
    req.user,
    req.body,
    req.headers["content-type"],
  );

  res.status(200).json({
    success: true,
    message: "Profile picture updated successfully.",
    user,
    url: user.profileImageUrl,
  });
});

export const removeProfileImage = asyncHandler(async (req, res) => {
  const user = await removeUserProfileImage(req.user);

  res.status(200).json({
    success: true,
    message: "Profile picture removed successfully.",
    user,
  });
});

export const sendOtp = asyncHandler(async (req, res) => {
  const status = await getVerificationStatus(req.user.id);
  if (status.complete) {
    res.status(200).json({
      success: true,
      message: "Your account is already verified.",
      ...status,
    });
    return;
  }

  const result = await issueOtp(req.user.id);
  res.status(200).json({
    success: true,
    message: "Verification code sent to your email.",
    resendAfter: result.resendAfter,
  });
});

export const resendOtp = asyncHandler(async (req, res) => {
  const result = await issueOtp(req.user.id);

  res.status(200).json({
    success: true,
    message: "Verification code sent to your email.",
    resendAfter: result.resendAfter,
  });
});

export const verifyOtpController = asyncHandler(async (req, res) => {
  const status = await verifyOtp(req.user.id, req.body?.otp);

  res.status(200).json({
    success: true,
    message: "Your account is verified.",
    ...status,
  });
});

export const verificationStatus = asyncHandler(async (req, res) => {
  const status = await getVerificationStatus(req.user.id);

  res.status(200).json({
    success: true,
    ...status,
  });
});
