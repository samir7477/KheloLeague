import {
  deleteAdminEvent as deleteAdminEventService,
  getAdminDashboardStats,
  listAdminEvents,
  listAdminReports,
  listAdminUsers,
  updateAdminEventPublishingStatus as updateAdminEventPublishingStatusService,
  updateAdminReport as updateAdminReportService,
  updateAdminUser as updateAdminUserService,
} from "../services/admin.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function currentUserId(req) {
  return req.user?._id ?? req.user?.id;
}

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getAdminDashboardStats();

  res.status(200).json({
    success: true,
    stats,
  });
});

export const getEvents = asyncHandler(async (req, res) => {
  const events = await listAdminEvents(req.query);

  res.status(200).json({
    success: true,
    count: events.length,
    events,
  });
});

export const updateEventPublishingStatus = asyncHandler(async (req, res) => {
  const event = await updateAdminEventPublishingStatusService(
    req.params.id,
    req.body,
  );

  res.status(200).json({
    success: true,
    message:
      event.publishingStatus === "published"
        ? "Event published successfully."
        : "Event hidden from public listings.",
    event,
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  await deleteAdminEventService(req.params.id, currentUserId(req));

  res.status(200).json({
    success: true,
    message: "Event deleted successfully.",
  });
});

export const getUsers = asyncHandler(async (req, res) => {
  const users = await listAdminUsers(req.query);

  res.status(200).json({
    success: true,
    count: users.length,
    users,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await updateAdminUserService(
    req.params.id,
    currentUserId(req),
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "User updated successfully.",
    user,
  });
});

export const getReports = asyncHandler(async (req, res) => {
  const reports = await listAdminReports(req.query);

  res.status(200).json({
    success: true,
    count: reports.length,
    reports,
  });
});

export const updateReport = asyncHandler(async (req, res) => {
  const report = await updateAdminReportService(
    req.params.id,
    currentUserId(req),
    req.body,
  );

  res.status(200).json({
    success: true,
    message:
      report.status === "reviewed"
        ? "Report marked as reviewed."
        : "Report dismissed.",
    report,
  });
});
