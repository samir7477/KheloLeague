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
const POSTER_PROTOCOLS = new Set(["http:", "https:"]);
const POSTER_PUBLIC_ID_PATTERN = /^khelo-league\/[A-Za-z0-9_-]{1,240}$/;

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function readString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function requiredText(value, label, min, max, errors, field) {
  const text = readString(value);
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

function parsePosterUrl(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.posterUrl = "Enter a valid poster URL.";
    return null;
  }

  const raw = value.trim();
  if (!raw) return null;
  if (raw.length > 2048) {
    errors.posterUrl = "Poster URL must be 2048 characters or fewer.";
    return null;
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }

  try {
    const parsed = new URL(raw);
    if (!POSTER_PROTOCOLS.has(parsed.protocol)) {
      errors.posterUrl = "Poster URL must start with http:// or https://.";
      return null;
    }
  } catch {
    errors.posterUrl = "Enter a valid poster URL starting with http:// or https://.";
    return null;
  }

  return raw;
}

function parsePosterPublicId(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.posterPublicId = "Enter a valid poster reference.";
    return null;
  }

  const raw = value.trim();
  if (!raw) return null;
  if (raw.length > 255 || !POSTER_PUBLIC_ID_PATTERN.test(raw)) {
    errors.posterPublicId = "Enter a valid poster reference.";
    return null;
  }
  return raw;
}

function posterReferenceMatchesUrl(posterUrl, publicId) {
  if (!posterUrl || !publicId) return false;
  try {
    const parsed = new URL(posterUrl);
    if (parsed.protocol !== "https:") return false;
    const pathname = decodeURIComponent(parsed.pathname);
    return (
      pathname.endsWith(`/${publicId}`) || pathname.includes(`/${publicId}.`)
    );
  } catch {
    return false;
  }
}

function parseMapLocation(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.mapLocation = "Map location must be text.";
    return null;
  }

  const raw = value.trim();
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
  const text = readString(value);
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

function validateEventFields(body) {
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
  values.posterUrl = parsePosterUrl(body.posterUrl, errors);
  values.posterPublicId = parsePosterPublicId(body.posterPublicId, errors);
  if (
    values.posterPublicId &&
    (!values.posterUrl ||
      !posterReferenceMatchesUrl(values.posterUrl, values.posterPublicId))
  ) {
    errors.posterPublicId =
      "Poster reference must match the uploaded HTTPS poster URL.";
    values.posterPublicId = null;
  }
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

export function validateEventUpdateInput(body = {}) {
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

  const { values, errors: allErrors } = validateEventFields(partialBody);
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
