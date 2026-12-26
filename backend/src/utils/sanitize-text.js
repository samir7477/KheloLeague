/**
 * Removes unsafe control characters while preserving normal text. Output is
 * rendered as plain text by the frontend, so HTML entities are not escaped
 * again here (escaping would double-encode characters in the UI).
 */
const CONTROL_CHARACTERS_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

export function sanitizeSingleLineText(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(CONTROL_CHARACTERS_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeMultilineText(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARACTERS_PATTERN, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
