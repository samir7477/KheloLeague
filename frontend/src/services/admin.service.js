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

export function getAdminStats() {
  return apiRequest("/admin/stats", {
    method: "GET",
    cache: "no-store",
  });
}

export function getAdminEvents(params = {}) {
  return apiRequest(`/admin/events${toQueryString(params)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function updateAdminEventPublishingStatus(eventId, publishingStatus) {
  return apiRequest(
    `/admin/events/${encodeURIComponent(eventId)}/publishing-status`,
    {
      method: "PATCH",
      body: { publishingStatus },
    },
  );
}

export function deleteAdminEvent(eventId) {
  return apiRequest(`/admin/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
  });
}

export function getAdminUsers(params = {}) {
  return apiRequest(`/admin/users${toQueryString(params)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function updateAdminUser(userId, payload) {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function getAdminReports(params = {}) {
  return apiRequest(`/admin/reports${toQueryString(params)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function updateAdminReport(reportId, status) {
  return apiRequest(`/admin/reports/${encodeURIComponent(reportId)}`, {
    method: "PATCH",
    body: { status },
  });
}
