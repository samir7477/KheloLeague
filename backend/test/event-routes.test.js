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
    approvalStatus: overrides.approvalStatus ?? "approved",
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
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
        approvalStatus: "approved",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439102",
        userId: ownerId,
        title: "Owner Pending Event",
        state: "Maharashtra",
        district: "Satara",
        approvalStatus: "pending",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439103",
        userId: otherId,
        title: "Other Rejected Event",
        state: "Delhi",
        district: "New Delhi",
        approvalStatus: "rejected",
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439104",
        userId: otherId,
        title: "Delhi Badminton Open",
        state: "Delhi",
        district: "New Delhi",
        approvalStatus: "approved",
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
        return state.events.filter((event) => {
          if (filter.userId && String(event.userId) !== String(filter.userId)) {
            return false;
          }
          if (filter.approvalStatus && event.approvalStatus !== filter.approvalStatus) {
            return false;
          }
          if (filter.eventDate?.$gte) {
            const cutoff = new Date(filter.eventDate.$gte).getTime();
            if (new Date(event.eventDate).getTime() < cutoff) return false;
          }
          for (const field of ["state", "district", "villageTownCity"]) {
            const regex = filter[field]?.$regex;
            if (!regex) continue;
            const expected = regex.slice(1, -1).replace(/\\/g, "");
            if (String(event[field]).toLowerCase() !== expected.toLowerCase()) {
              return false;
            }
          }
          if (filter.$text?.$search) {
            const needle = filter.$text.$search.toLowerCase();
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
          }
          return true;
        });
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

  // Public listing only returns approved events.
  const publicList = await api("/events");
  assert.equal(publicList.status, 200);
  assert.equal(publicList.data.success, true);
  assert.equal(publicList.data.count, 2);
  assert.deepEqual(
    publicList.data.events.map((event) => event.approvalStatus),
    ["approved", "approved"],
  );
  assert.equal(
    publicList.data.events.some((event) => event.approvalStatus === "pending"),
    false,
  );
  assert.equal(state.queries.at(-1).filter.approvalStatus, "approved");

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
      approvalStatus: "approved",
      userId: otherId,
      eventType: "Tournament",
      category: "Sports",
      endTime: "18:00",
      registrationLink: "https://example.com/register",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.success, true);
  assert.equal(created.data.event.userId, ownerId);
  assert.equal(created.data.event.approvalStatus, "pending");
  assert.equal(created.data.event.title, validEventPayload.title);
  for (const forbidden of [
    "eventType",
    "category",
    "endTime",
    "registrationLink",
  ]) {
    assert.equal(forbidden in created.data.event, false);
  }
  assert.equal(state.created[0].approvalStatus, "pending");
  assert.equal("eventType" in state.created[0], false);
  assert.equal("registrationLink" in state.created[0], false);

  const createdId = created.data.event.id;

  // Visibility of individual events.
  const publicApproved = await api("/events/507f1f77bcf86cd799439101");
  assert.equal(publicApproved.status, 200);
  assert.equal(publicApproved.data.event.title, "Khelo League Summer Cup");

  const publicPending = await api("/events/507f1f77bcf86cd799439102");
  assert.equal(publicPending.status, 404);

  const ownerPending = await api("/events/507f1f77bcf86cd799439102", {
    token: ownerToken,
  });
  assert.equal(ownerPending.status, 200);
  assert.equal(ownerPending.data.event.approvalStatus, "pending");

  const otherPending = await api("/events/507f1f77bcf86cd799439102", {
    token: otherToken,
  });
  assert.equal(otherPending.status, 404);

  const adminPending = await api("/events/507f1f77bcf86cd799439102", {
    token: adminToken,
  });
  assert.equal(adminPending.status, 200);

  const rejectedOther = await api("/events/507f1f77bcf86cd799439103", {
    token: ownerToken,
  });
  assert.equal(rejectedOther.status, 404);

  const invalidId = await api("/events/not-an-event-id");
  assert.equal(invalidId.status, 400);

  // Current user's events.
  const anonymousMine = await api("/events/my-events");
  assert.equal(anonymousMine.status, 401);

  const ownerMine = await api("/events/my-events", { token: ownerToken });
  assert.equal(ownerMine.status, 200);
  assert.equal(ownerMine.data.count, 3);
  assert.equal(
    ownerMine.data.events.every((event) => event.userId === ownerId),
    true,
  );
  assert.deepEqual(
    new Set(ownerMine.data.events.map((event) => event.approvalStatus)),
    new Set(["approved", "pending"]),
  );

  const pendingMine = await api(
    "/events/my-events?approvalStatus=pending",
    { token: ownerToken },
  );
  assert.equal(pendingMine.status, 200);
  assert.equal(pendingMine.data.count, 2);
  assert.equal(
    pendingMine.data.events.every((event) => event.approvalStatus === "pending"),
    true,
  );

  const badStatusMine = await api(
    "/events/my-events?approvalStatus=deleted",
    { token: ownerToken },
  );
  assert.equal(badStatusMine.status, 422);

  const mineAlias = await api("/events/mine", { token: ownerToken });
  assert.equal(mineAlias.status, 200);
  assert.equal(mineAlias.data.count, 3);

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
    body: { approvalStatus: "approved", eventType: "Tournament" },
  });
  assert.equal(forbiddenOnlyUpdate.status, 422);
  assert.ok(forbiddenOnlyUpdate.data.errors._form);

  const ownerUpdate = await api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: ownerToken,
    body: {
      title: "Updated Pending Event",
      startTime: "17:30",
      approvalStatus: "approved",
      eventType: "Tournament",
    },
  });
  assert.equal(ownerUpdate.status, 200);
  assert.equal(ownerUpdate.data.event.title, "Updated Pending Event");
  assert.equal(ownerUpdate.data.event.startTime, "17:30");
  assert.equal(ownerUpdate.data.event.approvalStatus, "pending");
  assert.equal(state.updated.length, 1);
  assert.deepEqual(state.updated[0].update.$set, {
    title: "Updated Pending Event",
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

  // Newly created event can still be fetched by its owner while pending.
  const ownerCreated = await api(`/events/${createdId}`, { token: ownerToken });
  assert.equal(ownerCreated.status, 200);
  assert.equal(ownerCreated.data.event.id, createdId);

  // Events past their 15-day Ended period are hidden immediately and cannot be
  // viewed, edited, reported, or deleted through the normal event APIs.
  const expiredEventId = "507f1f77bcf86cd799439105";
  state.events.push(
    makeEvent({
      _id: expiredEventId,
      userId: ownerId,
      title: "Expired Old Event",
      eventDate: new Date("2020-01-01T00:00:00.000Z"),
      approvalStatus: "approved",
    }),
  );

  const publicWithoutExpired = await api("/events");
  assert.equal(publicWithoutExpired.status, 200);
  assert.equal(publicWithoutExpired.data.count, 2);
  assert.equal(
    publicWithoutExpired.data.events.some((event) => event.id === expiredEventId),
    false,
  );
  assert.ok(publicWithoutExpired.data.events.every((event) => event.lifecycleStatus));

  const mineWithoutExpired = await api("/events/my-events", { token: ownerToken });
  assert.equal(mineWithoutExpired.status, 200);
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
