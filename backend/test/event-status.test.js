import assert from "node:assert/strict";
import test from "node:test";
import { getEventLifecycleStatus } from "../src/utils/event-status.js";
import { toPublicEvent } from "../src/utils/public-event.js";

const now = new Date("2026-12-24T10:30:00.000Z");

test("event lifecycle status derives Upcoming, Event Day, and Ended from the event date", () => {
  assert.equal(getEventLifecycleStatus("2027-01-02T00:00:00.000Z", now), "upcoming");
  assert.equal(getEventLifecycleStatus("2026-12-25", now), "upcoming");
  assert.equal(
    getEventLifecycleStatus(new Date("2026-12-24T00:00:00.000Z"), now),
    "event_day",
  );
  assert.equal(
    getEventLifecycleStatus(new Date("2026-12-24T23:59:59.000Z"), now),
    "event_day",
  );
  assert.equal(getEventLifecycleStatus("2026-12-23", now), "ended");
  assert.equal(getEventLifecycleStatus("not-a-date", now), "upcoming");
  assert.equal(getEventLifecycleStatus(null, now), "upcoming");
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
