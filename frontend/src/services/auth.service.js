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
