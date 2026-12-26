import {
  sanitizeMultilineText,
  sanitizeSingleLineText,
} from "./sanitize-text.js";

export const EVENT_MUTABLE_FIELDS = Object.freeze([
  "title",
  "description",
  "eventDate",
  "startTime",
  "venueName",
  "villageTownCity",
  "district",
  "state",
  "posterUrl",
  "posterPublicId",
  "mapLocation",
  "entryFee",
  "organiserName",
  "contactNumber",
]);

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const CONTACT_PATTERN = /^\+?[0-9\s().-]+$/;
const POSTER_HOST = "res.cloudinary.com";
const POSTER_PUBLIC_ID_PATTERN = /^khelo-league\/[A-Za-z0-9_-]{1,240}$/;
const POSTER_URL_EXTENSION_PATTERN = /^\.(?:jpe?g|png)$/i;

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function readString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function requiredText(value, label, min, max, errors, field, options = {}) {
  const text = options.multiline
    ? sanitizeMultilineText(value)
    : sanitizeSingleLineText(value);
  if (!text) {
    errors[field] = `${label} is required.`;
    return null;
  }
  if (text.length < min) {
    errors[field] = `${label} must be at least ${min} characters.`;
    return null;
  }
  if (text.length > max) {
    errors[field] = `${label} must be ${max} characters or fewer.`;
    return null;
  }
  return text;
}

function parseEventDate(value, errors) {
  let parsed;

  if (value instanceof Date) {
    parsed = new Date(value.getTime());
  } else if (typeof value === "string" && value.trim()) {
    const raw = value.trim();

    if (DATE_ONLY_PATTERN.test(raw)) {
      const [year, month, day] = raw.split("-").map(Number);
      parsed = new Date(Date.UTC(year, month - 1, day));
      if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
      ) {
        errors.eventDate = "Enter a valid event date.";
        return null;
      }
    } else {
      parsed = new Date(raw);
    }
  } else {
    errors.eventDate = "Event date is required.";
    return null;
  }

  if (!parsed || Number.isNaN(parsed.getTime())) {
    errors.eventDate = "Enter a valid event date.";
    return null;
  }

  return parsed;
}

function parseStartTime(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.startTime = "Start time must be text in HH:mm (24-hour) format.";
    return null;
  }

  const valueText = value.trim();
  if (!valueText) return null;
  if (!TIME_PATTERN.test(valueText)) {
    errors.startTime = "Enter start time in HH:mm (24-hour) format.";
    return null;
  }
  return valueText;
}

function parseCloudinaryPosterAssetPath(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.hostname !== POSTER_HOST || parsed.port) return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.search || parsed.hash) return null;

  let pathname;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }

  if (!pathname || pathname.includes("\0")) return null;

  const marker = "/image/upload/";
  const markerIndex = pathname.indexOf(marker);
  if (markerIndex === -1) return null;

  let assetPath = pathname.slice(markerIndex + marker.length);
  if (!assetPath || assetPath.includes("/image/upload/")) return null;

  // Cloudinary URLs returned by uploads may include a version segment.
  assetPath = assetPath.replace(/^v\d+\//, "");
  return assetPath || null;
}

function parseCloudinaryPosterUrl(value, publicId) {
  const assetPath = parseCloudinaryPosterAssetPath(value);
  if (!assetPath) return false;

  if (assetPath === publicId) return true;
  if (!assetPath.startsWith(`${publicId}.`)) return false;

  const extension = assetPath.slice(publicId.length);
  return POSTER_URL_EXTENSION_PATTERN.test(extension);
}

function parsePosterFields(body, values, errors, options = {}) {
  let posterUrl = null;
  let posterPublicId = null;

  if (body.posterUrl !== undefined && body.posterUrl !== null) {
    if (typeof body.posterUrl !== "string") {
      errors.posterUrl = "Enter a valid poster URL.";
    } else {
      posterUrl = body.posterUrl.trim() || null;
    }
  }

  if (body.posterPublicId !== undefined && body.posterPublicId !== null) {
    if (typeof body.posterPublicId !== "string") {
      errors.posterPublicId = "Enter a valid poster reference.";
    } else {
      posterPublicId = body.posterPublicId.trim() || null;
    }
  }

  values.posterUrl = posterUrl;
  values.posterPublicId = posterPublicId;

  if (errors.posterUrl || errors.posterPublicId) return;

  if (posterUrl && posterUrl.length > 2048) {
    errors.posterUrl = "Poster URL must be 2048 characters or fewer.";
    values.posterUrl = null;
    return;
  }

  const existingPosterUrl =
    typeof options.existingPosterUrl === "string" &&
    options.existingPosterUrl.trim()
      ? options.existingPosterUrl.trim()
      : null;
  const existingPosterPublicId =
    typeof options.existingPosterPublicId === "string" &&
    options.existingPosterPublicId.trim()
      ? options.existingPosterPublicId.trim()
      : null;

  // Legacy local paths and older Cloudinary references on existing events stay
  // editable when the client resends the same stored URL. A different poster
  // reference still has to pass the strict uploaded-poster checks below.
  if (existingPosterUrl && posterUrl === existingPosterUrl) {
    if (posterPublicId && posterPublicId !== existingPosterPublicId) {
      errors.posterPublicId = "Poster reference must match the existing poster.";
      values.posterPublicId = null;
    }
    return;
  }

  if (!posterUrl) {
    if (posterPublicId) {
      errors.posterPublicId =
        "Poster URL is required when updating the poster reference.";
      values.posterPublicId = null;
    }
    return;
  }

  const assetPath = parseCloudinaryPosterAssetPath(posterUrl);
  if (
    !assetPath ||
    !POSTER_URL_EXTENSION_PATTERN.test(
      assetPath.slice(assetPath.lastIndexOf(".")),
    )
  ) {
    errors.posterUrl =
      "Poster URL must be a valid https Cloudinary image URL from an uploaded poster.";
    values.posterUrl = null;
    values.posterPublicId = null;
    return;
  }

  if (!posterPublicId) {
    errors.posterPublicId =
      "Upload the poster and include its poster reference before saving.";
    values.posterUrl = null;
    return;
  }

  if (
    posterPublicId.length > 255 ||
    !POSTER_PUBLIC_ID_PATTERN.test(posterPublicId)
  ) {
    errors.posterPublicId = "Enter a valid poster reference.";
    values.posterPublicId = null;
    return;
  }

  if (!parseCloudinaryPosterUrl(posterUrl, posterPublicId)) {
    errors.posterPublicId =
      "Poster reference must match the uploaded https poster URL.";
    values.posterPublicId = null;
  }
}

