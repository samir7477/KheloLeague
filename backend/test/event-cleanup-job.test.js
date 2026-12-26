import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "cleanup-job-test-secret-that-is-never-used-outside-tests-1234567890",
  EVENT_TIMEZONE: "Asia/Kolkata",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-api-key",
  CLOUDINARY_API_SECRET: "test-api-secret",
});

const { default: Event } = await import("../src/models/Event.js");
const { default: User } = await import("../src/models/User.js");
const { v2: cloudinary } = await import("cloudinary");
const {
  cleanupExpiredEvents,
  getNextEventCleanupAt,
  isEventCleanupRunning,
} = await import("../src/jobs/event-cleanup.job.js");

const OWNER_ID = "507f1f77bcf86cd799439011";
const KOLKATA = "Asia/Kolkata";

function makeEvent({
  id,
  eventDate,
  posterPublicId = null,
  posterUrl = null,
  publishingStatus = "published",
  userId = OWNER_ID,
}) {
  return {
    _id: id,
    userId,
    title: `Event ${id}`,
    description: "A test event for cleanup.",
    eventDate: new Date(eventDate),
    venueName: "Ground",
    villageTownCity: "Pune",
    district: "Pune",
    state: "Maharashtra",
    posterUrl,
    posterPublicId,
    organiserName: "Organiser",
    contactNumber: "+91 90000 00000",
    publishingStatus,
  };
}

function matchesDateCondition(value, condition) {
  const time = new Date(value).getTime();
  if (condition instanceof Date) return time === condition.getTime();
  if (condition && typeof condition === "object") {
    if (condition.$lt instanceof Date && !(time < condition.$lt.getTime())) {
      return false;
    }
    if (condition.$gte instanceof Date && !(time >= condition.$gte.getTime())) {
      return false;
    }
  }
  return true;
}

function installMocks(t, { events = [], destroyFailures = [] } = {}) {
  const state = {
    events: events.map((event) => ({ ...event })),
    findFilters: [],
    deleteFilters: [],
    destroyed: [],
    destroyAttempts: [],
  };

  const originals = {
    find: Event.find,
    findOneAndDelete: Event.findOneAndDelete,
    exists: Event.exists,
    userExists: User.exists,
    destroy: cloudinary.uploader.destroy,
  };

  t.after(() => {
    Event.find = originals.find;
    Event.findOneAndDelete = originals.findOneAndDelete;
    Event.exists = originals.exists;
    User.exists = originals.userExists;
    cloudinary.uploader.destroy = originals.destroy;
  });

  Event.find = (filter = {}) => {
    state.findFilters.push(filter);
    let limit = null;
    const query = {
      select() {
        return query;
      },
      limit(value) {
        limit = value;
        return query;
      },
      async lean() {
        const rows = state.events
          .filter((event) => matchesDateCondition(event.eventDate, filter.eventDate))
          .slice(0, limit ?? undefined);
        return rows.map((event) => ({ _id: event._id }));
      },
    };
    return query;
  };

  Event.findOneAndDelete = async (filter) => {
    state.deleteFilters.push(filter);
    const index = state.events.findIndex(
      (event) =>
        String(event._id) === String(filter._id) &&
        matchesDateCondition(event.eventDate, filter.eventDate),
    );
    if (index === -1) return null;
    const [deleted] = state.events.splice(index, 1);
    return deleted;
  };

  Event.exists = async (query = {}) => {
    if (query.posterPublicId) {
      const found = state.events.find(
        (event) => event.posterPublicId === query.posterPublicId,
      );
      return found ? { _id: found._id } : null;
    }
    if (query.posterUrl) {
      const found = state.events.find((event) => event.posterUrl === query.posterUrl);
      return found ? { _id: found._id } : null;
    }
    return null;
  };

  User.exists = async () => null;

  cloudinary.uploader.destroy = async (publicId) => {
    state.destroyAttempts.push(publicId);
    if (destroyFailures.includes(publicId)) {
      throw new Error("cloudinary unavailable");
    }
    state.destroyed.push(publicId);
    return { result: "ok" };
  };

  return state;
}

