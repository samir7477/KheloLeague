import { apiRequest } from "./api";

export function registerUser(payload) {
  return apiRequest("/auth/register", { method: "POST", body: payload });
}

export function loginUser(payload) {
  return apiRequest("/auth/login", { method: "POST", body: payload });
}

export function logoutUser() {
  return apiRequest("/auth/logout", { method: "POST" });
}

export function getCurrentUser() {
  return apiRequest("/auth/me", { method: "GET", cache: "no-store" });
}

export function updateCurrentUser(payload) {
  return apiRequest("/auth/me", { method: "PATCH", body: payload });
}

export function uploadProfileImage(file) {
  return apiRequest("/auth/me/profile-image", {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
}

export function removeProfileImage() {
  return apiRequest("/auth/me/profile-image", { method: "DELETE" });
}

export function getVerificationStatus(token) {
  return apiRequest("/auth/verification-status", {
    method: "GET",
    cache: "no-store",
    token,
  });
}

export function resendVerificationOtp(token) {
  return apiRequest("/auth/resend-otp", { method: "POST", token });
}

export function verifyOtpCode(payload, token) {
  return apiRequest("/auth/verify-otp", { method: "POST", body: payload, token });
}
