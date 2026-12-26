import Event from "../models/Event.js";
import Report, { REPORT_STATUSES } from "../models/Report.js";
import ApiError from "../utils/ApiError.js";
import { validateEventReportInput } from "../utils/admin-validation.js";
import { getEventLifecycleStatus, isEventExpired } from "../utils/event-status.js";
import { isEventPublished } from "../utils/event-publishing.js";
import { toPublicReport } from "../utils/public-report.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function throwValidationError(errors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(422, "Please fix the highlighted fields.", errors);
  }
}

function isDuplicateOpenReportError(error) {
  if (!error || error.code !== 11000) return false;
  if (!error.keyPattern) return true;
  return Boolean(
    error.keyPattern.eventId !== undefined &&
      error.keyPattern.reporterId !== undefined,
  );
}

export async function reportEvent(eventId, reporterId, input = {}) {
  if (typeof eventId !== "string" || !OBJECT_ID_PATTERN.test(eventId)) {
    throw new ApiError(400, "Invalid event ID.");
  }

  const { values, errors } = validateEventReportInput(input);
  throwValidationError(errors);

  const event = await Event.findById(eventId).lean();
  if (!event || isEventExpired(event.eventDate) || !isEventPublished(event)) {
    throw new ApiError(404, "Event not found.");
  }

  const existingOpenReport = await Report.findOne({
    eventId,
    reporterId,
    status: REPORT_STATUSES.OPEN,
  }).lean();

  if (existingOpenReport) {
    throw new ApiError(
      409,
      "You have already reported this event. Our team is reviewing it.",
    );
  }

  let report;
  try {
    report = await Report.create({
      eventId,
      reporterId,
      reason: values.reason,
      details: values.details,
    });
  } catch (error) {
    if (isDuplicateOpenReportError(error)) {
      throw new ApiError(
        409,
        "You have already reported this event. Our team is reviewing it.",
      );
    }
    throw error;
  }

  return toPublicReport(report);
}

export { getEventLifecycleStatus };
