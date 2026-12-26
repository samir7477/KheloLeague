import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "status-test-secret-that-is-never-used-outside-tests-1234567890",
  EVENT_TIMEZONE: "Asia/Kolkata",
});

const {
  EVENT_ENDED_DAYS,
  EVENT_LIFECYCLE_STATUSES,
  getActiveEventDateCutoff,
  getCalendarDateKey,
  getEventLifecycleInfo,
  getEventLifecycleStatus,
  isEventExpired,
} = await import("../src/utils/event-status.js");
const { toPublicEvent } = await import("../src/utils/public-event.js");

const KOLKATA = "Asia/Kolkata";

test("event status follows Upcoming, Event Day, and the exact 3-day Ended window", () => {
  const eventDate = "2027-01-15";
  const at = (iso, timeZone = KOLKATA) =>
    getEventLifecycleStatus(eventDate, new Date(iso), timeZone);

  assert.equal(EVENT_ENDED_DAYS, 3);

  // Before the event date (Asia/Kolkata).
  assert.equal(at("2027-01-14T12:00:00.000Z"), EVENT_LIFECYCLE_STATUSES.UPCOMING);

  // Event day in Asia/Kolkata spans 2027-01-14T18:30Z to 2027-01-15T18:29:59Z.
  assert.equal(at("2027-01-14T18:29:59.000Z"), EVENT_LIFECYCLE_STATUSES.UPCOMING);
  assert.equal(at("2027-01-14T18:30:00.000Z"), EVENT_LIFECYCLE_STATUSES.EVENT_DAY);
  assert.equal(at("2027-01-15T18:29:59.999Z"), EVENT_LIFECYCLE_STATUSES.EVENT_DAY);

  // 16, 17 and 18 January are the 3 complete calendar days shown as Ended.
  assert.equal(at("2027-01-15T18:30:00.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);
  assert.equal(at("2027-01-16T12:00:00.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);
  assert.equal(at("2027-01-17T12:00:00.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);
  assert.equal(at("2027-01-18T18:29:59.999Z"), EVENT_LIFECYCLE_STATUSES.ENDED);

  // 19 January is the 4th calendar day: no longer visible and eligible for deletion.
  assert.equal(at("2027-01-18T18:30:00.000Z"), null);
  assert.equal(at("2027-01-19T12:00:00.000Z"), null);
});

test("event status handles today, tomorrow, yesterday, 3 days ago, and 4 days ago", () => {
  // 15 January 2027 17:30 in Asia/Kolkata.
  const now = new Date("2027-01-15T12:00:00.000Z");
  const statusFor = (date) =>
    getEventLifecycleStatus(date, now, KOLKATA);

  // Event date is today.
  assert.equal(statusFor("2027-01-15"), EVENT_LIFECYCLE_STATUSES.EVENT_DAY);
  // Event date is tomorrow.
  assert.equal(statusFor("2027-01-16"), EVENT_LIFECYCLE_STATUSES.UPCOMING);
  // Event date was yesterday.
  assert.equal(statusFor("2027-01-14"), EVENT_LIFECYCLE_STATUSES.ENDED);
  // Event date was 3 days ago (final Ended day).
  assert.equal(statusFor("2027-01-12"), EVENT_LIFECYCLE_STATUSES.ENDED);
  // Event date was 4 days ago (eligible for automatic deletion).
  assert.equal(statusFor("2027-01-11"), null);
  assert.equal(isEventExpired("2027-01-11", now, KOLKATA), true);
  assert.equal(isEventExpired("2027-01-12", now, KOLKATA), false);
});

test("event status handles month and year boundaries across the full lifecycle", () => {
  const statusAt = (eventDate, nowIso, timeZone = "UTC") =>
    getEventLifecycleStatus(eventDate, new Date(nowIso), timeZone);

  // Month boundary: 31 January -> 1-3 February Ended, 4 February expired.
  assert.equal(statusAt("2027-01-31", "2027-02-01T00:00:00.000Z"), "ended");
  assert.equal(statusAt("2027-01-31", "2027-02-03T23:59:59.000Z"), "ended");
  assert.equal(statusAt("2027-01-31", "2027-02-04T00:00:00.000Z"), null);

  // Month boundary where the 3-day window itself spans January and February.
  assert.equal(statusAt("2027-01-29", "2027-02-01T12:00:00.000Z"), "ended");
  assert.equal(statusAt("2027-01-29", "2027-02-02T00:00:00.000Z"), null);

  // Year boundary: 31 December -> 1-3 January Ended, 4 January expired.
  assert.equal(statusAt("2026-12-31", "2027-01-01T00:00:00.000Z"), "ended");
  assert.equal(statusAt("2026-12-31", "2027-01-03T23:59:59.000Z"), "ended");
  assert.equal(statusAt("2026-12-31", "2027-01-04T00:00:00.000Z"), null);

  // Leap-year event: 29 February -> 1-3 March Ended, 4 March expired.
  assert.equal(statusAt("2028-02-29", "2028-03-01T12:00:00.000Z"), "ended");
  assert.equal(statusAt("2028-02-29", "2028-03-03T23:59:59.000Z"), "ended");
  assert.equal(statusAt("2028-02-29", "2028-03-04T00:00:00.000Z"), null);

  // Non-leap February boundary: 28 February -> 1-3 March Ended, 4 March expired.
  assert.equal(statusAt("2027-02-28", "2027-03-03T12:00:00.000Z"), "ended");
  assert.equal(statusAt("2027-02-28", "2027-03-04T00:00:00.000Z"), null);
});

test("event status uses the configured timezone for today's calendar date", () => {
  const now = new Date("2026-12-24T20:00:00.000Z");
  const eventDate = "2026-12-24";

  assert.equal(
    getEventLifecycleStatus(eventDate, now, "UTC"),
    EVENT_LIFECYCLE_STATUSES.EVENT_DAY,
  );
  assert.equal(
    getEventLifecycleStatus(eventDate, now, "Asia/Kolkata"),
    EVENT_LIFECYCLE_STATUSES.ENDED,
  );
  assert.equal(
    getEventLifecycleStatus(
      eventDate,
      new Date("2026-12-24T02:00:00.000Z"),
      "America/New_York",
    ),
    EVENT_LIFECYCLE_STATUSES.UPCOMING,
  );
  assert.equal(getCalendarDateKey(now, "Asia/Kolkata"), "2026-12-25");
  assert.equal(getCalendarDateKey(now, "UTC"), "2026-12-24");
});

test("expired helper and active cutoff align with the 3-day Ended window", () => {
  // 18 January 2027 23:59:59 IST: still the 3rd Ended day.
  assert.equal(
    isEventExpired("2027-01-15", new Date("2027-01-18T18:29:59.000Z"), KOLKATA),
    false,
  );
  // 19 January 2027 00:00:00 IST: 4th calendar day, expired.
  assert.equal(
    isEventExpired("2027-01-15", new Date("2027-01-18T18:30:00.000Z"), KOLKATA),
    true,
  );

  const info = getEventLifecycleInfo(
    "2027-01-15",
    new Date("2027-01-18T18:30:00.000Z"),
    KOLKATA,
  );
  assert.equal(info.status, null);
  assert.equal(info.daysAfterEvent, 4);
  assert.equal(info.expired, true);

  // 19 January (IST) cutoff is 16 January UTC midnight.
  assert.equal(
    getActiveEventDateCutoff(
      new Date("2027-01-18T18:30:00.000Z"),
      KOLKATA,
    ).toISOString(),
    "2027-01-16T00:00:00.000Z",
  );
  assert.equal(
    getActiveEventDateCutoff(
      new Date("2027-01-18T18:29:59.000Z"),
      KOLKATA,
    ).toISOString(),
    "2027-01-15T00:00:00.000Z",
  );
  // Month/year rollover in the cutoff calculation.
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-05T12:00:00.000Z"), "UTC").toISOString(),
    "2027-01-02T00:00:00.000Z",
  );
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-01T00:00:00.000Z"), "UTC").toISOString(),
    "2026-12-29T00:00:00.000Z",
  );
});

test("invalid or missing event dates stay upcoming and are never deleted", () => {
  const now = new Date("2027-01-31T12:00:00.000Z");

  for (const value of [null, undefined, "", "not-a-date", "2027-02-31"]) {
    assert.equal(getEventLifecycleStatus(value, now, "UTC"), "upcoming");
    assert.equal(isEventExpired(value, now, "UTC"), false);
  }

  assert.equal(
    getEventLifecycleStatus(new Date("2027-02-01T00:00:00.000Z"), now, "UTC"),
    "upcoming",
  );
  assert.equal(isEventExpired(new Date("2027-01-15T00:00:00.000Z"), now, "UTC"), true);
});

test("public event serialization includes lifecycle status without forbidden fields", () => {
  const legacyPendingEvent = {
    _id: "507f1f77bcf86cd799439101",
    userId: "507f1f77bcf86cd799439011",
    title: "Lifecycle Event",
    description: "A test event for serialization.",
    eventDate: new Date("2099-01-01T00:00:00.000Z"),
    startTime: null,
    venueName: "Ground",
    villageTownCity: "Pune",
    district: "Pune",
    state: "Maharashtra",
    posterUrl: null,
    mapLocation: null,
    entryFee: null,
    organiserName: "Organiser",
    contactNumber: "+91 90000 00000",
    approvalStatus: "pending",
    eventType: "forbidden",
    category: "forbidden",
    endTime: "23:59",
    registrationLink: "https://example.com/register",
  };
  const event = toPublicEvent(legacyPendingEvent);

  assert.equal(event.lifecycleStatus, "upcoming");
  assert.equal(event.publishingStatus, "published");
  assert.equal("approvalStatus" in event, false);
  for (const field of ["eventType", "category", "endTime", "registrationLink"]) {
    assert.equal(field in event, false);
  }

  const legacyRejected = toPublicEvent({
    ...legacyPendingEvent,
    approvalStatus: "rejected",
  });
  assert.equal(legacyRejected.publishingStatus, "hidden");

  const explicitlyPublished = toPublicEvent({
    ...legacyPendingEvent,
    approvalStatus: "rejected",
    publishingStatus: "published",
  });
  assert.equal(explicitlyPublished.publishingStatus, "published");
});
