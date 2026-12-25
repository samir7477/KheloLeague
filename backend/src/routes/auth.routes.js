import { Router, raw } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import {
  getMe,
  login,
  logout,
  register,
  removeProfileImage,
  resendOtp,
  sendOtp,
  updateMe,
  uploadProfileImage,
  verificationStatus,
  verifyOtpController,
} from "../controllers/auth.controller.js";
import { protect, requireOtpVerification } from "../middleware/auth.middleware.js";

const router = Router();

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.nodeEnv === "test",
    message: { success: false, message },
  });
}

const registrationLimit = createLimiter(
  60 * 60 * 1000,
  5,
  "Too many registration attempts. Please try again later.",
);
const loginLimit = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many sign-in attempts. Please try again later.",
);
const otpGenerationLimit = createLimiter(
  15 * 60 * 1000,
  8,
  "Too many verification code requests. Please try again later.",
);
const otpVerificationLimit = createLimiter(
  15 * 60 * 1000,
  15,
  "Too many verification attempts. Please try again later.",
);

router.post("/register", registrationLimit, register);
router.post("/login", loginLimit, login);
router.post("/logout", logout);
router.get("/me", protect, getMe);
router.patch("/me", protect, updateMe);
router.post(
  "/me/profile-image",
  protect,
  raw({
    type: () => true,
    limit: "2mb",
  }),
  uploadProfileImage,
);
router.delete("/me/profile-image", protect, removeProfileImage);

router.post("/send-otp", requireOtpVerification, otpGenerationLimit, sendOtp);
router.post("/resend-otp", requireOtpVerification, otpGenerationLimit, resendOtp);
router.post("/verify-otp", requireOtpVerification, otpVerificationLimit, verifyOtpController);
router.get("/verification-status", requireOtpVerification, verificationStatus);

export default router;
