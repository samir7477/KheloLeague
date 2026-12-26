import assert from "node:assert/strict";
import test from "node:test";
import {
  validateEventInput,
  validateEventUpdateInput,
} from "../src/utils/event-validation.js";

const validPosterPublicId = "khelo-league/event-poster-valid123";
const validPosterUrl =
  "https://res.cloudinary.com/demo/image/upload/v1/khelo-league/event-poster-valid123.jpg";

const validEvent = {
  title: "Khelo League Summer Cup",
  description: "A community sports tournament for local teams.",
  eventDate: "2027-01-10",
  startTime: "09:30",
  venueName: "Shivaji Ground",
  villageTownCity: "Pune",
  district: "Pune",
  state: "Maharashtra",
  posterUrl: validPosterUrl,
  posterPublicId: validPosterPublicId,
  mapLocation: "https://maps.example.com/shivaji-ground",
  entryFee: 250,
  organiserName: "Pune Sports Club",
  contactNumber: "+91 98765 43210",
};

test("event validation normalizes a complete valid payload", () => {
  const { values, errors } = validateEventInput(validEvent);

  assert.deepEqual(errors, {});
  assert.equal(values.title, validEvent.title);
  assert.equal(values.description, validEvent.description);
  assert.equal(values.eventDate.toISOString(), "2027-01-10T00:00:00.000Z");
  assert.equal(values.startTime, "09:30");
  assert.equal(values.venueName, validEvent.venueName);
  assert.equal(values.villageTownCity, validEvent.villageTownCity);
  assert.equal(values.district, validEvent.district);
  assert.equal(values.state, validEvent.state);
  assert.equal(values.posterUrl, validEvent.posterUrl);
  assert.equal(values.posterPublicId, validEvent.posterPublicId);
  assert.equal(values.mapLocation, validEvent.mapLocation);
  assert.equal(values.entryFee, 250);
  assert.equal(values.organiserName, validEvent.organiserName);
  assert.equal(values.contactNumber, validEvent.contactNumber);
});

test("event validation requires all required fields and allows optional fields to be omitted", () => {
  const { errors } = validateEventInput({});

  for (const field of [
    "title",
    "description",
    "eventDate",
    "venueName",
    "villageTownCity",
    "district",
    "state",
    "organiserName",
    "contactNumber",
  ]) {
    assert.ok(errors[field], `expected a validation error for ${field}`);
  }
  assert.equal(errors.startTime, undefined);
  assert.equal(errors.entryFee, undefined);
  assert.equal(errors.posterUrl, undefined);
  assert.equal(errors.mapLocation, undefined);

  const withoutOptional = validateEventInput({
    ...validEvent,
    posterUrl: undefined,
    posterPublicId: undefined,
    mapLocation: "",
    startTime: "",
    entryFee: undefined,
  });
  assert.deepEqual(withoutOptional.errors, {});
  assert.equal(withoutOptional.values.posterUrl, null);
  assert.equal(withoutOptional.values.posterPublicId, null);
  assert.equal(withoutOptional.values.mapLocation, null);
  assert.equal(withoutOptional.values.startTime, null);
  assert.equal(withoutOptional.values.entryFee, null);

  const freeEntry = validateEventInput({ ...validEvent, entryFee: "0" });
  assert.deepEqual(freeEntry.errors, {});
  assert.equal(freeEntry.values.entryFee, 0);
});

