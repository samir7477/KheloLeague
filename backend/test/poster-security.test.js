import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "poster-security-secret-that-is-never-used-outside-tests-1234567890",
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
const { v2: cloudinary } = await import("cloudinary");

const ownerId = "507f1f77bcf86cd799439011";
const otherId = "507f1f77bcf86cd799439012";
const ownerToken = signAuthToken({ _id: ownerId, role: "User" });
const otherToken = signAuthToken({ _id: otherId, role: "User" });

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x24, 0, 0, 0]),
  Buffer.from("WEBP"),
  Buffer.from([0x56, 0x50, 0x38, 0x20]),
]);
const GIF_BYTES = Buffer.from("GIF89a\u0001\u0000\u0001\u0000");
const SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
const PDF_BYTES = Buffer.from("%PDF-1.7\n");

const legacyLocalUrl = "/uploads/events/legacy-local.png";
const legacyCloudPublicId = "khelo-league/event-poster-legacy-cloud";
const legacyCloudUrl =
  "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-legacy-cloud.jpg";

function makeEvent(overrides = {}) {
  const now = new Date("2026-12-20T10:00:00.000Z");
  return {
    _id: overrides._id ?? "507f1f77bcf86cd799439101",
    userId: overrides.userId ?? ownerId,
    title: overrides.title ?? "Existing Event",
    description: "A local community sports event.",
    eventDate: new Date("2027-06-01T00:00:00.000Z"),
    startTime: "09:00",
    venueName: "District Ground",
    villageTownCity: "Pune",
    district: "Pune",
    state: "Maharashtra",
    posterUrl: overrides.posterUrl ?? null,
    posterPublicId: overrides.posterPublicId ?? null,
    mapLocation: null,
    entryFee: 100,
    organiserName: "Pune Sports Club",
    contactNumber: "+91 98765 43210",
    publishingStatus: overrides.publishingStatus ?? "published",
    createdAt: now,
    updatedAt: now,
  };
}

function validEventPayload(overrides = {}) {
  return {
    title: "Poster Security Event",
    description: "An event used to verify server-side poster validation.",
    eventDate: "2027-06-10",
    startTime: "10:00",
    venueName: "Community Ground",
    villageTownCity: "Satara",
    district: "Satara",
    state: "Maharashtra",
    mapLocation: null,
    entryFee: 100,
    organiserName: "Satara Sports Group",
    contactNumber: "+91 91234 56789",
    ...overrides,
  };
}