test("cleanup deletes only events past the 3-day Ended window and handles posters safely", async (t) => {
  const expiredPosterId = "khelo-league/event-poster-expired1";
  const sharedPosterId = "khelo-league/event-poster-shared";
  const state = installMocks(t, {
    events: [
      makeEvent({
        id: "expired-1",
        eventDate: "2027-01-15",
        posterPublicId: expiredPosterId,
        posterUrl: `https://res.cloudinary.com/test-cloud/image/upload/v1/${expiredPosterId}.jpg`,
      }),
      makeEvent({
        id: "expired-legacy-missing-file",
        eventDate: "2020-12-01",
        posterUrl: "/uploads/events/missing-legacy-file.png",
      }),
      makeEvent({
        id: "expired-no-poster",
        eventDate: "2021-01-01",
        // Admin-hidden events still expire and are cleaned up on day 4.
        publishingStatus: "hidden",
      }),
      makeEvent({
        id: "expired-shared-poster",
        eventDate: "2027-01-15",
        posterPublicId: sharedPosterId,
        posterUrl: `https://res.cloudinary.com/test-cloud/image/upload/v1/${sharedPosterId}.jpg`,
      }),
      // 16 January event is on its 3rd Ended day on 19 January and stays.
      makeEvent({ id: "active-ended-day-3", eventDate: "2027-01-16" }),
      makeEvent({ id: "active-event-day", eventDate: "2027-01-19" }),
      makeEvent({
        id: "active-shared-reference",
        eventDate: "2027-02-01",
        posterPublicId: sharedPosterId,
        posterUrl: `https://res.cloudinary.com/test-cloud/image/upload/v1/${sharedPosterId}.jpg`,
      }),
      // Upcoming events must never be deleted.
      makeEvent({ id: "future-upcoming", eventDate: "2027-02-10" }),
    ],
  });

  // 2027-01-18T19:00Z is 19 January 2027 00:30 in Asia/Kolkata.
  const now = new Date("2027-01-18T19:00:00.000Z");
  const result = await cleanupExpiredEvents({ now, timeZone: KOLKATA, batchSize: 2 });

  assert.equal(result.skipped, false);
  assert.equal(result.cutoff, "2027-01-16T00:00:00.000Z");
  assert.equal(result.deleted, 4);
  assert.equal(result.posterCleanupSucceeded, 1);
  // A missing legacy file is treated as already clean, not a failed deletion.
  assert.equal(result.failedPosterCleanups, 0);
  assert.deepEqual(
    state.events.map((event) => event._id).sort(),
    [
      "active-ended-day-3",
      "active-event-day",
      "active-shared-reference",
      "future-upcoming",
    ],
  );
  assert.equal(
    state.findFilters.every((filter) => filter.eventDate.$lt instanceof Date),
    true,
  );
  assert.equal(
    state.deleteFilters.every(
      (filter) => filter.eventDate?.$lt instanceof Date,
    ),
    true,
  );
  // Expired poster deleted; shared poster survives because an active event uses it.
  assert.deepEqual(state.destroyed, [expiredPosterId]);
  assert.equal(state.destroyAttempts.includes(sharedPosterId), false);

  // Safe to run again: nothing left to delete and no duplicate cleanup calls.
  const second = await cleanupExpiredEvents({ now, timeZone: KOLKATA, batchSize: 2 });
  assert.equal(second.deleted, 0);
  assert.equal(second.failedPosterCleanups, 0);
  assert.equal(state.destroyed.length, 1);
});

test("cleanup respects the configured timezone boundary exactly", async (t) => {
  const makeBoundaryEvent = () =>
    makeEvent({
      id: "event-jan-15",
      eventDate: "2027-01-15",
      posterPublicId: "khelo-league/event-poster-jan15",
    });
  const state = installMocks(t, { events: [makeBoundaryEvent()] });

  // 18 January 2027 23:59:59 IST -> cutoff is 15 January, event still Ended.
  const first = await cleanupExpiredEvents({
    now: new Date("2027-01-18T18:29:59.000Z"),
    timeZone: KOLKATA,
  });
  assert.equal(first.deleted, 0);
  assert.equal(state.events.length, 1);

  // 19 January 2027 00:00:00 IST -> cutoff is 16 January, event is expired.
  state.destroyed.length = 0;
  const second = await cleanupExpiredEvents({
    now: new Date("2027-01-18T18:30:00.000Z"),
    timeZone: KOLKATA,
  });
  assert.equal(second.deleted, 1);
  assert.equal(state.events.length, 0);
  assert.deepEqual(state.destroyed, [
    "khelo-league/event-poster-jan15",
  ]);
});

