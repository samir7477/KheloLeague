import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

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

export function verifyAuthToken(token) {
  return jwt.verify(token, env.jwtSecret);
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

export function getTokenFromRequest(req) {
  const authorizationHeader = req.headers.authorization;

  if (authorizationHeader?.startsWith("Bearer ")) {
    const bearerToken = authorizationHeader.slice(7).trim();
    if (bearerToken) return bearerToken;
  }

  return req.cookies?.[env.authCookieName] ?? null;
}
