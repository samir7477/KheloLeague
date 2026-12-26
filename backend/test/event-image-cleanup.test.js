import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "cleanup-test-secret-that-is-never-used-outside-tests-1234567890",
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
const { default: Report } = await import("../src/models/Report.js");
const { signAuthToken } = await import("../src/utils/auth-token.js");
const { v2: cloudinary } = await import("cloudinary");

const ownerId = "507f1f77bcf86cd799439011";
const otherId = "507f1f77bcf86cd799439012";
const adminId = "507f1f77bcf86cd799439013";
const ownerToken = signAuthToken({ _id: ownerId, role: "User" });
const otherToken = signAuthToken({ _id: otherId, role: "User" });
const adminToken = signAuthToken({ _id: adminId, role: "Admin" });

function makeEvent(overrides = {}) {
  const now = new Date("2026-12-20T10:00:00.000Z");
  return {
    _id: overrides._id ?? "507f1f77bcf86cd799439101",
    userId: overrides.userId ?? ownerId,
    title: overrides.title ?? "Existing Cloudinary Event",
    description: "A local community sports event.",
    eventDate: new Date("2027-03-01T00:00:00.000Z"),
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
    title: "New Cloudinary Poster Event",
    description: "An event created with a Cloudinary poster reference.",
    eventDate: "2027-04-10",
    startTime: "10:00",
    venueName: "Community Ground",
    villageTownCity: "Satara",
    district: "Satara",
    state: "Maharashtra",
    posterUrl:
      "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-created1.jpg",
    posterPublicId: "khelo-league/event-poster-created1",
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
    posterUploadFindOne: PosterUpload.findOne,
    userFindById: User.findById,
    userExists: User.exists,
    reportUpdateMany: Report.updateMany,
    uploadDestroy: cloudinary.uploader.destroy,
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

  let nextId = 201;
  state.failNextUpdate = false;

  User.findById = async (id) => users.get(String(id)) ?? null;
  User.exists = async ({ profileImagePublicId } = {}) =>
    [...users.values()].some(
      (user) => user.profileImagePublicId === profileImagePublicId,
    )
      ? { _id: "user-ref" }
      : null;

  Event.findById = (id) => {
    const event = state.events.find((item) => String(item._id) === String(id)) ?? null;
    if (!event) {
      return { lean: async () => null };
    }
    return {
      ...event,
      lean: async () => event,
    };
  };

  Event.create = async (data) => {
    const now = new Date();
    const event = {
      _id: `507f1f77bcf86cd799439${nextId++}`,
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
    if (state.failNextUpdate) {
      state.failNextUpdate = false;
      return null;
    }
    const index = state.events.findIndex((item) => String(item._id) === String(id));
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
    const index = state.events.findIndex((item) => String(item._id) === String(id));
    if (index === -1) return null;
    const [deleted] = state.events.splice(index, 1);
    calls.push(`delete:${id}`);
    return deleted;
  };

  Event.exists = async (query = {}) => {
    if (query.posterPublicId) {
      const found = state.events.find(
        (event) => event.posterPublicId === query.posterPublicId,
      );
      return found ? { _id: found._id } : null;
    }
    return null;
  };

  PosterUpload.findOne = (query = {}) => ({
    lean: async () =>
      (state.posterUploads ?? []).find(
        (upload) => upload.publicId === query.publicId,
      ) ?? null,
  });

  Report.updateMany = async (filter, update) => {
    state.reportUpdates.push({ filter, update });
    return { modifiedCount: 0 };
  };

  cloudinary.uploader.destroy = async (publicId) => {
    calls.push(`destroy:${publicId}`);
    if (state.destroyThrows) throw new Error("cloudinary unavailable");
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
    PosterUpload.findOne = originals.posterUploadFindOne;
    User.findById = originals.userFindById;
    User.exists = originals.userExists;
    Report.updateMany = originals.reportUpdateMany;
    cloudinary.uploader.destroy = originals.uploadDestroy;
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  return {
    calls,
    async api(path, { method = "GET", body, token } = {}) {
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
  };
}

test("event create/update/delete saves Cloudinary references and cleans up old images safely", async (t) => {
  const oldPublicId = "khelo-league/event-poster-oldimage1";
  const oldUrl =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-oldimage1.jpg";
  const newPublicId = "khelo-league/event-poster-newimage1";
  const newUrl =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-newimage1.png";
  const state = {
    events: [
      makeEvent({
        _id: "507f1f77bcf86cd799439101",
        posterUrl: oldUrl,
        posterPublicId: oldPublicId,
      }),
      makeEvent({
        _id: "507f1f77bcf86cd799439102",
        userId: otherId,
        posterUrl: "/uploads/events/legacy-local.png",
        posterPublicId: null,
      }),
    ],
    posterUploads: [
      {
        userId: ownerId,
        publicId: "khelo-league/event-poster-created1",
        url: "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-created1.jpg",
      },
      {
        userId: ownerId,
        publicId: newPublicId,
        url: newUrl,
      },
    ],
    created: [],
    updates: [],
    reportUpdates: [],
  };
  const server = await startServer(t, state);

  // Create stores both the secure URL and public id.
  const created = await server.api("/events", {
    method: "POST",
    token: ownerToken,
    body: validEventPayload(),
  });
  assert.equal(created.status, 201);
  assert.equal(
    created.data.event.posterUrl,
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-created1.jpg",
  );
  assert.equal(state.created.at(-1).posterPublicId, "khelo-league/event-poster-created1");

  // Existing legacy local poster URLs are preserved and served as-is.
  const legacyGet = await server.api("/events/507f1f77bcf86cd799439102", {
    token: otherToken,
  });
  assert.equal(legacyGet.status, 200);
  assert.equal(legacyGet.data.event.posterUrl, "/uploads/events/legacy-local.png");

  const legacyUpdate = await server.api("/events/507f1f77bcf86cd799439102", {
    method: "PATCH",
    token: otherToken,
    body: { title: "Legacy Event Updated" },
  });
  assert.equal(legacyUpdate.status, 200);
  assert.equal(legacyUpdate.data.event.posterUrl, "/uploads/events/legacy-local.png");
  assert.equal(
    server.calls.some((entry) => entry.startsWith("destroy:")),
    false,
  );

  // Validation failure does not update the event or delete the old image.
  const invalidReplacement = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "PATCH",
    token: ownerToken,
    body: {
      posterUrl: newUrl,
      posterPublicId: "khelo-league/event-poster-mismatch",
    },
  });
  assert.equal(invalidReplacement.status, 400);
  assert.equal(
    server.calls.some((entry) => entry.startsWith("destroy:")),
    false,
  );

  // Database failure during replacement does not delete the old image.
  state.failNextUpdate = true;
  const failedReplacement = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "PATCH",
    token: ownerToken,
    body: { posterUrl: newUrl, posterPublicId: newPublicId },
  });
  assert.equal(failedReplacement.status, 404);
  assert.equal(
    server.calls.some((entry) => entry.startsWith("destroy:")),
    false,
  );

  // Successful replacement updates the reference before cleaning up the old image.
  const replacement = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "PATCH",
    token: ownerToken,
    body: { posterUrl: newUrl, posterPublicId: newPublicId },
  });
  assert.equal(replacement.status, 200);
  assert.equal(replacement.data.event.posterUrl, newUrl);
  assert.equal(
    server.calls.at(-2),
    "update:507f1f77bcf86cd799439101",
  );
  assert.equal(server.calls.at(-1), `destroy:${oldPublicId}`);

  // Updating unrelated fields keeps the stored Cloudinary reference and image.
  state.updates.length = 0;
  const titleUpdate = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "PATCH",
    token: ownerToken,
    body: { title: "Updated Cloudinary Title" },
  });
  assert.equal(titleUpdate.status, 200);
  assert.equal(state.updates[0].update.$set.posterUrl, undefined);
  assert.equal(state.updates[0].update.$set.posterPublicId, undefined);
  assert.equal(
    server.calls.at(-1).startsWith("destroy:"),
    false,
  );

  // Existing event delete cleans up its Cloudinary image after deletion succeeds.
  state.destroyThrows = false;
  const deleted = await server.api("/events/507f1f77bcf86cd799439101", {
    method: "DELETE",
    token: ownerToken,
  });
  assert.equal(deleted.status, 200);
  assert.equal(server.calls.at(-2), "delete:507f1f77bcf86cd799439101");
  assert.equal(server.calls.at(-1), `destroy:${newPublicId}`);

  // Replacing an image still referenced elsewhere keeps the shared image.
  const sharedId = "khelo-league/event-poster-sharedimage";
  const sharedUrl =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-sharedimage.jpg";
  state.events.push(
    makeEvent({
      _id: "507f1f77bcf86cd799439103",
      posterUrl: sharedUrl,
      posterPublicId: sharedId,
    }),
  );
  state.events.push(
    makeEvent({
      _id: "507f1f77bcf86cd799439104",
      userId: otherId,
      posterUrl: sharedUrl,
      posterPublicId: sharedId,
    }),
  );
  const sharedReplacement = await server.api("/events/507f1f77bcf86cd799439103", {
    method: "PATCH",
    token: ownerToken,
    body: { posterUrl: newUrl, posterPublicId: newPublicId },
  });
  assert.equal(sharedReplacement.status, 200);
  assert.equal(
    server.calls.at(-1).startsWith("destroy:"),
    false,
  );

  // Deleting an event still succeeds even if Cloudinary cleanup fails.
  state.destroyThrows = true;
  const deleteWithCleanupFailure = await server.api(
    "/events/507f1f77bcf86cd799439103",
    { method: "DELETE", token: ownerToken },
  );
  assert.equal(deleteWithCleanupFailure.status, 200);
  assert.equal(deleteWithCleanupFailure.data.success, true);
});

test("admin event deletion cleans up the poster reference when unreferenced", async (t) => {
  const publicId = "khelo-league/event-poster-adminimage";
  const url =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/event-poster-adminimage.jpg";
  const state = {
    events: [
      makeEvent({
        _id: "507f1f77bcf86cd799439101",
        posterUrl: url,
        posterPublicId: publicId,
      }),
    ],
    created: [],
    updates: [],
    reportUpdates: [],
  };
  const server = await startServer(t, state);

  const deleted = await server.api("/admin/events/507f1f77bcf86cd799439101", {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(deleted.status, 200);
  assert.equal(server.calls.at(-2), "delete:507f1f77bcf86cd799439101");
  assert.equal(server.calls.at(-1), `destroy:${publicId}`);
});