function parseMapLocation(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.mapLocation = "Map location must be text.";
    return null;
  }

  const raw = sanitizeSingleLineText(value);
  if (!raw) return null;
  if (raw.length > 500) {
    errors.mapLocation = "Map location must be 500 characters or fewer.";
    return null;
  }
  return raw;
}

function parseEntryFee(value, errors) {
  if (value === undefined || value === null) return null;

  let parsed;
  if (typeof value === "number") {
    parsed = value;
  } else if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return null;
    if (!/^-?\d+(\.\d+)?$/.test(raw)) {
      errors.entryFee = "Entry fee must be a valid number.";
      return null;
    }
    parsed = Number(raw);
  } else {
    errors.entryFee = "Entry fee must be a valid number.";
    return null;
  }

  if (!Number.isFinite(parsed)) {
    errors.entryFee = "Entry fee must be a valid number.";
    return null;
  }
  if (parsed < 0) {
    errors.entryFee = "Entry fee cannot be negative.";
    return null;
  }
  if (parsed > 100000000) {
    errors.entryFee = "Entry fee is too large.";
    return null;
  }
  return parsed;
}

function parseContactNumber(value, errors) {
  const text = sanitizeSingleLineText(value);
  if (!text) {
    errors.contactNumber = "Contact number is required.";
    return null;
  }
  if (text.length > 20) {
    errors.contactNumber = "Contact number must be 20 characters or fewer.";
    return null;
  }
  if (!CONTACT_PATTERN.test(text)) {
    errors.contactNumber = "Enter a valid contact number.";
    return null;
  }

  const digits = text.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    errors.contactNumber = "Enter a valid contact number.";
    return null;
  }
  return text;
}

function validateEventFields(body, options = {}) {
  const values = {};
  const errors = {};

  values.title = requiredText(body.title, "Title", 3, 120, errors, "title");
  values.description = requiredText(
    body.description,
    "Description",
    5,
    5000,
    errors,
    "description",
    { multiline: true },
  );
  values.eventDate = parseEventDate(body.eventDate, errors);
  values.startTime = parseStartTime(body.startTime, errors);
  values.venueName = requiredText(
    body.venueName,
    "Venue name",
    2,
    150,
    errors,
    "venueName",
  );
  values.villageTownCity = requiredText(
    body.villageTownCity,
    "Village, town, or city",
    2,
    120,
    errors,
    "villageTownCity",
  );
  values.district = requiredText(body.district, "District", 2, 120, errors, "district");
  values.state = requiredText(body.state, "State", 2, 120, errors, "state");
  parsePosterFields(body, values, errors, options);
  values.mapLocation = parseMapLocation(body.mapLocation, errors);
  values.entryFee = parseEntryFee(body.entryFee, errors);
  values.organiserName = requiredText(
    body.organiserName,
    "Organiser name",
    2,
    120,
    errors,
    "organiserName",
  );
  values.contactNumber = parseContactNumber(body.contactNumber, errors);

  return { values, errors };
}

function invalidBodyResult() {
  return {
    values: {},
    errors: { _form: "Request body must be a JSON object." },
  };
}

export function validateEventInput(body = {}) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return invalidBodyResult();
  }
  return validateEventFields(body);
}

export function validateEventUpdateInput(body = {}, options = {}) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return invalidBodyResult();
  }

  const partialBody = {};
  let editableFieldCount = 0;

  for (const field of EVENT_MUTABLE_FIELDS) {
    if (!hasOwn(body, field)) continue;
    editableFieldCount += 1;
    partialBody[field] = body[field];
  }

  if (editableFieldCount === 0) {
    return {
      values: {},
      errors: { _form: "Provide at least one editable event field to update." },
    };
  }

  const { values, errors: allErrors } = validateEventFields(
    partialBody,
    options,
  );
  const errors = {};

  for (const field of EVENT_MUTABLE_FIELDS) {
    if (!hasOwn(partialBody, field)) continue;
    if (allErrors[field]) errors[field] = allErrors[field];
  }

  const updateValues = {};
  for (const field of EVENT_MUTABLE_FIELDS) {
    if (!hasOwn(partialBody, field) || errors[field]) continue;
    updateValues[field] = values[field];
  }

  if (
    hasOwn(partialBody, "posterPublicId") &&
    !hasOwn(partialBody, "posterUrl")
  ) {
    errors.posterPublicId =
      "Poster URL is required when updating the poster reference.";
    delete updateValues.posterPublicId;
  }

  if (Object.keys(errors).length > 0) {
    return { values: {}, errors };
  }

  return { values: updateValues, errors };
}
