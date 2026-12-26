import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "event-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
  OTP_DEBUG: "false",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-api-key",
  CLOUDINARY_API_SECRET: "test-api-secret",
});

const { createApp } = await import("../src/app.js");
const { default: Event } = await import("../src/models/Event.js");
const { default: PosterUpload } = await import("../src/models/PosterUpload.js");
const { default: User } = await import("../src/models/User.js");
const { signAuthToken } = await import("../src/utils/auth-token.js");
const { Writable } = await import("node:stream");
const { v2: cloudinary } = await import("cloudinary");

function stubPosterUpload(t) {
  const originalUploadStream = cloudinary.uploader.upload_stream;
  const originalPosterUploadCreate = PosterUpload.create;
  const uploads = [];
  const records = [];

  PosterUpload.create = async (data) => {
    records.push({ ...data });
    return { ...data };
  };

  cloudinary.uploader.upload_stream = (options, callback) => {
    const chunks = [];
    const stream = new Writable({
      write(chunk, _encoding, done) {
        chunks.push(Buffer.from(chunk));
        done();
      },
    });
    stream.on("finish", () => {
      const buffer = Buffer.concat(chunks);
      uploads.push({ options, buffer });
      const publicId = `${options.folder}/${options.public_id}`;
      callback(null, {
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${publicId}.png`,
        public_id: publicId,
        resource_type: "image",
      });
    });
    return stream;
  };

  t.after(() => {
    cloudinary.uploader.upload_stream = originalUploadStream;
    PosterUpload.create = originalPosterUploadCreate;
  });

  return { uploads, records };
}

const ownerId = "507f1f77bcf86cd799439011";
const otherId = "507f1f77bcf86cd799439012";
const adminId = "507f1f77bcf86cd799439013";

const users = new Map([
  [
    ownerId,
    {
      _id: ownerId,
      fullName: "Event Owner",
      email: "owner@example.com",
      role: "User",
      emailVerified: true,
      accountStatus: "active",
    },
  ],
  [
    otherId,
    {
      _id: otherId,
      fullName: "Other User",
      email: "other@example.com",
      role: "User",
      emailVerified: true,
      accountStatus: "active",
    },
  ],
  [
    adminId,
    {
      _id: adminId,
      fullName: "Admin User",
      email: "admin@example.com",
      role: "Admin",
      emailVerified: true,
      accountStatus: "active",
    },
  ],
]);

const ownerToken = signAuthToken({ _id: ownerId, role: "User" });
const otherToken = signAuthToken({ _id: otherId, role: "User" });
const adminToken = signAuthToken({ _id: adminId, role: "Admin" });

const eventDate = new Date("2027-01-10T00:00:00.000Z");

function makeEvent(overrides = {}) {
  const now = new Date("2026-12-23T10:00:00.000Z");
  return {
    _id: overrides._id ?? "507f1f77bcf86cd799439101",
    userId: overrides.userId ?? ownerId,
    title: overrides.title ?? "Khelo League Summer Cup",
    description:
      overrides.description ?? "A community sports tournament for local teams.",
    eventDate: overrides.eventDate ?? eventDate,
    startTime: overrides.startTime ?? "09:30",
    venueName: overrides.venueName ?? "Shivaji Ground",
    villageTownCity: overrides.villageTownCity ?? "Pune",
    district: overrides.district ?? "Pune",
    state: overrides.state ?? "Maharashtra",
    posterUrl: overrides.posterUrl ?? "https://example.com/poster.jpg",
    mapLocation: overrides.mapLocation ?? "https://maps.example.com/ground",
    entryFee: overrides.entryFee ?? 250,
    organiserName: overrides.organiserName ?? "Pune Sports Club",
    contactNumber: overrides.contactNumber ?? "+91 98765 43210",
    publishingStatus: overrides.publishingStatus ?? "published",
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

function makeLegacyEvent(approvalStatus, overrides = {}) {
  const event = makeEvent(overrides);
  delete event.publishingStatus;
  event.approvalStatus = approvalStatus;
  return event;
}

function matchesFilterValue(value, condition) {
  if (condition === undefined) return true;
  if (condition instanceof RegExp) return condition.test(String(value ?? ""));
  if (
    condition &&
    typeof condition === "object" &&
    !(condition instanceof Date) &&
    !Array.isArray(condition)
  ) {
    if (condition.$exists === false) return value === undefined;
    if (condition.$exists === true) return value !== undefined;
    if ("$ne" in condition) return value !== condition.$ne;
    if ("$in" in condition) {
      return condition.$in.map(String).includes(String(value));
    }
    if ("$gte" in condition) {
      if (value === undefined || value === null) return false;
      return new Date(value).getTime() >= new Date(condition.$gte).getTime();
    }
    if (condition.$regex) {
      const expected = String(condition.$regex).replace(/^\^|\$$/g, "").replace(/\\/g, "");
      return String(value ?? "").toLowerCase() === expected.toLowerCase();
    }
  }
  return value === condition;
}

function matchesEventFilter(event, filter = {}) {
  for (const [key, condition] of Object.entries(filter ?? {})) {
    if (key === "$or") {
      if (!condition.some((clause) => matchesEventFilter(event, clause))) {
        return false;
      }
      continue;
    }
    if (key === "$and") {
      if (!condition.every((clause) => matchesEventFilter(event, clause))) {
        return false;
      }
      continue;
    }
    if (key === "$text") {
      const needle = String(condition.$search ?? "").toLowerCase();
      const haystack = [
        event.title,
        event.description,
        event.venueName,
        event.villageTownCity,
        event.district,
        event.state,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
      continue;
    }
    if (key === "userId" || key === "_id") {
      if (String(event[key]) !== String(condition)) return false;
      continue;
    }
    if (!matchesFilterValue(event[key], condition)) return false;
  }
  return true;
}

const validEventPayload = {
  title: "New Khelo Event",
  description: "A brand new local event for testing.",
  eventDate: "2027-02-14",
  startTime: "16:00",
  venueName: "Community Hall",
  villageTownCity: "Satara",
  district: "Satara",
  state: "Maharashtra",
  posterUrl: null,
  mapLocation: "https://maps.example.com/community-hall",
  entryFee: 150,
  organiserName: "Satara Sports Group",
  contactNumber: "+91 91234 56789",
};

function findByIdResult(value) {
  return {
    lean: () => Promise.resolve(value),
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
}

test("event API routes enforce validation, authentication, ownership, and visibility", async (t) => {
  const state = {
    events: [
      makeEvent({
        _id: "507f1f77bcf86cd799439101",
        userId: ownerId,
        title: "Khelo League Summer Cup",
        state: "Maharashtra",
        district: "Pune",
        publishingStatus: "published",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439102",
        userId: ownerId,
        title: "Owner Hidden Event",
        state: "Maharashtra",
        district: "Satara",
        publishingStatus: "hidden",
      }),
      makeLegacyEvent("rejected", {
        _id: "507f1f77bcf86cd799439103",
        userId: otherId,
        title: "Other Legacy Rejected Event",
        state: "Delhi",
        district: "New Delhi",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439104",
        userId: otherId,
        title: "Delhi Badminton Open",
        state: "Delhi",
        district: "New Delhi",
        publishingStatus: "published",
      }),
      makeLegacyEvent("pending", {
        _id: "507f1f77bcf86cd799439105",
        userId: ownerId,
        title: "Legacy Pending Event",
        state: "Maharashtra",
        district: "Pune",
      }),
      makeLegacyEvent("approved", {
        _id: "507f1f77bcf86cd799439106",
        userId: ownerId,
        title: "Legacy Approved Event",
        state: "Maharashtra",
        district: "Pune",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439107",
        userId: ownerId,
        title: "Expired Old Event",
        eventDate: new Date("2020-01-01T00:00:00.000Z"),
        publishingStatus: "published",
      }),
    ],
    created: [],
    updated: [],
    deleted: [],
    queries: [],
    nextId: 201,
  };

  const originalFind = Event.find;
  const originalFindById = Event.findById;
  const originalCreate = Event.create;
  const originalFindByIdAndUpdate = Event.findByIdAndUpdate;
  const originalFindByIdAndDelete = Event.findByIdAndDelete;
  const originalUserFindById = User.findById;

  t.after(() => {
    Event.find = originalFind;
    Event.findById = originalFindById;
    Event.create = originalCreate;
    Event.findByIdAndUpdate = originalFindByIdAndUpdate;
    Event.findByIdAndDelete = originalFindByIdAndDelete;
    User.findById = originalUserFindById;
  });

  User.findById = async (id) => users.get(String(id)) ?? null;

  Event.find = (filter = {}) => {
    const captured = { filter };
    state.queries.push(captured);
    return {
      sort(sortSpec) {
        captured.sort = sortSpec;
        return this;
      },
      async lean() {
        return state.events.filter((event) => matchesEventFilter(event, filter));
      },
    };
  };

  Event.findById = (id) =>
    findByIdResult(state.events.find((event) => String(event._id) === String(id)) ?? null);

  Event.create = async (data) => {
    const id = `507f1f77bcf86cd799439${state.nextId}`;
    state.nextId += 1;
    const now = new Date();
    const event = { _id: id, ...data, createdAt: now, updatedAt: now };
    state.created.push(data);
    state.events.push(event);
    return event;
  };

  Event.findByIdAndUpdate = async (id, update) => {
    const index = state.events.findIndex(
      (event) => String(event._id) === String(id),
    );
    if (index === -1) return null;
    state.updated.push({ id, update });
    state.events[index] = {
      ...state.events[index],
      ...update.$set,
      updatedAt: new Date(),
    };
    return state.events[index];
  };

  Event.findByIdAndDelete = async (id) => {
    const index = state.events.findIndex(
      (event) => String(event._id) === String(id),
    );
    if (index === -1) return null;
    state.deleted.push(id);
    const [deleted] = state.events.splice(index, 1);
    return deleted;
  };

  const app = createApp();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, "127.0.0.1", () => resolve(started));
  });
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
      }),
  );

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  async function api(path, { method = "GET", body, token } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json().catch(() => null) };
  }

  // Public listing returns published events plus legacy pending/approved events
  // that are treated as published, but never hidden or legacy rejected events.
  const publicList = await api("/events");
  assert.equal(publicList.status, 200);
  assert.equal(publicList.data.success, true);
  assert.equal(publicList.data.count, 4);
  assert.deepEqual(
    publicList.data.events.map((event) => event.publishingStatus),
    ["published", "published", "published", "published"],
  );
  assert.equal(
    publicList.data.events.some((event) => event.id === "507f1f77bcf86cd799439102"),
    false,
  );
  assert.equal(
    publicList.data.events.some((event) => event.id === "507f1f77bcf86cd799439103"),
    false,
  );
  for (const legacyId of [
    "507f1f77bcf86cd799439105",
    "507f1f77bcf86cd799439106",
  ]) {
    assert.equal(
      publicList.data.events.some((event) => event.id === legacyId),
      true,
      `legacy event ${legacyId} should be published`,
    );
  }
  assert.equal("approvalStatus" in publicList.data.events[0], false);
  assert.ok(state.queries.at(-1).filter.$or);
  assert.ok(state.queries.at(-1).filter.eventDate.$gte instanceof Date);

  // Public filters are passed to the database query.
  const filtered = await api("/events?state=Delhi&district=New%20Delhi");
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.count, 1);
  assert.equal(filtered.data.events[0].title, "Delhi Badminton Open");
  assert.ok(state.queries.at(-1).filter.state.$regex);
  assert.ok(state.queries.at(-1).filter.district.$regex);

  const searched = await api("/events?search=Summer");
  assert.equal(searched.status, 200);
  assert.equal(searched.data.count, 1);
  assert.equal(searched.data.events[0].title, "Khelo League Summer Cup");
  assert.deepEqual(state.queries.at(-1).filter.$text, { $search: "Summer" });

  // Authentication and validation for event creation.
  const unauthenticatedCreate = await api("/events", {
    method: "POST",
    body: validEventPayload,
  });
  assert.equal(unauthenticatedCreate.status, 401);

  const invalidCreate = await api("/events", {
    method: "POST",
    token: ownerToken,
    body: {
      title: "ab",
      eventDate: "not-a-date",
      startTime: "99:99",
      entryFee: -5,
    },
  });
  assert.equal(invalidCreate.status, 422);
  assert.ok(invalidCreate.data.errors.title);
  assert.ok(invalidCreate.data.errors.description);
  assert.ok(invalidCreate.data.errors.eventDate);
  assert.ok(invalidCreate.data.errors.startTime);
  assert.ok(invalidCreate.data.errors.entryFee);
  assert.equal(state.created.length, 0);

  const created = await api("/events", {
    method: "POST",
    token: ownerToken,
    body: {
      ...validEventPayload,
      approvalStatus: "rejected",
      publishingStatus: "hidden",
      userId: otherId,
      eventType: "Tournament",
      category: "Sports",
      endTime: "18:00",
      registrationLink: "https://example.com/register",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.success, true);
  assert.equal(created.data.message, "Event published successfully.");
  assert.equal(created.data.event.userId, ownerId);
  assert.equal(created.data.event.publishingStatus, "published");
  assert.equal("approvalStatus" in created.data.event, false);
  assert.equal(created.data.event.title, validEventPayload.title);
  for (const forbidden of [
    "eventType",
    "category",
    "endTime",
    "registrationLink",
  ]) {
    assert.equal(forbidden in created.data.event, false);
  }
  assert.equal(state.created[0].publishingStatus, "published");
  assert.equal("approvalStatus" in state.created[0], false);
  assert.equal("eventType" in state.created[0], false);
  assert.equal("registrationLink" in state.created[0], false);

  const createdId = created.data.event.id;

  // A newly posted event is immediately visible on the public listing.
  const publicAfterCreate = await api("/events");
  assert.equal(publicAfterCreate.status, 200);
  assert.equal(publicAfterCreate.data.count, 5);
  assert.equal(
    publicAfterCreate.data.events.some((event) => event.id === createdId),
    true,
  );

  // Visibility of individual events.
  const publicPublished = await api("/events/507f1f77bcf86cd799439101");
  assert.equal(publicPublished.status, 200);
  assert.equal(publicPublished.data.event.title, "Khelo League Summer Cup");
  assert.equal(publicPublished.data.event.publishingStatus, "published");

  const publicHidden = await api("/events/507f1f77bcf86cd799439102");
  assert.equal(publicHidden.status, 404);

  const ownerHidden = await api("/events/507f1f77bcf86cd799439102", {
    token: ownerToken,
  });
  assert.equal(ownerHidden.status, 200);
  assert.equal(ownerHidden.data.event.publishingStatus, "hidden");

  const otherHidden = await api("/events/507f1f77bcf86cd799439102", {
    token: otherToken,
  });
  assert.equal(otherHidden.status, 404);

  const adminHidden = await api("/events/507f1f77bcf86cd799439102", {
    token: adminToken,
  });
  assert.equal(adminHidden.status, 200);
  assert.equal(adminHidden.data.event.publishingStatus, "hidden");

  // Legacy pending and approved records resolve to published, while legacy
  // rejected records stay hidden from visitors and visible to owner/admin.
  const legacyPendingPublic = await api("/events/507f1f77bcf86cd799439105");
  assert.equal(legacyPendingPublic.status, 200);
  assert.equal(legacyPendingPublic.data.event.publishingStatus, "published");

  const legacyApprovedPublic = await api("/events/507f1f77bcf86cd799439106");
  assert.equal(legacyApprovedPublic.status, 200);
  assert.equal(legacyApprovedPublic.data.event.publishingStatus, "published");

  const legacyRejectedPublic = await api("/events/507f1f77bcf86cd799439103");
  assert.equal(legacyRejectedPublic.status, 404);

  const legacyRejectedOtherVisitor = await api(
    "/events/507f1f77bcf86cd799439103",
    { token: ownerToken },
  );
  assert.equal(legacyRejectedOtherVisitor.status, 404);

  const legacyRejectedOwner = await api("/events/507f1f77bcf86cd799439103", {
    token: otherToken,
  });
  assert.equal(legacyRejectedOwner.status, 200);
  assert.equal(legacyRejectedOwner.data.event.publishingStatus, "hidden");

  const legacyRejectedAdmin = await api("/events/507f1f77bcf86cd799439103", {
    token: adminToken,
  });
  assert.equal(legacyRejectedAdmin.status, 200);

  const invalidId = await api("/events/not-an-event-id");
  assert.equal(invalidId.status, 400);

  // Current user's events.
  const anonymousMine = await api("/events/my-events");
  assert.equal(anonymousMine.status, 401);

  const ownerMine = await api("/events/my-events", { token: ownerToken });
  assert.equal(ownerMine.status, 200);
  assert.equal(ownerMine.data.count, 5);
  assert.equal(
    ownerMine.data.events.every((event) => event.userId === ownerId),
    true,
  );
  assert.deepEqual(
    new Set(ownerMine.data.events.map((event) => event.publishingStatus)),
    new Set(["published", "hidden"]),
  );

  const hiddenMine = await api(
    "/events/my-events?publishingStatus=hidden",
    { token: ownerToken },
  );
  assert.equal(hiddenMine.status, 200);
  assert.equal(hiddenMine.data.count, 1);
  assert.equal(hiddenMine.data.events[0].id, "507f1f77bcf86cd799439102");

  const publishedMine = await api(
    "/events/my-events?publishingStatus=published",
    { token: ownerToken },
  );
  assert.equal(publishedMine.status, 200);
  assert.equal(publishedMine.data.count, 4);
  assert.equal(
    publishedMine.data.events.every(
      (event) => event.publishingStatus === "published",
    ),
    true,
  );

  const badStatusMine = await api(
    "/events/my-events?publishingStatus=deleted",
    { token: ownerToken },
  );
  assert.equal(badStatusMine.status, 422);

  const mineAlias = await api("/events/mine", { token: ownerToken });
  assert.equal(mineAlias.status, 200);
  assert.equal(mineAlias.data.count, 5);

  // Update/delete protection and server-managed fields.
  const unauthenticatedUpdate = await api(
    "/events/507f1f77bcf86cd799439102",
    { method: "PATCH", body: { title: "Hijacked title" } },
  );
  assert.equal(unauthenticatedUpdate.status, 401);

  const otherUpdate = await api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: otherToken,
    body: { title: "Hijacked title" },
  });
  assert.equal(otherUpdate.status, 403);
  assert.equal(state.updated.length, 0);

  const invalidUpdate = await api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: ownerToken,
    body: { title: "" },
  });
  assert.equal(invalidUpdate.status, 422);
  assert.ok(invalidUpdate.data.errors.title);

  const forbiddenOnlyUpdate = await api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: ownerToken,
    body: {
      publishingStatus: "published",
      approvalStatus: "approved",
      eventType: "Tournament",
    },
  });
  assert.equal(forbiddenOnlyUpdate.status, 422);
  assert.ok(forbiddenOnlyUpdate.data.errors._form);

  const ownerUpdate = await api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: ownerToken,
    body: {
      title: "Updated Hidden Event",
      startTime: "17:30",
      publishingStatus: "published",
      approvalStatus: "approved",
      eventType: "Tournament",
    },
  });
  assert.equal(ownerUpdate.status, 200);
  assert.equal(ownerUpdate.data.event.title, "Updated Hidden Event");
  assert.equal(ownerUpdate.data.event.startTime, "17:30");
  assert.equal(ownerUpdate.data.event.publishingStatus, "hidden");
  assert.equal(state.updated.length, 1);
  assert.deepEqual(state.updated[0].update.$set, {
    title: "Updated Hidden Event",
    startTime: "17:30",
  });

  const putUpdate = await api("/events/507f1f77bcf86cd799439104", {
    method: "PUT",
    token: otherToken,
    body: { venueName: "Updated Delhi Venue" },
  });
  assert.equal(putUpdate.status, 200);
  assert.equal(putUpdate.data.event.venueName, "Updated Delhi Venue");

  const unauthenticatedDelete = await api(
    "/events/507f1f77bcf86cd799439102",
    { method: "DELETE" },
  );
  assert.equal(unauthenticatedDelete.status, 401);

  const otherDelete = await api("/events/507f1f77bcf86cd799439102", {
    method: "DELETE",
    token: otherToken,
  });
  assert.equal(otherDelete.status, 403);
  assert.equal(state.deleted.length, 0);

  const ownerDelete = await api("/events/507f1f77bcf86cd799439102", {
    method: "DELETE",
    token: ownerToken,
  });
  assert.equal(ownerDelete.status, 200);
  assert.equal(ownerDelete.data.success, true);
  assert.equal(state.deleted.length, 1);

  const afterDelete = await api("/events/507f1f77bcf86cd799439102", {
    token: ownerToken,
  });
  assert.equal(afterDelete.status, 404);

  // Newly created event is immediately viewable by everyone.
  const ownerCreated = await api(`/events/${createdId}`, { token: ownerToken });
  assert.equal(ownerCreated.status, 200);
  assert.equal(ownerCreated.data.event.id, createdId);
  assert.equal(ownerCreated.data.event.publishingStatus, "published");

  const publicCreated = await api(`/events/${createdId}`);
  assert.equal(publicCreated.status, 200);
  assert.equal(publicCreated.data.event.id, createdId);

  // Events past their 3-day Ended period are hidden immediately and cannot be
  // viewed, edited, reported, or deleted through the normal event APIs.
  const expiredEventId = "507f1f77bcf86cd799439107";

  const publicWithoutExpired = await api("/events");
  assert.equal(publicWithoutExpired.status, 200);
  assert.equal(publicWithoutExpired.data.count, 5);
  assert.equal(
    publicWithoutExpired.data.events.some((event) => event.id === expiredEventId),
    false,
  );
  assert.ok(publicWithoutExpired.data.events.every((event) => event.lifecycleStatus));

  const mineWithoutExpired = await api("/events/my-events", { token: ownerToken });
  assert.equal(mineWithoutExpired.status, 200);
  assert.equal(mineWithoutExpired.data.count, 4);
  assert.equal(
    mineWithoutExpired.data.events.some((event) => event.id === expiredEventId),
    false,
  );

  const expiredDetail = await api(`/events/${expiredEventId}`, {
    token: ownerToken,
  });
  assert.equal(expiredDetail.status, 404);

  const expiredReport = await api(`/events/${expiredEventId}/report`, {
    method: "POST",
    token: ownerToken,
    body: { reason: "Report expired event" },
  });
  assert.equal(expiredReport.status, 404);

  const expiredUpdate = await api(`/events/${expiredEventId}`, {
    method: "PATCH",
    token: ownerToken,
    body: { title: "Try to revive expired event" },
  });
  assert.equal(expiredUpdate.status, 404);

  const expiredDelete = await api(`/events/${expiredEventId}`, {
    method: "DELETE",
    token: ownerToken,
  });
  assert.equal(expiredDelete.status, 404);
  assert.equal(
    state.events.some((event) => String(event._id) === expiredEventId),
    true,
  );

  // Poster upload is authenticated, validates real image bytes, and uploads to Cloudinary.
  const { uploads, records: posterUploadRecords } = stubPosterUpload(t);
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const noAuthUpload = await fetch(`${baseUrl}/events/poster`, {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: pngBytes,
  });
  assert.equal(noAuthUpload.status, 401);

  const invalidUpload = await fetch(`${baseUrl}/events/poster`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ownerToken}`,
      "Content-Type": "image/png",
    },
    body: Buffer.from("not a png"),
  });
  assert.equal(invalidUpload.status, 400);
  const invalidUploadBody = await invalidUpload.json();
  assert.match(invalidUploadBody.message, /JPG, JPEG, or PNG/);

  const oversizedUpload = await fetch(`${baseUrl}/events/poster`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ownerToken}`,
      "Content-Type": "image/png",
    },
    body: Buffer.alloc(2 * 1024 * 1024 + 1, 0x89),
  });
  assert.equal(oversizedUpload.status, 400);
  const oversizedBody = await oversizedUpload.json();
  assert.match(oversizedBody.message, /2 MB/);

  const uploadResponse = await fetch(`${baseUrl}/events/poster`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ownerToken}`,
      "Content-Type": "image/png",
    },
    body: pngBytes,
  });
  const uploaded = await uploadResponse.json();
  assert.equal(uploadResponse.status, 201);
  assert.equal(uploaded.success, true);
  assert.match(
    uploaded.url,
    /^https:\/\/res\.cloudinary\.com\/test-cloud\/image\/upload\/.+\/khelo-league\/event-poster-[0-9a-f-]+\.png$/,
  );
  assert.match(uploaded.publicId, /^khelo-league\/event-poster-[0-9a-f-]+$/);
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].options.folder, "khelo-league");
  assert.equal(uploads[0].options.resource_type, "image");
  assert.equal(uploads[0].options.quality, "auto:good");
  assert.equal(uploads[0].buffer.equals(pngBytes), true);
  assert.equal(posterUploadRecords.length, 1);
  assert.equal(posterUploadRecords[0].userId, ownerId);
  assert.equal(posterUploadRecords[0].publicId, uploaded.publicId);
  assert.equal(posterUploadRecords[0].url, uploaded.url);
});
