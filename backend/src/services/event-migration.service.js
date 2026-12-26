import Event, {
  EVENT_PUBLISHING_STATUSES,
  LEGACY_EVENT_APPROVAL_STATUSES,
} from "../models/Event.js";

/**
 * Backfills publishingStatus for legacy events without deleting their old
 * approvalStatus field. Approved and pending events become published; events
 * explicitly rejected by an admin stay hidden. The update is idempotent.
 */
export async function migrateLegacyEventPublishingStatuses() {
  const publishedResult = await Event.updateMany(
    {
      publishingStatus: { $exists: false },
      approvalStatus: { $ne: LEGACY_EVENT_APPROVAL_STATUSES.REJECTED },
    },
    { $set: { publishingStatus: EVENT_PUBLISHING_STATUSES.PUBLISHED } },
  );

  const hiddenResult = await Event.updateMany(
    {
      publishingStatus: { $exists: false },
      approvalStatus: LEGACY_EVENT_APPROVAL_STATUSES.REJECTED,
    },
    { $set: { publishingStatus: EVENT_PUBLISHING_STATUSES.HIDDEN } },
  );

  return {
    published: publishedResult?.modifiedCount ?? 0,
    hidden: hiddenResult?.modifiedCount ?? 0,
  };
}
