import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "mongodb-integration-secret-that-is-never-used-outside-tests-1234567890",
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

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function installCloudinaryStub(cloudinary, destroyed) {
  const originalUploadStream = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;

  cloudinary.uploader.upload_stream = (options, callback) => {
    const chunks = [];
    const stream = new Writable({
      write(chunk, _encoding, done) {
        chunks.push(Buffer.from(chunk));
        done();
      },
    });
    stream.on("finish", () => {
      const publicId = `${options.folder}/${options.public_id}`;
      callback(null, {
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${publicId}.png`,
        public_id: publicId,
        resource_type: "image",
      });
    });
    return stream;
  };

  cloudinary.uploader.destroy = async (publicId) => {
    destroyed.push(publicId);
    return { result: "ok" };
  };

  return () => {
    cloudinary.uploader.upload_stream = originalUploadStream;
    cloudinary.uploader.destroy = originalDestroy;
  };
}

test(
  "MongoDB integration: Cloudinary poster and profile image references survive real database operations",
  {
    skip: !process.env.MONGODB_TEST_URI,
    timeout: 60000,
  },
  async (t) => {
    const mongoose = (await import("mongoose")).default;
    const { createApp } = await import("../src/app.js");
    const { default: Event } = await import("../src/models/Event.js");
    const { default: User } = await import("../src/models/User.js");
    const { signAuthToken } = await import("../src/utils/auth-token.js");
    const { v2: cloudinary } = await import("cloudinary");
    const destroyed = [];
    const restoreCloudinary = installCloudinaryStub(cloudinary, destroyed);
    let server;

    await mongoose.connect(process.env.MONGODB_TEST_URI, {
      serverSelectionTimeoutMS: 20000,
    });

    const databaseName = mongoose.connection.name;
    assert.match(
      databaseName,
      /test/i,
      "MONGODB_TEST_URI must point to an isolated test database.",
    );

    try {
      await mongoose.connection.dropDatabase();

      const user = await User.create({
        fullName: "Integration Player",
        email: "integration-player@example.com",
        passwordHash: "not-used-in-this-test",
        role: "User",
        emailVerified: true,
        accountStatus: "active",
      });
      const token = signAuthToken(user);

      const legacyEvent = await Event.create({
        userId: user._id,
        title: "Legacy Local Poster Event",
        description: "An existing event with a local poster URL.",
        eventDate: new Date("2027-05-01T00:00:00.000Z"),
        startTime: "09:00",
        venueName: "Legacy Ground",
        villageTownCity: "Pune",
        district: "Pune",
        state: "Maharashtra",
        posterUrl: "/uploads/events/legacy-file.png",
        mapLocation: null,
        entryFee: 0,
        organiserName: "Legacy Organiser",
        contactNumber: "+91 98765 43210",
        approvalStatus: "approved",
      });

      const app = createApp();
      server = await new Promise((resolve) => {
        const started = app.listen(0, "127.0.0.1", () => resolve(started));
      });
      const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

      // Preserve an existing legacy URL that has no Cloudinary public id.
      const legacyResponse = await fetch(
        `${baseUrl}/events/${legacyEvent._id}`,
      );
      assert.equal(legacyResponse.status, 200);
      const legacyBody = await legacyResponse.json();
      assert.equal(legacyBody.event.posterUrl, "/uploads/events/legacy-file.png");

      async function api(path, { method = "GET", body, authToken = token } = {}) {
        const response = await fetch(`${baseUrl}${path}`, {
          method,
          headers: {
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        return {
          status: response.status,
          data: await response.json().catch(() => null),
        };
      }
      async function upload(
        path,
        buffer = PNG_BYTES,
        authToken = token,
        contentType = "image/png",
      ) {
        const response = await fetch(`${baseUrl}${path}`, {
          method: "POST",
          headers: {
            "Content-Type": contentType,
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: buffer,
        });
        return {
          status: response.status,
          data: await response.json().catch(() => null),
        };
      }

      // Upload a poster and create an event with its secure URL and public id.
      const posterUpload = await upload("/events/poster");
      assert.equal(posterUpload.status, 201);
      const poster1 = posterUpload.data;
      assert.match(poster1.url, /^https:\/\/res\.cloudinary\.com\//);
      assert.match(poster1.publicId, /^khelo-league\/event-poster-/);

      const eventPayload = {
        title: "Cloudinary Integration Event",
        description: "A real MongoDB integration event with an uploaded poster.",
        eventDate: "2027-06-10",
        startTime: "10:00",
        venueName: "Integration Ground",
        villageTownCity: "Satara",
        district: "Satara",
        state: "Maharashtra",
        posterUrl: poster1.url,
        posterPublicId: poster1.publicId,
        organiserName: "Integration Club",
        contactNumber: "+91 91234 56789",
      };
      const created = await api("/events", {
        method: "POST",
        body: eventPayload,
      });
      assert.equal(created.status, 201);
      const eventId = created.data.event.id;
      assert.equal(created.data.event.posterUrl, poster1.url);

      const storedEvent = await Event.findById(eventId).lean();
      assert.equal(storedEvent.posterUrl, poster1.url);
      assert.equal(storedEvent.posterPublicId, poster1.publicId);
      assert.equal(storedEvent.publishingStatus, "published");
      assert.equal(storedEvent.approvalStatus, undefined);

      // Existing publishing status and fields remain intact after unrelated edits.
      const titleUpdate = await api(`/events/${eventId}`, {
        method: "PATCH",
        body: { title: "Renamed Integration Event" },
      });
      assert.equal(titleUpdate.status, 200);
      const eventAfterTitle = await Event.findById(eventId).lean();
      assert.equal(eventAfterTitle.title, "Renamed Integration Event");
      assert.equal(eventAfterTitle.posterPublicId, poster1.publicId);
      assert.equal(eventAfterTitle.publishingStatus, "published");
      assert.equal(destroyed.length, 0);

      // Replace the poster: old image is destroyed only after the update succeeds.
      const replacementUpload = await upload("/events/poster");
      assert.equal(replacementUpload.status, 201);
      const poster2 = replacementUpload.data;
      const replacement = await api(`/events/${eventId}`, {
        method: "PATCH",
        body: { posterUrl: poster2.url, posterPublicId: poster2.publicId },
      });
      assert.equal(replacement.status, 200);
      const eventAfterReplace = await Event.findById(eventId).lean();
      assert.equal(eventAfterReplace.posterUrl, poster2.url);
      assert.equal(eventAfterReplace.posterPublicId, poster2.publicId);
      assert.deepEqual(destroyed, [poster1.publicId]);

      // Shared reference protection: another event keeps the same image alive.
      const sharedEvent = await api("/events", {
        method: "POST",
        body: {
          ...eventPayload,
          title: "Shared Poster Event",
          posterUrl: poster2.url,
          posterPublicId: poster2.publicId,
        },
      });
      assert.equal(sharedEvent.status, 201);
      const sharedId = sharedEvent.data.event.id;
      const deleteWithReference = await api(`/events/${eventId}`, {
        method: "DELETE",
      });
      assert.equal(deleteWithReference.status, 200);
      assert.deepEqual(destroyed, [poster1.publicId]);
      assert.equal(await Event.findById(eventId), null);

      // Once the last referencing event is deleted, cleanup deletes the image.
      const deleteLastReference = await api(`/events/${sharedId}`, {
        method: "DELETE",
      });
      assert.equal(deleteLastReference.status, 200);
      assert.deepEqual(destroyed, [poster1.publicId, poster2.publicId]);

      // Invalid uploads are rejected before Cloudinary or MongoDB writes.
      const invalidUpload = await upload(
        "/events/poster",
        Buffer.from("<svg></svg>"),
        token,
        "image/svg+xml",
      );
      assert.equal(invalidUpload.status, 400);
      const uploadCountBeforeProfile = destroyed.length;

      // Profile picture upload, replacement, and removal with real MongoDB storage.
      const profileUpload = await upload("/auth/me/profile-image");
      assert.equal(profileUpload.status, 200);
      const profile1Url = profileUpload.data.url;
      const userAfterProfile = await User.findById(user._id).lean();
      assert.equal(userAfterProfile.profileImageUrl, profile1Url);
      assert.match(
        userAfterProfile.profileImagePublicId,
        /^khelo-league\/profile-picture-/,
      );
      const me = await api("/auth/me");
      assert.equal(me.status, 200);
      assert.equal(me.data.user.profileImageUrl, profile1Url);

      const profileReplacement = await upload("/auth/me/profile-image");
      assert.equal(profileReplacement.status, 200);
      const userAfterProfileReplace = await User.findById(user._id).lean();
      assert.equal(
        destroyed.at(-1),
        userAfterProfile.profileImagePublicId,
      );
      assert.equal(destroyed.length, uploadCountBeforeProfile + 1);
      assert.equal(
        userAfterProfileReplace.profileImagePublicId !==
          userAfterProfile.profileImagePublicId,
        true,
      );

      const profileRemoved = await api("/auth/me/profile-image", {
        method: "DELETE",
      });
      assert.equal(profileRemoved.status, 200);
      const userAfterProfileRemove = await User.findById(user._id).lean();
      assert.equal(userAfterProfileRemove.profileImageUrl, null);
      assert.equal(userAfterProfileRemove.profileImagePublicId, null);
      assert.equal(
        destroyed.at(-1),
        userAfterProfileReplace.profileImagePublicId,
      );

      // Legacy local poster and existing records remain untouched.
      const legacyAfter = await Event.findById(legacyEvent._id).lean();
      assert.equal(legacyAfter.posterUrl, "/uploads/events/legacy-file.png");

      // Automatic cleanup: event on 15 Jan 2027 survives through 18 Jan
      // (3rd Ended day) and is permanently deleted on 19 Jan (4th day).
      const { cleanupExpiredEvents } = await import(
        "../src/jobs/event-cleanup.job.js"
      );
      const lifecyclePosterUpload = await upload("/events/poster");
      assert.equal(lifecyclePosterUpload.status, 201);
      const lifecyclePoster = lifecyclePosterUpload.data;
      const lifecycleEvent = await Event.create({
        userId: user._id,
        title: "Lifecycle Boundary Event",
        description: "An event used to verify automatic cleanup.",
        eventDate: new Date("2027-01-15T00:00:00.000Z"),
        startTime: "09:00",
        venueName: "Lifecycle Ground",
        villageTownCity: "Pune",
        district: "Pune",
        state: "Maharashtra",
        posterUrl: lifecyclePoster.url,
        posterPublicId: lifecyclePoster.publicId,
        organiserName: "Lifecycle Club",
        contactNumber: "+91 98765 43210",
        approvalStatus: "approved",
      });
      const legacyExpiredEvent = await Event.create({
        userId: user._id,
        title: "Legacy Expired Event",
        description: "An event whose legacy poster file is already missing.",
        eventDate: new Date("2027-01-15T00:00:00.000Z"),
        venueName: "Legacy Ground",
        villageTownCity: "Pune",
        district: "Pune",
        state: "Maharashtra",
        posterUrl: "/uploads/events/missing-expired-file.png",
        posterPublicId: null,
        organiserName: "Legacy Club",
        contactNumber: "+91 98765 43210",
        approvalStatus: "approved",
      });

      const destroyedBeforeLifecycle = destroyed.length;
      // 18 Jan 2027 17:30 IST: still inside the 3-day Ended period.
      const thirdEndedDay = await cleanupExpiredEvents({
        now: new Date("2027-01-18T12:00:00.000Z"),
      });
      assert.equal(thirdEndedDay.deleted, 0);
      assert.ok(await Event.findById(lifecycleEvent._id));

      // 19 Jan 2027 00:30 IST: 4th calendar day, both expired events are removed.
      const fourthDay = await cleanupExpiredEvents({
        now: new Date("2027-01-18T19:00:00.000Z"),
      });
      assert.equal(fourthDay.deleted, 2);
      assert.equal(await Event.findById(lifecycleEvent._id), null);
      assert.equal(await Event.findById(legacyExpiredEvent._id), null);
      assert.deepEqual(destroyed.slice(destroyedBeforeLifecycle), [
        lifecyclePoster.publicId,
      ]);
      // Non-expired records are untouched.
      assert.ok(await Event.findById(legacyEvent._id));
    } finally {
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      restoreCloudinary();
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
      await mongoose.disconnect();
    }
  },
);