test("event validation rejects invalid field values", () => {
  const { errors } = validateEventInput({
    ...validEvent,
    title: "ab",
    description: "tiny",
    eventDate: "2027-02-30",
    startTime: "25:00",
    posterUrl: "ftp://example.com/poster.jpg",
    mapLocation: 123,
    entryFee: -1,
    contactNumber: "12345",
  });

  assert.match(errors.title, /at least 3/i);
  assert.match(errors.description, /at least 5/i);
  assert.match(errors.eventDate, /valid event date/i);
  assert.match(errors.startTime, /HH:mm/i);
  assert.match(errors.posterUrl, /http/i);
  assert.match(errors.mapLocation, /text/i);
  assert.match(errors.entryFee, /negative/i);
  assert.match(errors.contactNumber, /valid contact/i);

  const blankOptional = validateEventInput({
    ...validEvent,
    startTime: "",
    entryFee: "",
  });
  assert.deepEqual(blankOptional.errors, {});
  assert.equal(blankOptional.values.startTime, null);
  assert.equal(blankOptional.values.entryFee, null);

  const badFee = validateEventInput({ ...validEvent, entryFee: "free" });
  assert.match(badFee.errors.entryFee, /number/i);

  const badProtocol = validateEventInput({
    ...validEvent,
    posterUrl: "javascript:alert(1)",
  });
  assert.match(badProtocol.errors.posterUrl, /http/i);
});

test("event validation only accepts managed poster references that match the URL", () => {
  const posterUrl =
    "https://res.cloudinary.com/demo/image/upload/v1/khelo-league/event-poster-123.jpg";
  const posterPublicId = "khelo-league/event-poster-123";

  const valid = validateEventInput({
    ...validEvent,
    posterUrl,
    posterPublicId,
  });
  assert.deepEqual(valid.errors, {});
  assert.equal(valid.values.posterPublicId, posterPublicId);

  const update = validateEventUpdateInput({ posterUrl, posterPublicId });
  assert.deepEqual(update.errors, {});
  assert.equal(update.values.posterPublicId, posterPublicId);

  const mismatched = validateEventInput({
    ...validEvent,
    posterUrl,
    posterPublicId: "khelo-league/event-poster-12",
  });
  assert.match(mismatched.errors.posterPublicId, /match/i);

  const withoutUrl = validateEventUpdateInput({ posterPublicId });
  assert.match(withoutUrl.errors.posterPublicId, /Poster URL is required/i);

  const wrongFolder = validateEventInput({
    ...validEvent,
    posterUrl,
    posterPublicId: "other-folder/event-poster-123",
  });
  assert.match(wrongFolder.errors.posterPublicId, /valid poster reference/i);

  for (const [url, expectedField] of [
    ["https://example.com/poster.jpg", "posterUrl"],
    ["http://res.cloudinary.com/demo/image/upload/v1/khelo-league/event-poster-123.jpg", "posterUrl"],
    ["/uploads/events/legacy.png", "posterUrl"],
    ["../uploads/events/legacy.png", "posterUrl"],
    ["//res.cloudinary.com/demo/image/upload/v1/khelo-league/event-poster-123.jpg", "posterUrl"],
    ["javascript:alert(1)", "posterUrl"],
    ["https://res.cloudinary.com.evil.example/demo/image/upload/v1/khelo-league/event-poster-123.jpg", "posterUrl"],
    ["https://res.cloudinary.com/demo/image/upload/v1/khelo-league/event-poster-123.webp", "posterUrl"],
  ]) {
    const result = validateEventInput({
      ...validEvent,
      posterUrl: url,
      posterPublicId: posterPublicId,
    });
    assert.ok(result.errors[expectedField], `expected ${url} to be rejected`);
  }

  const withoutReference = validateEventInput({
    ...validEvent,
    posterUrl,
    posterPublicId: undefined,
  });
  assert.match(withoutReference.errors.posterPublicId, /reference/i);

  const referenceWithoutUrl = validateEventInput({
    ...validEvent,
    posterUrl: "",
    posterPublicId,
  });
  assert.match(referenceWithoutUrl.errors.posterPublicId, /Poster URL is required/i);
});

