import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "profile-test-secret-that-is-never-used-outside-tests-1234567890",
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
const { default: User } = await import("../src/models/User.js");
const { signAuthToken } = await import("../src/utils/auth-token.js");
const { v2: cloudinary } = await import("cloudinary");

const userId = "507f1f77bcf86cd799439011";
const otherUserId = "507f1f77bcf86cd799439012";
const userToken = signAuthToken({ _id: userId, role: "User" });

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]);

function installMocks(t, state) {
  const originals = {
    userFindById: User.findById,
    userFindByIdAndUpdate: User.findByIdAndUpdate,
    userExists: User.exists,
    eventExists: Event.exists,
    uploadStream: cloudinary.uploader.upload_stream,
    destroy: cloudinary.uploader.destroy,
  };
  const calls = [];
  const uploads = [];
  const destroys = [];

  User.findById = async (id) => state.users.get(String(id)) ?? null;
  User.exists = async (query = {}) => {
    for (const user of state.users.values()) {
      if (
        query.profileImagePublicId &&
        user.profileImagePublicId === query.profileImagePublicId
      ) {
        return { _id: user._id };
      }
    }
    return null;
  };
  Event.exists = async (query = {}) => {
    if (query.posterPublicId && state.eventPosterRefs.has(query.posterPublicId)) {
      return { _id: "event-ref" };
    }
    return null;
  };
  User.findByIdAndUpdate = async (id, update) => {
    if (state.failNextUpdate) {
      state.failNextUpdate = false;
      throw new Error("database unavailable");
    }
    const user = state.users.get(String(id));
    if (!user) return null;
    calls.push(`update:${id}`);
    const updated = { ...user, ...update.$set };
    state.users.set(String(id), updated);
    return updated;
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
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
      const extension = isJpeg ? "jpg" : "png";
      const publicId = `${options.folder}/${options.public_id}`;
      callback(null, {
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${publicId}.${extension}`,
        public_id: publicId,
        resource_type: "image",
      });
    });
    return stream;
  };

  cloudinary.uploader.destroy = async (publicId) => {
    destroys.push(publicId);
    calls.push(`destroy:${publicId}`);
    if (state.destroyThrows) throw new Error("cloudinary unavailable");
    return { result: "ok" };
  };

  t.after(() => {
    User.findById = originals.userFindById;
    User.findByIdAndUpdate = originals.userFindByIdAndUpdate;
    User.exists = originals.userExists;
    Event.exists = originals.eventExists;
    cloudinary.uploader.upload_stream = originals.uploadStream;
    cloudinary.uploader.destroy = originals.destroy;
  });

  return { calls, uploads, destroys };
}

async function startTestServer(t, state) {
  const mocks = installMocks(t, state);
  const app = createApp();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, "127.0.0.1", () => resolve(started));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  return {
    ...mocks,
    async upload(buffer, contentType, token = userToken) {
      const response = await fetch(`${baseUrl}/auth/me/profile-image`, {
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
    async remove(token = userToken) {
      const response = await fetch(`${baseUrl}/auth/me/profile-image`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return {
        status: response.status,
        data: await response.json().catch(() => null),
      };
    },
    async me(token = userToken) {
      const response = await fetch(`${baseUrl}/auth/me`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return {
        status: response.status,
        data: await response.json().catch(() => null),
      };
    },
  };
}

function baseState() {
  return {
    users: new Map([
      [
        userId,
        {
          _id: userId,
          fullName: "Profile User",
          email: "profile@example.com",
          role: "User",
          emailVerified: true,
          accountStatus: "active",
          profileImageUrl: null,
          profileImagePublicId: null,
        },
      ],
      [
        otherUserId,
        {
          _id: otherUserId,
          fullName: "Other User",
          email: "other@example.com",
          role: "User",
          emailVerified: true,
          accountStatus: "active",
        },
      ],
    ]),
    eventPosterRefs: new Set(),
    failNextUpdate: false,
    destroyThrows: false,
  };
}

test("profile image upload validates files and stores Cloudinary URL and public id", async (t) => {
  const state = baseState();
  const server = await startTestServer(t, state);

  const anonymous = await server.upload(PNG_BYTES, "image/png", null);
  assert.equal(anonymous.status, 401);

  for (const [buffer, type] of [
    [Buffer.from("<svg></svg>"), "image/svg+xml"],
    [
      Buffer.concat([
        Buffer.from("RIFF"),
        Buffer.from([0x24, 0, 0, 0]),
        Buffer.from("WEBP"),
        Buffer.from([0x56, 0x50, 0x38, 0x20]),
      ]),
      "image/webp",
    ],
    [Buffer.from("GIF89a"), "image/gif"],
    [Buffer.from("not an image"), "image/png"],
    [Buffer.from("%PDF-1.7"), "application/pdf"],
    [Buffer.alloc(2 * 1024 * 1024 + 1, 0x89), "image/png"],
  ]) {
    const rejected = await server.upload(buffer, type);
    assert.equal(rejected.status, 400, `expected 400 for ${type}`);
    assert.equal(rejected.data.success, false);
  }
  assert.equal(server.uploads.length, 0);
  assert.equal(state.users.get(userId).profileImageUrl, null);

  const uploaded = await server.upload(PNG_BYTES, "image/png");
  assert.equal(uploaded.status, 200);
  assert.equal(uploaded.data.success, true);
  assert.match(uploaded.data.url, /^https:\/\/res\.cloudinary\.com\/test-cloud\//);
  assert.equal(uploaded.data.user.profileImageUrl, uploaded.data.url);
  assert.equal(uploaded.data.user.profileImagePublicId, undefined);

  const stored = state.users.get(userId);
  assert.equal(stored.profileImageUrl, uploaded.data.url);
  assert.match(stored.profileImagePublicId, /^khelo-league\/profile-picture-[0-9a-f-]+$/);
  assert.equal(server.uploads.length, 1);
  assert.equal(server.uploads[0].options.folder, "khelo-league");
  assert.equal(server.uploads[0].options.resource_type, "image");
  assert.equal(server.uploads[0].options.quality, "auto:good");
  assert.equal(server.uploads[0].buffer.equals(PNG_BYTES), true);

  const me = await server.me();
  assert.equal(me.status, 200);
  assert.equal(me.data.user.profileImageUrl, uploaded.data.url);

  // Exact 2 MB is accepted.
  const exactLimit = Buffer.concat([
    PNG_BYTES,
    Buffer.alloc(2 * 1024 * 1024 - PNG_BYTES.length),
  ]);
  const replaced = await server.upload(exactLimit, "image/png");
  assert.equal(replaced.status, 200);
  assert.equal(server.uploads.at(-1).buffer.length, 2 * 1024 * 1024);

  const previousPublicId = stored.profileImagePublicId;
  const currentPublicId = state.users.get(userId).profileImagePublicId;
  assert.notEqual(currentPublicId, previousPublicId);
  assert.deepEqual(server.destroys, [previousPublicId]);
  assert.equal(server.calls.at(-2), `update:${userId}`);
  assert.equal(server.calls.at(-1), `destroy:${previousPublicId}`);

  // Replacing with a JPG works and preserves the previous image only if referenced.
  state.eventPosterRefs.add(currentPublicId);
  const jpgUpload = await server.upload(JPG_BYTES, "image/jpeg");
  assert.equal(jpgUpload.status, 200);
  assert.equal(server.destroys.length, 1);
  state.eventPosterRefs.delete(currentPublicId);

  // Removing the picture clears both fields and deletes the Cloudinary image.
  const beforeRemovePublicId = state.users.get(userId).profileImagePublicId;
  const removed = await server.remove();
  assert.equal(removed.status, 200);
  assert.equal(removed.data.user.profileImageUrl, null);
  assert.equal(state.users.get(userId).profileImageUrl, null);
  assert.equal(state.users.get(userId).profileImagePublicId, null);
  assert.equal(server.destroys.at(-1), beforeRemovePublicId);
});

test("profile image upload cleans up the new image when saving the user fails and tolerates cleanup errors", async (t) => {
  const state = baseState();
  state.users.get(userId).profileImageUrl =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/khelo-league/profile-picture-existing.jpg";
  state.users.get(userId).profileImagePublicId =
    "khelo-league/profile-picture-existing";
  const server = await startTestServer(t, state);

  state.failNextUpdate = true;
  const failed = await server.upload(PNG_BYTES, "image/png");
  assert.equal(failed.status, 500);
  // The newly uploaded image is cleaned up, while the existing profile image stays.
  assert.equal(server.destroys.length, 1);
  assert.notEqual(server.destroys[0], "khelo-league/profile-picture-existing");
  assert.equal(state.users.get(userId).profileImagePublicId, "khelo-league/profile-picture-existing");

  state.destroyThrows = true;
  const replaced = await server.upload(PNG_BYTES, "image/png");
  assert.equal(replaced.status, 200);
  assert.equal(
    state.users.get(userId).profileImagePublicId.startsWith("khelo-league/profile-picture-"),
    true,
  );
});
