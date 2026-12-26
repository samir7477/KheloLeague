import { apiRequest } from "./api";

function toQueryString(params = {}) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (!text) continue;
    searchParams.set(key, text);
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export function getPublishedEvents(params = {}) {
  return apiRequest(`/events${toQueryString(params)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getEventById(eventId) {
  return apiRequest(`/events/${encodeURIComponent(eventId)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getMyEvents(params = {}) {
  return apiRequest(`/events/my-events${toQueryString(params)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function createEvent(payload) {
  return apiRequest("/events", { method: "POST", body: payload });
}

export function updateEvent(eventId, payload) {
  return apiRequest(`/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function deleteEvent(eventId) {
  return apiRequest(`/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
  });
}

export function uploadEventPoster(file) {
  return apiRequest("/events/poster", {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
}

export function reportEvent(eventId, payload) {
  return apiRequest(`/events/${encodeURIComponent(eventId)}/report`, {
    method: "POST",
    body: payload,
  });
}
