import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "poster-test-secret-that-is-never-used-outside-tests-1234567890",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-api-key",
  CLOUDINARY_API_SECRET: "test-api-secret",
});

const { v2: cloudinary } = await import("cloudinary");
const { env } = await import("../src/config/env.js");
const { default: Event } = await import("../src/models/Event.js");
const { default: PosterUpload } = await import("../src/models/PosterUpload.js");
const { default: User } = await import("../src/models/User.js");
const {
  MAX_IMAGE_BYTES,
  MAX_POSTER_BYTES,
  cleanupUnreferencedEventPoster,
  cleanupUnreferencedImage,
  saveEventPoster,
  saveProfileImage,
  validateImageUpload,
} = await import("../src/services/image-storage.service.js");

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

const uploadOwnerId = "507f1f77bcf86cd799439011";

function stubPosterUploadRecords(t) {
  const records = [];
  const originalCreate = PosterUpload.create;

  PosterUpload.create = async (data) => {
    records.push({ ...data });
    return { ...data };
  };
  t.after(() => {
    PosterUpload.create = originalCreate;
  });

  return records;
}

function installCloudinaryStub(t) {
  const originalUploadStream = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;
  const uploadCalls = [];
  const destroyCalls = [];
  let destroyResult = "ok";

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
      uploadCalls.push({ options, buffer });
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
      const extension = isJpeg ? "jpg" : "png";
      const publicId = `${options.folder}/${options.public_id}`;
      callback(null, {
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${publicId}.${extension}`,
        public_id: publicId,
        width: 1200,
        height: 800,
        format: extension,
        resource_type: "image",
      });
    });

    return stream;
  };

  cloudinary.uploader.destroy = async (publicId, options) => {
    destroyCalls.push({ publicId, options });
    if (destroyResult === "throw") throw new Error("cloudinary down");
    return { result: destroyResult };
  };

  t.after(() => {
    cloudinary.uploader.upload_stream = originalUploadStream;
    cloudinary.uploader.destroy = originalDestroy;
  });

  return {
    uploadCalls,
    destroyCalls,
    setDestroyResult(value) {
      destroyResult = value;
    },
  };
}

test("image validation accepts JPG and PNG including exactly 2 MB and rejects invalid files", () => {
  assert.equal(MAX_POSTER_BYTES, 2 * 1024 * 1024);
  assert.equal(MAX_IMAGE_BYTES, 2 * 1024 * 1024);

  assert.equal(validateImageUpload(JPG_BYTES, "image/jpeg").mime, "image/jpeg");
  assert.equal(validateImageUpload(JPG_BYTES, "image/jpg").mime, "image/jpeg");
  assert.equal(validateImageUpload(JPG_BYTES, "application/octet-stream").mime, "image/jpeg");
  assert.equal(validateImageUpload(PNG_BYTES, "image/png").mime, "image/png");

  const exactLimit = Buffer.concat([
    PNG_BYTES,
    Buffer.alloc(MAX_IMAGE_BYTES - PNG_BYTES.length),
  ]);
  assert.equal(exactLimit.length, MAX_IMAGE_BYTES);
  assert.equal(validateImageUpload(exactLimit, "image/png").mime, "image/png");

  const overLimit = Buffer.concat([PNG_BYTES, Buffer.alloc(MAX_IMAGE_BYTES)]);
  assert.throws(() => validateImageUpload(overLimit, "image/png"), {
    statusCode: 400,
    message: /2 MB/,
  });

  assert.throws(() => validateImageUpload(Buffer.alloc(0), "image/png"), {
    statusCode: 400,
  });
  assert.throws(() => validateImageUpload(WEBP_BYTES, "image/webp"), {
    statusCode: 400,
    message: /JPG, JPEG, or PNG/,
  });
  assert.throws(() => validateImageUpload(GIF_BYTES, "image/gif"), {
    statusCode: 400,
    message: /JPG, JPEG, or PNG/,
  });
  assert.throws(() => validateImageUpload(SVG_BYTES, "image/svg+xml"), {
    statusCode: 400,
    message: /JPG, JPEG, or PNG/,
  });
  assert.throws(() => validateImageUpload(PDF_BYTES, "application/pdf"), {
    statusCode: 400,
    message: /JPG, JPEG, or PNG/,
  });

  // Renamed non-images and mismatched declared MIME types are rejected.
  assert.throws(
    () => validateImageUpload(Buffer.from("not really a png"), "image/png"),
    { statusCode: 400, message: /JPG, JPEG, or PNG/ },
  );
  assert.throws(() => validateImageUpload(PNG_BYTES, "image/jpeg"), {
    statusCode: 400,
    message: /does not match/,
  });
  assert.throws(() => validateImageUpload(JPG_BYTES, "image/png"), {
    statusCode: 400,
    message: /does not match/,
  });
  assert.throws(() => validateImageUpload(JPG_BYTES, "image/webp"), {
    statusCode: 400,
    message: /JPG, JPEG, or PNG/,
  });
});

test("poster and profile uploads use Cloudinary folder, secure URLs, compression, and unique public IDs", async (t) => {
  const cloud = installCloudinaryStub(t);
  const records = stubPosterUploadRecords(t);

  const jpg = await saveEventPoster(JPG_BYTES, "image/jpeg", uploadOwnerId);
  assert.match(jpg.url, /^https:\/\/res\.cloudinary\.com\/test-cloud\//);
  assert.match(jpg.publicId, /^khelo-league\/event-poster-[0-9a-f-]+$/);
  assert.equal(jpg.mime, "image/jpeg");

  const exactLimit = Buffer.concat([
    PNG_BYTES,
    Buffer.alloc(MAX_IMAGE_BYTES - PNG_BYTES.length),
  ]);
  const png = await saveEventPoster(
    exactLimit,
    "image/png",
    uploadOwnerId,
  );
  assert.match(png.publicId, /^khelo-league\/event-poster-[0-9a-f-]+$/);
  assert.notEqual(png.publicId, jpg.publicId);
  assert.equal(png.url.startsWith("https://"), true);

  assert.equal(records.length, 2);
  assert.deepEqual(records[0], {
    userId: uploadOwnerId,
    publicId: jpg.publicId,
    url: jpg.url,
  });
  assert.deepEqual(records[1], {
    userId: uploadOwnerId,
    publicId: png.publicId,
    url: png.url,
  });

  const profile = await saveProfileImage(PNG_BYTES, "image/png");
  assert.match(profile.publicId, /^khelo-league\/profile-picture-[0-9a-f-]+$/);
  assert.equal(records.length, 2);

  assert.equal(cloud.uploadCalls.length, 3);
  for (const call of cloud.uploadCalls) {
    assert.equal(call.options.folder, "khelo-league");
    assert.equal(call.options.resource_type, "image");
    assert.equal(call.options.quality, "auto:good");
    assert.equal(call.options.overwrite, false);
    assert.equal(call.options.fetch_format, undefined);
    assert.equal(call.options.format, undefined);
    assert.equal(typeof call.options.public_id, "string");
  }
  assert.equal(cloud.uploadCalls[0].buffer.equals(JPG_BYTES), true);
  assert.equal(cloud.uploadCalls[1].buffer.length, MAX_IMAGE_BYTES);
  assert.equal(cloud.uploadCalls[1].buffer.equals(exactLimit), true);
  assert.notEqual(
    cloud.uploadCalls[0].options.public_id,
    cloud.uploadCalls[1].options.public_id,
  );
});

test("cleanup only deletes unreferenced managed images and tolerates failures", async (t) => {
  const cloud = installCloudinaryStub(t);
  const originalEventExists = Event.exists;
  const originalUserExists = User.exists;
  const referencedByEvent = "khelo-league/event-poster-referenced-event";
  const referencedByUser = "khelo-league/profile-picture-referenced-user";

  Event.exists = async (query) => {
    if (query?.posterPublicId === referencedByEvent) return { _id: "event-ref" };
    return null;
  };
  User.exists = async (query) => {
    if (query?.profileImagePublicId === referencedByUser) return { _id: "user-ref" };
    return null;
  };
  t.after(() => {
    Event.exists = originalEventExists;
    User.exists = originalUserExists;
  });

  assert.equal(
    await cleanupUnreferencedImage("khelo-league/event-poster-unreferenced"),
    true,
  );
  assert.equal(cloud.destroyCalls.at(-1).publicId, "khelo-league/event-poster-unreferenced");
  assert.equal(cloud.destroyCalls.at(-1).options.resource_type, "image");
  assert.equal(cloud.destroyCalls.at(-1).options.invalidate, true);

  assert.equal(await cleanupUnreferencedImage(referencedByEvent), false);
  assert.equal(await cleanupUnreferencedImage(referencedByUser), false);
  assert.equal(await cleanupUnreferencedImage("other-folder/asset"), false);
  assert.equal(await cleanupUnreferencedImage("/uploads/events/legacy.png"), false);
  assert.equal(cloud.destroyCalls.length, 1);

  cloud.setDestroyResult("throw");
  assert.equal(
    await cleanupUnreferencedImage("khelo-league/event-poster-destroy-fails"),
    false,
  );
});

test("legacy poster cleanup safely ignores missing files and path traversal", async (t) => {
  const originalEventExists = Event.exists;
  Event.exists = async () => null;
  t.after(() => {
    Event.exists = originalEventExists;
  });

  assert.equal(
    await cleanupUnreferencedEventPoster({
      posterUrl: "/uploads/events/does-not-exist.png",
    }),
    false,
  );
  assert.equal(
    await cleanupUnreferencedEventPoster({
      posterUrl: "/uploads/events/../../package.json",
    }),
    false,
  );
  assert.equal(
    await cleanupUnreferencedEventPoster({
      posterUrl: "https://example.com/poster.jpg",
    }),
    false,
  );
  assert.equal(await cleanupUnreferencedEventPoster({}), false);
});

test("poster upload owns the asset and rolls back the upload when recording fails", async (t) => {
  const cloud = installCloudinaryStub(t);
  const originalCreate = PosterUpload.create;

  PosterUpload.create = async () => {
    throw new Error("database unavailable");
  };
  t.after(() => {
    PosterUpload.create = originalCreate;
  });

  await assert.rejects(
    () => saveEventPoster(PNG_BYTES, "image/png", uploadOwnerId),
    { statusCode: 502 },
  );
  assert.equal(cloud.uploadCalls.length, 1);
  assert.equal(cloud.destroyCalls.length, 1);
  assert.match(cloud.destroyCalls[0].publicId, /^khelo-league\/event-poster-/);
});

test("uploads fail clearly when Cloudinary credentials are missing", async () => {
  const original = { ...env.cloudinary };
  env.cloudinary.cloudName = "";
  env.cloudinary.apiKey = "";
  env.cloudinary.apiSecret = "";

  try {
    await assert.rejects(
      () => saveEventPoster(PNG_BYTES, "image/png", uploadOwnerId),
      {
        statusCode: 503,
      },
    );
  } finally {
    Object.assign(env.cloudinary, original);
  }
});
