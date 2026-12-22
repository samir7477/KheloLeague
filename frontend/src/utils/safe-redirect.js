/**
 * Returns an internal path from the `next` query parameter, or the
 * fallback when it is missing, external, or points back at auth pages.
 */
export function getSafeRedirectPath(search = "", fallback = "/") {
  const next = new URLSearchParams(search).get("next");

  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }

  if (next.startsWith("/login") || next.startsWith("/signup")) {
    return fallback;
  }

  return next;
}
