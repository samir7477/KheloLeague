import { loginUser, registerUser, updateUserProfile } from "../services/auth.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { clearAuthCookie, setAuthCookie } from "../utils/auth-token.js";
import { toPublicUser } from "../utils/public-user.js";

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Account created successfully.",
    user,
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
