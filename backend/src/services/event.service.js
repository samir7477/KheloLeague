import mongoose from "mongoose";
import Event, { EVENT_PUBLISHING_STATUSES } from "../models/Event.js";
import ApiError from "../utils/ApiError.js";
import {
  validateEventInput,
  validateEventUpdateInput,
} from "../utils/event-validation.js";
import { toPublicEvent } from "../utils/public-event.js";
import { cleanupUnreferencedEventPoster } from "./image-storage.service.js";
import { assertPosterUploadOwnedByUser } from "./poster-authorization.service.js";
import { getActiveEventDateCutoff, isEventExpired } from "../utils/event-status.js";
import {
  buildPublishedEventFilter,
  buildPublishingStatusFilter,
  isEventPublished,
} from "../utils/event-publishing.js";

function throwValidationError(errors) {
  if (Object.keys(errors).length > 0) {
    const posterError = errors.posterUrl || errors.posterPublicId;
    if (posterError) {
      throw new ApiError(400, posterError, errors);
    }
    throw new ApiError(422, "Please fix the highlighted fields.", errors);
  }
}

function eventOwnerId(event) {
  const rawUserId = event?.userId;
  return String(rawUserId?._id ?? rawUserId ?? "");
}

function isAdmin(user) {
  return user?.role === "Admin";
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function assertValidEventId(id) {
  if (typeof id !== "string" || !/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new ApiError(400, "Invalid event ID.");
  }
}

export async function getPublishedEvents(query = {}) {
  const filter = {
    ...buildPublishedEventFilter(),
    eventDate: { $gte: getActiveEventDateCutoff() },
  };

  for (const field of ["state", "district", "villageTownCity"]) {
    const raw = query?.[field];
    if (typeof raw !== "string" || !raw.trim()) continue;
    filter[field] = {
      $regex: `^${escapeRegex(raw.trim())}$`,
      $options: "i",
    };
  }

  const search =
    typeof query?.search === "string"
      ? query.search.trim()
      : typeof query?.q === "string"
        ? query.q.trim()
        : "";

  if (search) {
    filter.$text = { $search: search };
  }

  let eventsQuery = Event.find(filter);

  if (search) {
    eventsQuery = eventsQuery.sort({
      score: { $meta: "textScore" },
      eventDate: 1,
      createdAt: -1,
    });
  } else {
    eventsQuery = eventsQuery.sort({ eventDate: 1, createdAt: -1 });
  }

  const events = await eventsQuery.lean();
  return events.map(toPublicEvent);
}

export async function getEventById(id, user = null) {
  assertValidEventId(id);

  const event = await Event.findById(id).lean();
  if (!event || isEventExpired(event.eventDate)) {
    throw new ApiError(404, "Event not found.");
  }

  const requesterId = user?._id ?? user?.id;
  const isOwner =
    requesterId != null && String(requesterId) === eventOwnerId(event);
  const isPublished = isEventPublished(event);

  if (!isPublished && !isOwner && !isAdmin(user)) {
    throw new ApiError(404, "Event not found.");
  }

  return toPublicEvent(event);
}

export async function getCurrentUserEvents(userId, query = {}) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  const filter = {
    userId,
    eventDate: { $gte: getActiveEventDateCutoff() },
  };
  const requestedStatus = query?.publishingStatus;

  if (requestedStatus !== undefined && requestedStatus !== "") {
    if (
      typeof requestedStatus !== "string" ||
      !Object.values(EVENT_PUBLISHING_STATUSES).includes(requestedStatus)
    ) {
      throw new ApiError(422, "Please fix the highlighted fields.", {
        publishingStatus: "Publishing status must be published or hidden.",
      });
    }
    Object.assign(filter, buildPublishingStatusFilter(requestedStatus));
  }

  const events = await Event.find(filter).sort({ createdAt: -1 }).lean();
  return events.map(toPublicEvent);
}

export async function createEvent(userId, input = {}) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  const { values, errors } = validateEventInput(input);
  throwValidationError(errors);

  if (values.posterUrl) {
    await assertPosterUploadOwnedByUser({
      userId: String(userId),
      publicId: values.posterPublicId,
      url: values.posterUrl,
    });
  }

  const event = await Event.create({
    userId,
    ...values,
    publishingStatus: EVENT_PUBLISHING_STATUSES.PUBLISHED,
  });

  return toPublicEvent(event);
}

async function loadOwnedEvent(id, userId, action) {
  assertValidEventId(id);

  const event = await Event.findById(id);
  if (!event || isEventExpired(event.eventDate)) {
    throw new ApiError(404, "Event not found.");
  }

  if (eventOwnerId(event) !== String(userId)) {
    throw new ApiError(
      403,
      `You can only ${action} your own events.`,
    );
  }

  return event;
}

export async function updateEvent(id, userId, input = {}) {
  const event = await loadOwnedEvent(id, userId, "update");

  const oldPosterPublicId =
    typeof event.posterPublicId === "string" && event.posterPublicId
      ? event.posterPublicId
      : null;
  const oldPosterUrl =
    typeof event.posterUrl === "string" && event.posterUrl
      ? event.posterUrl
      : null;

  const { values, errors } = validateEventUpdateInput(input, {
    existingPosterUrl: oldPosterUrl,
    existingPosterPublicId: oldPosterPublicId,
  });
  throwValidationError(errors);

  const updateValues = { ...values };
  let posterToCleanup = null;

  if (Object.prototype.hasOwnProperty.call(updateValues, "posterUrl")) {
    const newPosterUrl = updateValues.posterUrl ?? null;

    if (newPosterUrl === (event.posterUrl ?? null)) {
      // Keep the stored Cloudinary reference when the URL did not change.
      if (oldPosterPublicId) updateValues.posterPublicId = oldPosterPublicId;
      else delete updateValues.posterPublicId;
    } else {
      if (newPosterUrl) {
        await assertPosterUploadOwnedByUser({
          userId: String(userId),
          publicId: updateValues.posterPublicId,
          url: newPosterUrl,
        });
      }

      if (!Object.prototype.hasOwnProperty.call(updateValues, "posterPublicId")) {
        updateValues.posterPublicId = null;
      }

      const nextPosterPublicId = updateValues.posterPublicId ?? null;
      if (
        (oldPosterPublicId && oldPosterPublicId !== nextPosterPublicId) ||
        (oldPosterUrl && oldPosterUrl !== newPosterUrl)
      ) {
        posterToCleanup = {
          posterPublicId: oldPosterPublicId,
          posterUrl: oldPosterUrl,
        };
      }
    }
  }

  const updated = await Event.findByIdAndUpdate(
    event._id,
    { $set: updateValues },
    { returnDocument: "after", runValidators: true },
  );

  if (!updated) {
    throw new ApiError(404, "Event not found.");
  }

  if (posterToCleanup) {
    await cleanupUnreferencedEventPoster(posterToCleanup);
  }

  return toPublicEvent(updated);
}

export async function deleteEvent(id, userId) {
  const event = await loadOwnedEvent(id, userId, "delete");
  const posterPublicId =
    typeof event.posterPublicId === "string" && event.posterPublicId
      ? event.posterPublicId
      : null;
  const posterUrl =
    typeof event.posterUrl === "string" && event.posterUrl
      ? event.posterUrl
      : null;

  const deleted = await Event.findByIdAndDelete(event._id);
  if (!deleted) {
    throw new ApiError(404, "Event not found.");
  }

  if (posterPublicId || posterUrl) {
    await cleanupUnreferencedEventPoster({ posterPublicId, posterUrl });
  }
}
