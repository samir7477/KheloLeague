import { saveEventPoster } from "../services/image-storage.service.js";
import { reportEvent as reportEventService } from "../services/report.service.js";
import {
  createEvent as createEventService,
  deleteEvent as deleteEventService,
  getApprovedEvents,
  getCurrentUserEvents,
  getEventById,
  updateEvent as updateEventService,
} from "../services/event.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function currentUserId(req) {
  return req.user?._id ?? req.user?.id;
}

export const listApprovedEvents = asyncHandler(async (req, res) => {
  const events = await getApprovedEvents(req.query);

  res.status(200).json({
    success: true,
    count: events.length,
    events,
  });
});

export const listCurrentUserEvents = asyncHandler(async (req, res) => {
  const events = await getCurrentUserEvents(currentUserId(req), req.query);

  res.status(200).json({
    success: true,
    count: events.length,
    events,
  });
});

export const createEvent = asyncHandler(async (req, res) => {
  const event = await createEventService(currentUserId(req), req.body);

  res.status(201).json({
    success: true,
    message: "Event created successfully. It is pending approval.",
    event,
  });
});

export const uploadPoster = asyncHandler(async (req, res) => {
  const poster = await saveEventPoster(
    req.body,
    req.headers["content-type"],
    currentUserId(req),
  );

  res.status(201).json({
    success: true,
    message: "Poster uploaded successfully.",
    url: poster.url,
    publicId: poster.publicId,
  });
});

export const getEvent = asyncHandler(async (req, res) => {
  const event = await getEventById(req.params.id, req.user ?? null);

  res.status(200).json({
    success: true,
    event,
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await updateEventService(
    req.params.id,
    currentUserId(req),
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "Event updated successfully.",
    event,
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  await deleteEventService(req.params.id, currentUserId(req));

  res.status(200).json({
    success: true,
    message: "Event deleted successfully.",
  });
});

export const reportEvent = asyncHandler(async (req, res) => {
  const report = await reportEventService(
    req.params.id,
    currentUserId(req),
    req.body,
  );

  res.status(201).json({
    success: true,
    message: "Report submitted. Our team will review it.",
    report,
  });
});
