import {
  EVENT_PUBLISHING_STATUSES,
  LEGACY_EVENT_APPROVAL_STATUSES,
} from "../models/Event.js";

function toObject(source) {
  return source && typeof source.toObject === "function" ? source.toObject() : source ?? {};
}

/**
 * Resolves the effective publishing status for both new records and legacy
 * records that still only have `approvalStatus`.
 *
 * Legacy behavior:
 * - `approved` and `pending` events are treated as published because events no
 *   longer wait for admin approval. This avoids hiding legitimate events that
 *   were created under the old workflow.
 * - `rejected` events stay hidden because an admin already moderated them.
 * - Records with neither field are treated as published.
 */
export function getEventPublishingStatus(event) {
  const source = toObject(event);
  if (source.publishingStatus === EVENT_PUBLISHING_STATUSES.HIDDEN) {
    return EVENT_PUBLISHING_STATUSES.HIDDEN;
  }
  if (source.publishingStatus === EVENT_PUBLISHING_STATUSES.PUBLISHED) {
    return EVENT_PUBLISHING_STATUSES.PUBLISHED;
  }
  if (source.approvalStatus === LEGACY_EVENT_APPROVAL_STATUSES.REJECTED) {
    return EVENT_PUBLISHING_STATUSES.HIDDEN;
  }
  return EVENT_PUBLISHING_STATUSES.PUBLISHED;
}

export function isEventPublished(event) {
  return getEventPublishingStatus(event) === EVENT_PUBLISHING_STATUSES.PUBLISHED;
}

export function buildPublishedEventFilter() {
  return {
    $or: [
      { publishingStatus: EVENT_PUBLISHING_STATUSES.PUBLISHED },
      {
        publishingStatus: { $exists: false },
        approvalStatus: { $ne: LEGACY_EVENT_APPROVAL_STATUSES.REJECTED },
      },
    ],
  };
}

export function buildHiddenEventFilter() {
  return {
    $or: [
      { publishingStatus: EVENT_PUBLISHING_STATUSES.HIDDEN },
      {
        publishingStatus: { $exists: false },
        approvalStatus: LEGACY_EVENT_APPROVAL_STATUSES.REJECTED,
      },
    ],
  };
}

export function buildPublishingStatusFilter(publishingStatus) {
  if (publishingStatus === EVENT_PUBLISHING_STATUSES.PUBLISHED) {
    return buildPublishedEventFilter();
  }
  if (publishingStatus === EVENT_PUBLISHING_STATUSES.HIDDEN) {
    return buildHiddenEventFilter();
  }
  return null;
}