async function startServer(t, state) {
  const originals = {
    eventFindById: Event.findById,
    eventFindByIdAndUpdate: Event.findByIdAndUpdate,
    eventFindByIdAndDelete: Event.findByIdAndDelete,
    eventCreate: Event.create,
    eventExists: Event.exists,
    posterUploadCreate: PosterUpload.create,
    posterUploadFindOne: PosterUpload.findOne,
    userFindById: User.findById,
    userExists: User.exists,
    uploadStream: cloudinary.uploader.upload_stream,
    destroy: cloudinary.uploader.destroy,
  };
  const calls = [];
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
  ]);

  User.findById = async (id) => users.get(String(id)) ?? null;
  User.exists = async () => null;

  PosterUpload.create = async (data) => {
    const record = {
      _id: `upload-${state.posterUploads.length + 1}`,
      ...data,
    };
    state.posterUploads.push(record);
    return record;
  };
  PosterUpload.findOne = (query = {}) => ({
    lean: async () =>
      state.posterUploads.find((upload) => upload.publicId === query.publicId) ??
      null,
  });

  Event.findById = (id) => {
    const event =
      state.events.find((item) => String(item._id) === String(id)) ?? null;
    if (!event) return { lean: async () => null };
    return {
      ...event,
      lean: async () => event,
    };
  };
  Event.create = async (data) => {
    const now = new Date();
    const event = {
      _id: `507f1f77bcf86cd799439${state.nextId++}`,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    state.events.push(event);
    state.created.push(data);
    calls.push("create");
    return event;
  };
  Event.findByIdAndUpdate = async (id, update) => {
    const index = state.events.findIndex(
      (item) => String(item._id) === String(id),
    );
    if (index === -1) return null;
    state.updates.push({ id, update });
    calls.push(`update:${id}`);
    state.events[index] = {
      ...state.events[index],
      ...update.$set,
      updatedAt: new Date(),
    };
    return state.events[index];
  };
  Event.findByIdAndDelete = async (id) => {
    const index = state.events.findIndex(
      (item) => String(item._id) === String(id),
    );
    if (index === -1) return null;
    const [deleted] = state.events.splice(index, 1);
    calls.push(`delete:${id}`);
    return deleted;
  };
  Event.exists = async (query = {}) => {
    const found =
      (query.posterPublicId &&
        state.events.find(
          (event) => event.posterPublicId === query.posterPublicId,
        )) ||
      (query.posterUrl &&
        state.events.find((event) => event.posterUrl === query.posterUrl)) ||
      null;
    return found ? { _id: found._id } : null;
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
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
      const extension = isJpeg ? "jpg" : "png";
      const publicId = `${options.folder}/${options.public_id}`;
      state.uploads.push({ options, buffer, publicId });
      callback(null, {
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${publicId}.${extension}`,
        public_id: publicId,
        resource_type: "image",
      });
    });
    return stream;
  };
  cloudinary.uploader.destroy = async (publicId) => {
    state.destroyed.push(publicId);
    calls.push(`destroy:${publicId}`);
    return { result: "ok" };
  };

  const app = createApp();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, "127.0.0.1", () => resolve(started));
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    Event.findById = originals.eventFindById;
    Event.findByIdAndUpdate = originals.eventFindByIdAndUpdate;
    Event.findByIdAndDelete = originals.eventFindByIdAndDelete;
    Event.create = originals.eventCreate;
    Event.exists = originals.eventExists;
    PosterUpload.create = originals.posterUploadCreate;
    PosterUpload.findOne = originals.posterUploadFindOne;
    User.findById = originals.userFindById;
    User.exists = originals.userExists;
    cloudinary.uploader.upload_stream = originals.uploadStream;
    cloudinary.uploader.destroy = originals.destroy;
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  return {
    calls,
    async api(path, { method = "GET", body, token = ownerToken } = {}) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return {
        status: response.status,
        data: await response.json().catch(() => null),
      };
    },
    async upload(buffer, contentType, token = ownerToken) {
      const response = await fetch(`${baseUrl}/events/poster`, {
        method: "POST",
        headers: {
          ...(contentType ? { "Content-Type": contentType } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: buffer,
      });
      return {
        status: response.status,
        data: await response.json().catch(() => null),
      };
    },
  };
}

test("event poster references require matching uploads owned by the requesting user", async (t) => {
  const state = {
    events: [],
    posterUploads: [],
    uploads: [],
    created: [],
    updates: [],
    destroyed: [],
    nextId: 201,
  };
  const server = await startServer(t, state);

  const ownerUpload = await server.upload(PNG_BYTES, "image/png");
  assert.equal(ownerUpload.status, 201);
  const firstPoster = ownerUpload.data;
  assert.equal(state.posterUploads.length, 1);
  assert.equal(state.posterUploads[0].userId, ownerId);
  assert.equal(state.posterUploads[0].publicId, firstPoster.publicId);
  assert.equal(state.posterUploads[0].url, firstPoster.url);

  const secondUpload = await server.upload(JPG_BYTES, "image/jpeg");
  assert.equal(secondUpload.status, 201);
  const secondPoster = secondUpload.data;

  const otherUpload = await server.upload(PNG_BYTES, "image/png", otherToken);
  assert.equal(otherUpload.status, 201);
  const otherPoster = otherUpload.data;
  assert.equal(state.posterUploads.at(-1).userId, otherId);

  const rejectedCreateCases = [
    {
      label: "external URL",
      body: { posterUrl: "https://example.com/poster.jpg" },
      status: 400,
    },
    {
      label: "relative legacy path",
      body: { posterUrl: legacyLocalUrl },
      status: 400,
    },
    {
      label: "protocol-relative URL",
      body: { posterUrl: `//res.cloudinary.com/test-cloud${firstPoster.url.split("test-cloud")[1]}` },
      status: 400,
    },
    {
      label: "URL without public id",
      body: { posterUrl: firstPoster.url },
      status: 400,
    },
    {
      label: "public id without URL",
      body: { posterPublicId: firstPoster.publicId },
      status: 400,
    },
    {
      label: "mismatched URL and public id",
      body: {
        posterUrl: secondPoster.url,
        posterPublicId: firstPoster.publicId,
      },
      status: 400,
    },
    {
      label: "tampered URL",
      body: {
        posterUrl: `${firstPoster.url}?download=1`,
        posterPublicId: firstPoster.publicId,
      },
      status: 400,
    },
    {
      label: "malformed public id",
      body: {
        posterUrl: firstPoster.url,
        posterPublicId: "khelo-league/../event-poster",
      },
      status: 400,
    },
    {
      label: "another user's upload",
      body: {
        posterUrl: otherPoster.url,
        posterPublicId: otherPoster.publicId,
      },
      status: 403,
    },
    {
      label: "unrecorded upload reference",
      body: {
        posterUrl:
          "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-unrecorded.png",
        posterPublicId: "khelo-league/event-poster-unrecorded",
      },
      status: 403,
    },
  ];

  for (const { label, body, status } of rejectedCreateCases) {
    const response = await server.api("/events", {
      method: "POST",
      body: validEventPayload(body),
    });
    assert.equal(response.status, status, label);
    assert.equal(response.data.success, false, label);
  }
  assert.equal(state.created.length, 0);

  const created = await server.api("/events", {
    method: "POST",
    body: validEventPayload({
      posterUrl: firstPoster.url,
      posterPublicId: firstPoster.publicId,
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.event.posterUrl, firstPoster.url);
  assert.equal(state.created[0].posterPublicId, firstPoster.publicId);
  const eventId = created.data.event.id;

  const otherUserAttach = await server.api(`/events/${eventId}`, {
    method: "PATCH",
    token: otherToken,
    body: {
      posterUrl: firstPoster.url,
      posterPublicId: firstPoster.publicId,
    },
  });
  assert.equal(otherUserAttach.status, 403);

  for (const body of [
    { posterUrl: legacyLocalUrl, posterPublicId: "khelo-league/event-poster-x" },
    { posterUrl: "/uploads/events/new-local.png" },
    { posterUrl: "https://example.com/replacement.jpg" },
    {
      posterUrl: otherPoster.url,
      posterPublicId: otherPoster.publicId,
    },
  ]) {
    const rejected = await server.api(`/events/${eventId}`, {
      method: "PATCH",
      body,
    });
    assert.ok(
      rejected.status === 400 || rejected.status === 403,
      `expected poster rejection for ${JSON.stringify(body)}`,
    );
  }
  assert.equal(state.updates.length, 0);

  const replaced = await server.api(`/events/${eventId}`, {
    method: "PATCH",
    body: {
      posterUrl: secondPoster.url,
      posterPublicId: secondPoster.publicId,
    },
  });
  assert.equal(replaced.status, 200);
  assert.equal(replaced.data.event.posterUrl, secondPoster.url);
  assert.equal(state.updates.at(-1).update.$set.posterPublicId, secondPoster.publicId);

  // The same user may reuse their own recorded upload on another event.
  const reuseOwnUpload = await server.api("/events", {
    method: "POST",
    body: validEventPayload({
      posterUrl: secondPoster.url,
      posterPublicId: secondPoster.publicId,
    }),
  });
  assert.equal(reuseOwnUpload.status, 201);
});

test("existing legacy local and older Cloudinary posters stay editable without accepting new legacy paths", async (t) => {
  const state = {
    events: [
      makeEvent({
        _id: "507f1f77bcf86cd799439101",
        posterUrl: legacyLocalUrl,
        posterPublicId: null,
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439102",
        posterUrl: legacyCloudUrl,
        posterPublicId: legacyCloudPublicId,
      }),
    ],
    posterUploads: [],
    uploads: [],
    created: [],
    updates: [],
    destroyed: [],
    nextId: 201,
  };
  const server = await startServer(t, state);

  const legacyRead = await server.api("/events/507f1f77bcf86cd799439101");
  assert.equal(legacyRead.status, 200);
  assert.equal(legacyRead.data.event.posterUrl, legacyLocalUrl);

  const legacyTitleUpdate = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "PATCH",
    body: { title: "Updated legacy title" },
  });
  assert.equal(legacyTitleUpdate.status, 200);
  assert.equal(legacyTitleUpdate.data.event.posterUrl, legacyLocalUrl);

  const legacySamePosterUpdate = await server.api(
    "/events/507f1f77bcf86cd799439101",
    {
      method: "PATCH",
      body: { posterUrl: legacyLocalUrl },
    },
  );
  assert.equal(legacySamePosterUpdate.status, 200);
  assert.equal(legacySamePosterUpdate.data.event.posterUrl, legacyLocalUrl);

  const legacyWithReference = await server.api(
    "/events/507f1f77bcf86cd799439101",
    {
      method: "PATCH",
      body: {
        posterUrl: legacyLocalUrl,
        posterPublicId: "khelo-league/event-poster-attached",
      },
    },
  );
  assert.equal(legacyWithReference.status, 400);

  const legacyReplacement = await server.api(
    "/events/507f1f77bcf86cd799439101",
    {
      method: "PATCH",
      body: { posterUrl: "/uploads/events/other-legacy.png" },
    },
  );
  assert.equal(legacyReplacement.status, 400);

  const legacyExternalReplacement = await server.api(
    "/events/507f1f77bcf86cd799439101",
    {
      method: "PATCH",
      body: { posterUrl: "https://example.com/poster.jpg" },
    },
  );
  assert.equal(legacyExternalReplacement.status, 400);

  const cloudinaryRead = await server.api("/events/507f1f77bcf86cd799439102");
  assert.equal(cloudinaryRead.status, 200);
  assert.equal(cloudinaryRead.data.event.posterUrl, legacyCloudUrl);

  const cloudinaryTitleUpdate = await server.api(
    "/events/507f1f77bcf86cd799439102",
    {
      method: "PATCH",
      body: { title: "Updated Cloudinary title" },
    },
  );
  assert.equal(cloudinaryTitleUpdate.status, 200);
  assert.equal(cloudinaryTitleUpdate.data.event.posterUrl, legacyCloudUrl);

  const cloudinarySamePosterUpdate = await server.api(
    "/events/507f1f77bcf86cd799439102",
    {
      method: "PATCH",
      body: { posterUrl: legacyCloudUrl },
    },
  );
  assert.equal(cloudinarySamePosterUpdate.status, 200);
  assert.equal(cloudinarySamePosterUpdate.data.event.posterUrl, legacyCloudUrl);
  assert.equal(
    state.updates.at(-1).update.$set.posterPublicId,
    legacyCloudPublicId,
  );

  const cloudinarySamePosterWithReference = await server.api(
    "/events/507f1f77bcf86cd799439102",
    {
      method: "PATCH",
      body: {
        posterUrl: legacyCloudUrl,
        posterPublicId: legacyCloudPublicId,
      },
    },
  );
  assert.equal(cloudinarySamePosterWithReference.status, 200);

  const cloudinaryWrongReference = await server.api(
    "/events/507f1f77bcf86cd799439102",
    {
      method: "PATCH",
      body: {
        posterUrl: legacyCloudUrl,
        posterPublicId: "khelo-league/event-poster-other",
      },
    },
  );
  assert.equal(cloudinaryWrongReference.status, 400);

  // Existing legacy references were never deleted by validation or edits.
  assert.equal(
    state.events.find((event) => event._id === "507f1f77bcf86cd799439101")
      .posterUrl,
    legacyLocalUrl,
  );
  assert.equal(state.destroyed.length, 0);
});

test("poster upload endpoint rejects unsupported formats and verifies real image signatures", async (t) => {
  const state = {
    events: [],
    posterUploads: [],
    uploads: [],
    created: [],
    updates: [],
    destroyed: [],
    nextId: 201,
  };
  const server = await startServer(t, state);

  const anonymous = await server.upload(PNG_BYTES, "image/png", null);
  assert.equal(anonymous.status, 401);

  for (const [buffer, contentType] of [
    [WEBP_BYTES, "image/webp"],
    [GIF_BYTES, "image/gif"],
    [SVG_BYTES, "image/svg+xml"],
    [PDF_BYTES, "application/pdf"],
    [Buffer.from("not really a png"), "image/png"],
    [PNG_BYTES, "image/jpeg"],
    [JPG_BYTES, "image/png"],
    [JPG_BYTES, "image/webp"],
    [Buffer.alloc(2 * 1024 * 1024 + 1, 0x89), "image/png"],
  ]) {
    const response = await server.upload(buffer, contentType);
    assert.equal(
      response.status,
      400,
      `expected 400 for ${contentType} with ${buffer.length} bytes`,
    );
    assert.equal(response.data.success, false);
  }
  assert.equal(state.uploads.length, 0);
  assert.equal(state.posterUploads.length, 0);

  const exactLimit = Buffer.concat([
    PNG_BYTES,
    Buffer.alloc(2 * 1024 * 1024 - PNG_BYTES.length),
  ]);
  const accepted = await server.upload(exactLimit, "image/png");
  assert.equal(accepted.status, 201);
  assert.match(accepted.data.url, /^https:\/\/res\.cloudinary\.com\/test-cloud\//);
  assert.match(accepted.data.publicId, /^khelo-league\/event-poster-/);
  assert.equal(state.uploads.length, 1);
  assert.equal(state.posterUploads.length, 1);
  assert.equal(state.posterUploads[0].userId, ownerId);
});
