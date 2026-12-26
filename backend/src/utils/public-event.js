import { getEventLifecycleStatus } from "./event-status.js";
import { getEventPublishingStatus } from "./event-publishing.js";

export function toPublicEvent(event) {
  const source =
    event && typeof event.toObject === "function" ? event.toObject() : event ?? {};
  const rawUserId = source.userId;
  const userId =
    rawUserId && typeof rawUserId === "object" && "_id" in rawUserId
      ? rawUserId._id
      : rawUserId;

  return {
    id: String(source._id ?? source.id),
    userId: userId == null ? null : String(userId),
    title: source.title,
    description: source.description,
    eventDate: source.eventDate ?? null,
    startTime: source.startTime ?? null,
    venueName: source.venueName,
    villageTownCity: source.villageTownCity,
    district: source.district,
    state: source.state,
    posterUrl: source.posterUrl ?? null,
    mapLocation: source.mapLocation ?? null,
    entryFee: source.entryFee ?? null,
    organiserName: source.organiserName,
    contactNumber: source.contactNumber,
    publishingStatus: getEventPublishingStatus(source),
    lifecycleStatus: getEventLifecycleStatus(source.eventDate),
    createdAt: source.createdAt ?? null,
    updatedAt: source.updatedAt ?? null,
  };
}