test("event update validation preserves an unchanged existing poster and rejects replacement legacy paths", () => {
  const legacyUrl = "/uploads/events/legacy-local.png";

  const unchangedLegacy = validateEventUpdateInput(
    { title: "Legacy event updated", posterUrl: legacyUrl },
    { existingPosterUrl: legacyUrl, existingPosterPublicId: null },
  );
  assert.deepEqual(unchangedLegacy.errors, {});
  assert.equal(unchangedLegacy.values.posterUrl, legacyUrl);

  const legacyWithReference = validateEventUpdateInput(
    { posterUrl: legacyUrl, posterPublicId: "khelo-league/event-poster-stolen" },
    { existingPosterUrl: legacyUrl, existingPosterPublicId: null },
  );
  assert.match(legacyWithReference.errors.posterPublicId, /match/i);

  const newLegacyPath = validateEventUpdateInput(
    { posterUrl: "/uploads/events/other.png", posterPublicId: validPosterPublicId },
    { existingPosterUrl: legacyUrl, existingPosterPublicId: null },
  );
  assert.ok(newLegacyPath.errors.posterUrl);

  const unchangedCloudinary = validateEventUpdateInput(
    { posterUrl: validPosterUrl },
    {
      existingPosterUrl: validPosterUrl,
      existingPosterPublicId: validPosterPublicId,
    },
  );
  assert.deepEqual(unchangedCloudinary.errors, {});
  assert.equal(unchangedCloudinary.values.posterUrl, validPosterUrl);

  const changedCloudinaryReference = validateEventUpdateInput(
    { posterUrl: validPosterUrl, posterPublicId: "khelo-league/event-poster-other" },
    {
      existingPosterUrl: validPosterUrl,
      existingPosterPublicId: validPosterPublicId,
    },
  );
  assert.match(changedCloudinaryReference.errors.posterPublicId, /match/i);
});

test("event validation ignores forbidden and server-managed fields on create", () => {
  const { values, errors } = validateEventInput({
    ...validEvent,
    eventType: "Tournament",
    category: "Sports",
    endTime: "18:00",
    registrationLink: "https://example.com/register",
    approvalStatus: "approved",
    publishingStatus: "hidden",
    userId: "507f1f77bcf86cd799439011",
  });

  assert.deepEqual(errors, {});
  for (const forbidden of [
    "eventType",
    "category",
    "endTime",
    "registrationLink",
    "approvalStatus",
    "publishingStatus",
    "userId",
  ]) {
    assert.equal(forbidden in values, false, `${forbidden} must not be accepted`);
  }
});

test("event validation strips unsafe control characters and normalizes whitespace", () => {
  const { values, errors } = validateEventInput({
    ...validEvent,
    title: "  Summer\u0000 Cup\u0007  ",
    description: "Line one\u0001\r\n\r\n\r\nLine two  ",
    venueName: "  Shivaji\t Ground  ",
  });

  assert.deepEqual(errors, {});
  assert.equal(values.title, "Summer Cup");
  assert.equal(values.description, "Line one\n\nLine two");
  assert.equal(values.venueName, "Shivaji Ground");
});

test("event update validation only returns provided editable fields", () => {
  const { values, errors } = validateEventUpdateInput({
    title: "Updated title",
    approvalStatus: "approved",
    publishingStatus: "hidden",
    eventType: "Tournament",
  });

  assert.deepEqual(errors, {});
  assert.deepEqual(values, { title: "Updated title" });

  const cleared = validateEventUpdateInput({
    posterUrl: "",
    mapLocation: null,
    startTime: "",
    entryFee: "",
  });
  assert.deepEqual(cleared.errors, {});
  assert.deepEqual(cleared.values, {
    startTime: null,
    posterUrl: null,
    mapLocation: null,
    entryFee: null,
  });

  const invalid = validateEventUpdateInput({ startTime: "9pm" });
  assert.match(invalid.errors.startTime, /HH:mm/i);

  const noEditableFields = validateEventUpdateInput({
    approvalStatus: "approved",
    publishingStatus: "hidden",
    eventType: "Tournament",
  });
  assert.match(noEditableFields.errors._form, /at least one editable/i);
});
