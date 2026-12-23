import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const VERIFICATION_TOKEN_TTL = "30m";

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
  };
}

export function signAuthToken(user) {
  return jwt.sign({ role: user.role }, env.jwtSecret, {
    subject: String(user._id),
    expiresIn: `${env.authTokenTtlDays}d`,
  });
}

export function signVerificationToken(user) {
  return jwt.sign({ tokenUse: "otp-verification" }, env.jwtSecret, {
    subject: String(user._id),
    expiresIn: VERIFICATION_TOKEN_TTL,
  });
}

export function verifyAuthToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);

  if (
    typeof payload.sub !== "string" ||
    (payload.tokenUse !== undefined && payload.tokenUse !== "access")
  ) {
    throw new Error("Token is not an access token.");
  }

  return payload;
}

export function verifyOtpToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);

  if (typeof payload.sub !== "string" || payload.tokenUse !== "otp-verification") {
    throw new Error("Token is not an OTP verification token.");
  }

  return { id: payload.sub };
}

export function setAuthCookie(res, token) {
  res.cookie(env.authCookieName, token, {
    ...getCookieOptions(),
    maxAge: env.authTokenTtlDays * DAY_IN_MS,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.authCookieName, getCookieOptions());
}

export function getBearerToken(req) {
  const authorization = req.headers.authorization;
  if (typeof authorization !== "string") return null;

  const parts = authorization.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) return null;

  return parts[1];
}

export function getTokenFromRequest(req) {
  const bearerToken = getBearerToken(req);
  if (bearerToken) return bearerToken;

  return req.cookies?.[env.authCookieName] ?? null;
}
