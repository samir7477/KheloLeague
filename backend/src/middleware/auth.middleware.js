import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  getBearerToken,
  getTokenFromRequest,
  verifyAuthToken,
  verifyOtpToken,
} from "../utils/auth-token.js";

/**
 * Verifies the access JWT from the httpOnly cookie (or Bearer header) and
 * loads the current user onto req.user.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const token = getTokenFromRequest(req);

  if (!token) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw new ApiError(401, "Your session is invalid or has expired. Please log in again.");
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, "Your account no longer exists. Please log in again.");
  }

  if (user.accountStatus === "suspended") {
    throw new ApiError(403, "This account is suspended. Contact support for help.");
  }

  if (user.accountStatus && user.accountStatus !== "active") {
    throw new ApiError(403, "Verify your email address before continuing.");
  }

  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = getTokenFromRequest(req);
  if (!token) {
    next();
    return;
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    next();
    return;
  }

  let user;
  try {
    user = await User.findById(payload.sub);
  } catch {
    next();
    return;
  }

  if (!user) {
    next();
    return;
  }

  if (user.accountStatus === "suspended") {
    next();
    return;
  }

  if (user.accountStatus && user.accountStatus !== "active") {
    next();
    return;
  }

  req.user = user;
  next();
});

/**
 * Accepts only the short-lived verification token returned by registration.
 * It is never accepted as a normal access token.
 */
export const requireOtpVerification = asyncHandler(async (req, res, next) => {
  const token = getBearerToken(req);

  if (!token) {
    throw new ApiError(401, "Continue from your registration verification page.");
  }

  try {
    req.user = verifyOtpToken(token);
  } catch {
    throw new ApiError(401, "Your verification session expired. Please register again.");
  }

  next();
});

/**
 * Restricts a route to the given roles. Use after `protect`.
 * Example: router.post("/", protect, authorize(USER_ROLES.ADMIN), handler)
 */
export function authorize(...allowedRoles) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required. Please log in."));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, "You do not have permission to perform this action."),
      );
    }

    next();
  };
}
