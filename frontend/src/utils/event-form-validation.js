const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const CONTACT_PATTERN = /^\+?[0-9\s().-]+$/;

function readString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validateRequiredText(value, label, min, max, errors, field) {
  const text = readString(value);
  if (!text) {
    errors[field] = `${label} is required.`;
    return;
  }
  if (text.length < min) {
    errors[field] = `${label} must be at least ${min} characters.`;
    return;
  }
  if (text.length > max) {
    errors[field] = `${label} must be ${max} characters or fewer.`;
  }
}

function validateEventDate(value, errors) {
  const raw = readString(value);
  if (!raw) {
    errors.eventDate = "Event date is required.";
    return;
  }
  if (!DATE_ONLY_PATTERN.test(raw)) {
    errors.eventDate = "Enter a valid event date.";
    return;
  }

  const [year, month, day] = raw.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    errors.eventDate = "Enter a valid event date.";
  }
}

function validateStartTime(value, errors) {
  const raw = readString(value);
  if (!raw) return;
  if (!TIME_PATTERN.test(raw)) {
    errors.startTime = "Enter start time in HH:mm (24-hour) format.";
  }
}

function validateMapLocation(value, errors) {
  if (typeof value === "string" && value.trim().length > 500) {
    errors.mapLocation = "Map location must be 500 characters or fewer.";
  }
}

function validateEntryFee(value, errors) {
  if (value === undefined || value === null) return;
  const raw = String(value).trim();
  if (!raw) return;

  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    errors.entryFee = "Entry fee must be a valid number.";
    return;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    errors.entryFee = "Entry fee must be a valid number.";
    return;
  }
  if (parsed < 0) {
    errors.entryFee = "Entry fee cannot be negative.";
    return;
  }
  if (parsed > 100000000) {
    errors.entryFee = "Entry fee is too large.";
  }
}

function validateContactNumber(value, errors) {
  const text = readString(value);
  if (!text) {
    errors.contactNumber = "Contact number is required.";
    return;
  }
  if (text.length > 20) {
    errors.contactNumber = "Contact number must be 20 characters or fewer.";
    return;
  }
  if (!CONTACT_PATTERN.test(text)) {
    errors.contactNumber = "Enter a valid contact number.";
    return;
  }

  const digits = text.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    errors.contactNumber = "Enter a valid contact number.";
  }
}

export function validateEventForm(values) {
  const errors = {};

  validateRequiredText(values.title, "Event title", 3, 120, errors, "title");
  validateRequiredText(
    values.description,
    "Event description",
    5,
    5000,
    errors,
    "description",
  );
  validateEventDate(values.eventDate, errors);
  validateStartTime(values.startTime, errors);
  validateRequiredText(values.venueName, "Venue name", 2, 150, errors, "venueName");
  validateRequiredText(
    values.villageTownCity,
    "Village, town, or city",
    2,
    120,
    errors,
    "villageTownCity",
  );
  validateRequiredText(values.district, "District", 2, 120, errors, "district");
  validateRequiredText(values.state, "State", 2, 120, errors, "state");
  validateMapLocation(values.mapLocation, errors);
  validateEntryFee(values.entryFee, errors);
  validateRequiredText(
    values.organiserName,
    "Organiser name",
    2,
    120,
    errors,
    "organiserName",
  );
  validateContactNumber(values.contactNumber, errors);

  return errors;
}

export function buildEventPayload(values) {
  const mapLocation = readString(values.mapLocation);
  const startTime = readString(values.startTime);
  const entryFeeText = String(values.entryFee ?? "").trim();
  const posterPublicId = readString(values.posterPublicId);

  const payload = {
    title: readString(values.title),
    description: readString(values.description),
    eventDate: readString(values.eventDate),
    startTime: startTime || null,
    venueName: readString(values.venueName),
    villageTownCity: readString(values.villageTownCity),
    district: readString(values.district),
    state: readString(values.state),
    posterUrl: values.posterUrl || null,
    mapLocation: mapLocation || null,
    entryFee: entryFeeText === "" ? null : Number(entryFeeText),
    organiserName: readString(values.organiserName),
    contactNumber: readString(values.contactNumber),
  };

  if (posterPublicId) payload.posterPublicId = posterPublicId;

  return payload;
}

export function getEventFormValuesFromEvent(event = {}) {
  return {
    title: event.title ?? "",
    description: event.description ?? "",
    eventDate: toDateInputValue(event.eventDate),
    startTime: event.startTime ?? "",
    venueName: event.venueName ?? "",
    villageTownCity: event.villageTownCity ?? "",
    district: event.district ?? "",
    state: event.state ?? "",
    posterUrl: event.posterUrl ?? "",
    posterPublicId: event.posterPublicId ?? "",
    mapLocation: event.mapLocation ?? "",
    entryFee:
      event.entryFee === null || event.entryFee === undefined
        ? ""
        : String(event.entryFee),
    organiserName: event.organiserName ?? "",
    contactNumber: event.contactNumber ?? "",
  };
}

// Kept local to avoid a circular import with event-display utilities.
function toDateInputValue(value) {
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

export const EVENT_FORM_FIELDS = Object.freeze([
  "title",
  "description",
  "eventDate",
  "startTime",
  "venueName",
  "villageTownCity",
  "district",
  "state",
  "posterUrl",
  "mapLocation",
  "entryFee",
  "organiserName",
  "contactNumber",
]);
