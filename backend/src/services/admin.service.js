import mongoose from "mongoose";
import Event from "../models/Event.js";
import Report, { REPORT_STATUSES } from "../models/Report.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import {
  validateAdminEventFilter,
  validateAdminPublishingStatusInput,
  validateAdminReportFilter,
  validateAdminReportUpdateInput,
  validateAdminUserFilter,
  validateAdminUserUpdateInput,
} from "../utils/admin-validation.js";
import {
  buildHiddenEventFilter,
  buildPublishedEventFilter,
  buildPublishingStatusFilter,
} from "../utils/event-publishing.js";
import { toPublicEvent } from "../utils/public-event.js";
import { toAdminReport, toPublicReport } from "../utils/public-report.js";
import { toPublicUser } from "../utils/public-user.js";
import { cleanupUnreferencedEventPoster } from "./image-storage.service.js";

function throwValidationError(errors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(422, "Please fix the highlighted fields.", errors);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertValidId(id, label) {
  if (typeof id !== "string" || !/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new ApiError(400, `Invalid ${label} ID.`);
  }
}

export async function getAdminDashboardStats() {
  const [
    totalEvents,
    publishedEvents,
    hiddenEvents,
    totalUsers,
    adminUsers,
    activeUsers,
    pendingUsers,
    suspendedUsers,
    totalReports,
    openReports,
  ] = await Promise.all([
    Event.countDocuments({}),
    Event.countDocuments(buildPublishedEventFilter()),
    Event.countDocuments(buildHiddenEventFilter()),
    User.countDocuments({}),
    User.countDocuments({ role: "Admin" }),
    User.countDocuments({ accountStatus: "active" }),
    User.countDocuments({ accountStatus: "pending" }),
    User.countDocuments({ accountStatus: "suspended" }),
    Report.countDocuments({}),
    Report.countDocuments({ status: REPORT_STATUSES.OPEN }),
  ]);

  return {
    events: {
      total: totalEvents,
      published: publishedEvents,
      hidden: hiddenEvents,
    },
    users: {
      total: totalUsers,
      admins: adminUsers,
      active: activeUsers,
      pending: pendingUsers,
      suspended: suspendedUsers,
    },
    reports: {
      total: totalReports,
      open: openReports,
    },
  };
}

export async function listAdminEvents(query = {}) {
  const { publishingStatus, error } = validateAdminEventFilter(query);
  if (error) {
    throw new ApiError(422, "Please fix the highlighted fields.", {
      publishingStatus: error,
    });
  }

  const filter = {};
  const clauses = [];

  if (publishingStatus) {
    clauses.push(buildPublishingStatusFilter(publishingStatus));
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    clauses.push({
      $or: [
        { title: pattern },
        { description: pattern },
        { venueName: pattern },
        { villageTownCity: pattern },
        { district: pattern },
        { state: pattern },
        { organiserName: pattern },
      ],
    });
  }

  if (clauses.length === 1) {
    Object.assign(filter, clauses[0]);
  } else if (clauses.length > 1) {
    filter.$and = clauses;
  }

  const events = await Event.find(filter).sort({ createdAt: -1, eventDate: -1 }).lean();
  return events.map(toPublicEvent);
}

export async function updateAdminEventPublishingStatus(eventId, input = {}) {
  assertValidId(eventId, "event");
  const { values, errors } = validateAdminPublishingStatusInput(input);
  throwValidationError(errors);

  const updated = await Event.findByIdAndUpdate(
    eventId,
    { $set: { publishingStatus: values.publishingStatus } },
    { returnDocument: "after", runValidators: true },
  );

  if (!updated) {
    throw new ApiError(404, "Event not found.");
  }

  return toPublicEvent(updated);
}

export async function deleteAdminEvent(eventId, adminId) {
  assertValidId(eventId, "event");

  const deleted = await Event.findByIdAndDelete(eventId);
  if (!deleted) {
    throw new ApiError(404, "Event not found.");
  }

  if (adminId != null) {
    await Report.updateMany(
      { eventId, status: REPORT_STATUSES.OPEN },
      {
        $set: {
          status: REPORT_STATUSES.REVIEWED,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      },
    );
  }

  const posterPublicId =
    typeof deleted.posterPublicId === "string" && deleted.posterPublicId
      ? deleted.posterPublicId
      : null;
  const posterUrl =
    typeof deleted.posterUrl === "string" && deleted.posterUrl
      ? deleted.posterUrl
      : null;
  if (posterPublicId || posterUrl) {
    await cleanupUnreferencedEventPoster({ posterPublicId, posterUrl });
  }
}

export async function listAdminUsers(query = {}) {
  const { filter: parsedFilter, errors } = validateAdminUserFilter(query);
  throwValidationError(errors);

  const filter = {};
  if (parsedFilter.role) filter.role = parsedFilter.role;
  if (parsedFilter.accountStatus) filter.accountStatus = parsedFilter.accountStatus;

  if (parsedFilter.search) {
    const pattern = new RegExp(escapeRegex(parsedFilter.search), "i");
    filter.$or = [
      { fullName: pattern },
      { email: pattern },
      { phone: pattern },
    ];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).lean();
  return users.map(toPublicUser);
}

export async function updateAdminUser(userId, actingAdminId, input = {}) {
  assertValidId(userId, "user");

  const { values, errors } = validateAdminUserUpdateInput(input);
  throwValidationError(errors);

  const target = await User.findById(userId);
  if (!target) {
    throw new ApiError(404, "User not found.");
  }

  const changes = {};
  if (
    Object.prototype.hasOwnProperty.call(values, "role") &&
    values.role !== target.role
  ) {
    changes.role = values.role;
  }
  if (
    Object.prototype.hasOwnProperty.call(values, "accountStatus") &&
    values.accountStatus !== target.accountStatus
  ) {
    changes.accountStatus = values.accountStatus;
  }

  if (
    changes.accountStatus === "active" &&
    !(target.emailVerified === true || target.verifiedVia === "Email")
  ) {
    throw new ApiError(
      409,
      "This account must verify its email before it can be activated.",
    );
  }

  const isSelf = String(target._id ?? target.id) === String(actingAdminId);
  if (isSelf) {
    if (Object.prototype.hasOwnProperty.call(changes, "role")) {
      throw new ApiError(403, "You cannot change your own admin role.");
    }
    if (changes.accountStatus === "suspended") {
      throw new ApiError(403, "You cannot suspend your own account.");
    }
  }

  if (Object.keys(changes).length === 0) {
    return toPublicUser(target);
  }

  const updated = await User.findByIdAndUpdate(
    target._id ?? target.id,
    { $set: changes },
    { returnDocument: "after", runValidators: true },
  );

  if (!updated) {
    throw new ApiError(404, "User not found.");
  }

  return toPublicUser(updated);
}

export async function listAdminReports(query = {}) {
  const { status, error } = validateAdminReportFilter(query);
  if (error) {
    throw new ApiError(422, "Please fix the highlighted fields.", { status: error });
  }

  const filter = {};
  if (status) filter.status = status;

  const reports = await Report.find(filter).sort({ createdAt: -1 }).lean();
  if (reports.length === 0) return [];

  const eventIds = new Set();
  const userIds = new Set();

  for (const report of reports) {
    if (report.eventId) eventIds.add(String(report.eventId));
    if (report.reporterId) userIds.add(String(report.reporterId));
    if (report.reviewedBy) userIds.add(String(report.reviewedBy));
  }

  const [events, users] = await Promise.all([
    eventIds.size > 0
      ? Event.find({ _id: { $in: [...eventIds] } }).lean()
      : Promise.resolve([]),
    userIds.size > 0
      ? User.find({ _id: { $in: [...userIds] } }).lean()
      : Promise.resolve([]),
  ]);

  const eventsById = new Map(
    events.map((event) => [String(event._id), toPublicEvent(event)]),
  );
  const usersById = new Map(
    users.map((user) => [String(user._id), user]),
  );

  return reports.map((report) =>
    toAdminReport(report, {
      event: eventsById.get(String(report.eventId)) ?? null,
      reporter: usersById.get(String(report.reporterId)) ?? null,
      reviewer: report.reviewedBy
        ? usersById.get(String(report.reviewedBy)) ?? null
        : null,
    }),
  );
}

export async function updateAdminReport(reportId, adminId, input = {}) {
  assertValidId(reportId, "report");

  const { values, errors } = validateAdminReportUpdateInput(input);
  throwValidationError(errors);

  const updated = await Report.findByIdAndUpdate(
    reportId,
    {
      $set: {
        status: values.status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      },
    },
    { returnDocument: "after", runValidators: true },
  );

  if (!updated) {
    throw new ApiError(404, "Report not found.");
  }

  return toPublicReport(updated);
}

export function assertValidAdminUserId(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid user ID.");
  }
}
