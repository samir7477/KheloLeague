const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (/^(https?:)?\/\//i.test(url) || url.startsWith("data:")) return url;

  if (url.startsWith("/")) {
    try {
      return `${new URL(API_URL).origin}${url}`;
    } catch {
      return url;
    }
  }

  return url;
}

export function toDateInputValue(value) {
  if (!value) return "";

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (DATE_ONLY_PATTERN.test(trimmed)) return trimmed;
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

export function formatTimeLabel(time) {
  if (!time || typeof time !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${minutes} ${period}`;
}

export function formatEntryFee(value) {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  if (amount === 0) return "Free entry";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function formatSubmittedDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function getEventLocationLabel(event) {
  if (!event) return "";
  const cityState = [event.villageTownCity, event.district, event.state]
    .filter(Boolean)
    .join(", ");
  return [event.venueName, cityState].filter(Boolean).join(" · ");
}