test("cleanup prevents overlapping runs from deleting twice", async (t) => {
  const state = installMocks(t, {
    events: [
      makeEvent({
        id: "expired-concurrent",
        eventDate: "2027-01-15",
        posterPublicId: "khelo-league/event-poster-concurrent",
      }),
    ],
  });

  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const baseFind = Event.find;
  Event.find = (filter) => {
    const query = baseFind(filter);
    return {
      select() {
        return this;
      },
      limit() {
        return this;
      },
      async lean() {
        await gate;
        return query.lean();
      },
    };
  };

  const firstRun = cleanupExpiredEvents({
    now: new Date("2027-01-19T12:00:00.000Z"),
    timeZone: "UTC",
  });
  assert.equal(isEventCleanupRunning(), true);

  const overlapping = await cleanupExpiredEvents({
    now: new Date("2027-01-19T12:00:00.000Z"),
    timeZone: "UTC",
  });
  assert.equal(overlapping.skipped, true);
  assert.equal(overlapping.reason, "already_running");
  assert.equal(overlapping.deleted, 0);

  release();
  const first = await firstRun;
  assert.equal(first.deleted, 1);
  assert.equal(isEventCleanupRunning(), false);
  assert.equal(state.events.length, 0);
  assert.deepEqual(state.destroyed, [
    "khelo-league/event-poster-concurrent",
  ]);
});

test("cleanup continues when a poster storage deletion fails", async (t) => {
  const state = installMocks(t, {
    destroyFailures: ["khelo-league/event-poster-failing"],
    events: [
      makeEvent({
        id: "expired-failing-poster",
        eventDate: "2020-01-01",
        posterPublicId: "khelo-league/event-poster-failing",
      }),
      makeEvent({
        id: "expired-working-poster",
        eventDate: "2020-01-02",
        posterPublicId: "khelo-league/event-poster-working",
      }),
    ],
  });

  const result = await cleanupExpiredEvents({
    now: new Date("2027-01-31T12:00:00.000Z"),
    timeZone: "UTC",
  });

  assert.equal(result.deleted, 2);
  assert.equal(result.posterCleanupSucceeded, 1);
  assert.equal(result.failedPosterCleanups, 1);
  assert.equal(state.events.length, 0);
  assert.deepEqual(state.destroyAttempts.sort(), [
    "khelo-league/event-poster-failing",
    "khelo-league/event-poster-working",
  ]);
  assert.deepEqual(state.destroyed, ["khelo-league/event-poster-working"]);
});

test("daily scheduler computes the next run in the configured timezone", () => {
  assert.equal(
    getNextEventCleanupAt(
      new Date("2026-12-25T10:00:00.000Z"),
      "Asia/Kolkata",
      0,
    ).toISOString(),
    "2026-12-25T18:30:00.000Z",
  );
  assert.equal(
    getNextEventCleanupAt(
      new Date("2026-12-25T18:29:59.000Z"),
      "Asia/Kolkata",
      0,
    ).toISOString(),
    "2026-12-25T18:30:00.000Z",
  );
  assert.equal(
    getNextEventCleanupAt(
      new Date("2026-12-25T18:30:00.000Z"),
      "Asia/Kolkata",
      0,
    ).toISOString(),
    "2026-12-26T18:30:00.000Z",
  );
  // Year boundary in UTC.
  assert.equal(
    getNextEventCleanupAt(
      new Date("2026-12-31T23:30:00.000Z"),
      "UTC",
      0,
    ).toISOString(),
    "2027-01-01T00:00:00.000Z",
  );
  // Negative UTC offset.
  assert.equal(
    getNextEventCleanupAt(
      new Date("2027-01-15T12:00:00.000Z"),
      "America/New_York",
      0,
    ).toISOString(),
    "2027-01-16T05:00:00.000Z",
  );
});
