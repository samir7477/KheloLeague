import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "publishing-test-secret-that-is-never-used-outside-tests-1234567890",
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

const { default: Event, EVENT_PUBLISHING_STATUSES } = await import(
  "../src/models/Event.js"
);
const {
  buildHiddenEventFilter,
  buildPublishedEventFilter,
  getEventPublishingStatus,
  isEventPublished,
} = await import("../src/utils/event-publishing.js");
const { migrateLegacyEventPublishingStatuses } = await import(
  "../src/services/event-migration.service.js"
);

test("publishing status resolves new and legacy records without hiding legitimate events", () => {
  assert.equal(
    getEventPublishingStatus({ publishingStatus: "published" }),
    EVENT_PUBLISHING_STATUSES.PUBLISHED,
  );
  assert.equal(
    getEventPublishingStatus({ publishingStatus: "hidden" }),
    EVENT_PUBLISHING_STATUSES.HIDDEN,
  );

  // Legacy records predating publishingStatus.
  assert.equal(getEventPublishingStatus({}), "published");
  assert.equal(getEventPublishingStatus({ approvalStatus: "pending" }), "published");
  assert.equal(getEventPublishingStatus({ approvalStatus: "approved" }), "published");
  assert.equal(getEventPublishingStatus({ approvalStatus: "rejected" }), "hidden");

  // Explicit publishing status always wins over the legacy field.
  assert.equal(
    getEventPublishingStatus({
      publishingStatus: "published",
      approvalStatus: "rejected",
    }),
    "published",
  );
  assert.equal(
    getEventPublishingStatus({
      publishingStatus: "hidden",
      approvalStatus: "approved",
    }),
    "hidden",
  );

  assert.equal(isEventPublished({ publishingStatus: "published" }), true);
  assert.equal(isEventPublished({ approvalStatus: "pending" }), true);
  assert.equal(isEventPublished({ approvalStatus: "rejected" }), false);
});

test("published and hidden query filters include legacy records safely", () => {
  assert.deepEqual(buildPublishedEventFilter(), {
    $or: [
      { publishingStatus: "published" },
      {
        publishingStatus: { $exists: false },
        approvalStatus: { $ne: "rejected" },
      },
    ],
  });
  assert.deepEqual(buildHiddenEventFilter(), {
    $or: [
      { publishingStatus: "hidden" },
      {
        publishingStatus: { $exists: false },
        approvalStatus: "rejected",
      },
    ],
  });
});

test("legacy event migration backfills publishing status without deleting legacy fields", async () => {
  const originalUpdateMany = Event.updateMany;
  const calls = [];

  Event.updateMany = async (filter, update) => {
    calls.push({ filter, update });
    return { modifiedCount: calls.length === 1 ? 2 : 1 };
  };

  try {
    const result = await migrateLegacyEventPublishingStatuses();

    assert.deepEqual(result, { published: 2, hidden: 1 });
    assert.equal(calls.length, 2);

    assert.deepEqual(calls[0].filter, {
      publishingStatus: { $exists: false },
      approvalStatus: { $ne: "rejected" },
    });
    assert.deepEqual(calls[0].update, {
      $set: { publishingStatus: "published" },
    });

    assert.deepEqual(calls[1].filter, {
      publishingStatus: { $exists: false },
      approvalStatus: "rejected",
    });
    assert.deepEqual(calls[1].update, {
      $set: { publishingStatus: "hidden" },
    });

    for (const call of calls) {
      assert.equal("$unset" in call.update, false);
    }
  } finally {
    Event.updateMany = originalUpdateMany;
  }
});
