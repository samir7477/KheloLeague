import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "status-test-secret-that-is-never-used-outside-tests-1234567890",
  EVENT_TIMEZONE: "Asia/Kolkata",
});

const {
  EVENT_LIFECYCLE_STATUSES,
  getActiveEventDateCutoff,
  getCalendarDateKey,
  getEventLifecycleInfo,
  getEventLifecycleStatus,
  isEventExpired,
} = await import("../src/utils/event-status.js");
const { toPublicEvent } = await import("../src/utils/public-event.js");

const KOLKATA = "Asia/Kolkata";

test("event status follows Upcoming, Event Day, and the exact 15-day Ended window", () => {
  const eventDate = "2027-01-15";
  const at = (iso, timeZone = KOLKATA) =>
    getEventLifecycleStatus(eventDate, new Date(iso), timeZone);

  // Before the event date (Asia/Kolkata).
  assert.equal(at("2027-01-14T12:00:00.000Z"), EVENT_LIFECYCLE_STATUSES.UPCOMING);

  // Event day in Asia/Kolkata spans 2027-01-14T18:30Z to 2027-01-15T18:29:59Z.
  assert.equal(at("2027-01-14T18:29:59.000Z"), EVENT_LIFECYCLE_STATUSES.UPCOMING);
  assert.equal(at("2027-01-14T18:30:00.000Z"), EVENT_LIFECYCLE_STATUSES.EVENT_DAY);
  assert.equal(at("2027-01-15T18:29:59.999Z"), EVENT_LIFECYCLE_STATUSES.EVENT_DAY);

  // 16 January through 30 January is the 15-day Ended period.
  assert.equal(at("2027-01-15T18:30:00.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);
  assert.equal(at("2027-01-20T12:00:00.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);
  assert.equal(at("2027-01-30T18:29:59.000Z"), EVENT_LIFECYCLE_STATUSES.ENDED);

  // 31 January is day 16: no longer visible as Ended and eligible for deletion.
  assert.equal(at("2027-01-30T18:30:00.000Z"), null);
  assert.equal(at("2027-01-31T12:00:00.000Z"), null);
});

test("event status handles month and year boundaries across the full lifecycle", () => {
  const statusAt = (eventDate, nowIso) =>
    getEventLifecycleStatus(eventDate, new Date(nowIso), "UTC");

  // January -> February with day 15 exactly on 15 February.
  assert.equal(statusAt("2027-01-31", "2027-02-01T00:00:00.000Z"), "ended");
  assert.equal(statusAt("2027-01-31", "2027-02-15T23:59:59.000Z"), "ended");
  assert.equal(statusAt("2027-01-31", "2027-02-16T00:00:00.000Z"), null);

  // December -> January across a year boundary.
  assert.equal(statusAt("2026-12-31", "2027-01-01T00:00:00.000Z"), "ended");
  assert.equal(statusAt("2026-12-31", "2027-01-15T23:59:59.000Z"), "ended");
  assert.equal(statusAt("2026-12-31", "2027-01-16T00:00:00.000Z"), null);

  // Event posted in December with a January event date: ended period crosses
  // from January into February when the event is late in the month.
  assert.equal(statusAt("2026-12-20", "2027-01-04T12:00:00.000Z"), "ended");
  assert.equal(statusAt("2026-12-20", "2027-01-05T00:00:00.000Z"), null);

  // Leap day handling.
  assert.equal(statusAt("2028-02-29", "2028-03-15T12:00:00.000Z"), "ended");
  assert.equal(statusAt("2028-02-29", "2028-03-16T00:00:00.000Z"), null);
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
    getEventLifecycleStatus(eventDate, new Date("2026-12-24T02:00:00.000Z"), "America/New_York"),
    EVENT_LIFECYCLE_STATUSES.UPCOMING,
  );
  assert.equal(getCalendarDateKey(now, "Asia/Kolkata"), "2026-12-25");
  assert.equal(getCalendarDateKey(now, "UTC"), "2026-12-24");
});

test("expired helper and active cutoff align with the 15-day Ended window", () => {
  assert.equal(isEventExpired("2027-01-15", new Date("2027-01-30T18:29:59.000Z"), KOLKATA), false);
  assert.equal(isEventExpired("2027-01-15", new Date("2027-01-30T18:30:00.000Z"), KOLKATA), true);

  const info = getEventLifecycleInfo(
    "2027-01-15",
    new Date("2027-01-30T18:30:00.000Z"),
    KOLKATA,
  );
  assert.equal(info.status, null);
  assert.equal(info.daysAfterEvent, 16);
  assert.equal(info.expired, true);

  // 31 January (IST) cutoff is 16 January UTC midnight.
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-30T18:30:00.000Z"), KOLKATA).toISOString(),
    "2027-01-16T00:00:00.000Z",
  );
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-30T18:29:59.000Z"), KOLKATA).toISOString(),
    "2027-01-15T00:00:00.000Z",
  );
  // Month/year rollover in the cutoff calculation.
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-05T12:00:00.000Z"), "UTC").toISOString(),
    "2026-12-21T00:00:00.000Z",
  );
  assert.equal(
    getActiveEventDateCutoff(new Date("2027-01-01T00:00:00.000Z"), "UTC").toISOString(),
    "2026-12-17T00:00:00.000Z",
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
  const event = toPublicEvent({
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
  });

  assert.equal(event.lifecycleStatus, "upcoming");
  assert.equal(event.approvalStatus, "pending");
  for (const field of ["eventType", "category", "endTime", "registrationLink"]) {
    assert.equal(field in event, false);
  }
});
