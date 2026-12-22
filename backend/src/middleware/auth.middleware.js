import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getTokenFromRequest, verifyAuthToken } from "../utils/auth-token.js";

/**
 * Verifies the JWT from the httpOnly cookie (or Bearer header) and loads
 * the current user onto req.user.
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

  req.user = user;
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
