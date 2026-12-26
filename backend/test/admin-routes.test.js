import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "admin-test-secret-that-is-never-used-outside-tests-1234567890",
  AUTH_TOKEN_TTL_DAYS: "7",
  AUTH_COOKIE_NAME: "kl_token",
  OTP_DEBUG: "false",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "",
});

const { createApp } = await import("../src/app.js");
const { default: Event } = await import("../src/models/Event.js");
const { default: Report } = await import("../src/models/Report.js");
const { default: User } = await import("../src/models/User.js");
const { signAuthToken } = await import("../src/utils/auth-token.js");

const ownerId = "507f1f77bcf86cd799439011";
const otherId = "507f1f77bcf86cd799439012";
const adminId = "507f1f77bcf86cd799439013";
const targetId = "507f1f77bcf86cd799439014";

const ownerToken = signAuthToken({ _id: ownerId, role: "User" });
const otherToken = signAuthToken({ _id: otherId, role: "User" });
const adminToken = signAuthToken({ _id: adminId, role: "Admin" });

const eventPendingId = "507f1f77bcf86cd799439101";
const eventApprovedId = "507f1f77bcf86cd799439102";
const eventRejectedId = "507f1f77bcf86cd799439103";
const missingId = "507f1f77bcf86cd799439199";

function makeEvent(overrides = {}) {
  const now = new Date("2026-12-20T10:00:00.000Z");
  return {
    _id: overrides._id ?? eventPendingId,
    userId: overrides.userId ?? ownerId,
    title: overrides.title ?? "Pending Volleyball Cup",
    description: overrides.description ?? "Local volleyball tournament.",
    eventDate: overrides.eventDate ?? new Date("2027-03-01T00:00:00.000Z"),
    startTime: overrides.startTime ?? "09:00",
    venueName: overrides.venueName ?? "District Ground",
    villageTownCity: overrides.villageTownCity ?? "Pune",
    district: overrides.district ?? "Pune",
    state: overrides.state ?? "Maharashtra",
    posterUrl: overrides.posterUrl ?? null,
    mapLocation: overrides.mapLocation ?? null,
    entryFee: overrides.entryFee ?? 100,
    organiserName: overrides.organiserName ?? "Pune Sports Club",
    contactNumber: overrides.contactNumber ?? "+91 98765 43210",
    publishingStatus: overrides.publishingStatus ?? "published",
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

function makeLegacyEvent(approvalStatus, overrides = {}) {
  const event = makeEvent(overrides);
  delete event.publishingStatus;
  event.approvalStatus = approvalStatus;
  return event;
}

function matchesRegex(value, pattern) {
  if (!pattern) return true;
  if (pattern instanceof RegExp) return pattern.test(String(value ?? ""));
  return String(value ?? "").toLowerCase().includes(String(pattern).toLowerCase());
}

function matchesFilterCondition(value, condition) {
  if (condition instanceof RegExp) return condition.test(String(value ?? ""));
  if (
    condition &&
    typeof condition === "object" &&
    !(condition instanceof Date) &&
    !Array.isArray(condition)
  ) {
    if (condition.$exists === false) return value === undefined;
    if (condition.$exists === true) return value !== undefined;
    if ("$ne" in condition) return value !== condition.$ne;
    if ("$in" in condition) {
      return condition.$in.map(String).includes(String(value));
    }
    if ("$gte" in condition) {
      if (value === undefined || value === null) return false;
      return new Date(value).getTime() >= new Date(condition.$gte).getTime();
    }
    if ("$lt" in condition) {
      if (value === undefined || value === null) return false;
      return new Date(value).getTime() < new Date(condition.$lt).getTime();
    }
    if (condition.$regex) return matchesRegex(value, condition.$regex);
  }
  return value === condition;
}

function matchesFilter(candidate, filter = {}) {
  for (const [key, condition] of Object.entries(filter ?? {})) {
    if (key === "$or") {
      if (!condition.some((clause) => matchesFilter(candidate, clause))) {
        return false;
      }
      continue;
    }
    if (key === "$and") {
      if (!condition.every((clause) => matchesFilter(candidate, clause))) {
        return false;
      }
      continue;
    }
    if (!matchesFilterCondition(candidate[key], condition)) return false;
  }
  return true;
}

async function startTestServer(t, setup) {
  const restore = [];
  const restoreMethod = (target, key) => {
    const original = target[key];
    restore.push(() => {
      target[key] = original;
    });
  };

  for (const [target, keys] of [
    [
      Event,
      [
        "find",
        "findById",
        "findByIdAndUpdate",
        "findByIdAndDelete",
        "countDocuments",
      ],
    ],
    [User, ["find", "findById", "findByIdAndUpdate", "countDocuments"]],
    [
      Report,
      [
        "find",
        "findOne",
        "findByIdAndUpdate",
        "create",
        "updateMany",
        "countDocuments",
      ],
    ],
  ]) {
    for (const key of keys) restoreMethod(target, key);
  }

  setup();

  const app = createApp();
  const server = await new Promise((resolve) => {
    const started = app.listen(0, "127.0.0.1", () => resolve(started));
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    while (restore.length > 0) restore.pop()();
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  return async function api(path, { method = "GET", body, token } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      data: await response.json().catch(() => null),
    };
  };
}

function installMockModels(state) {
  Event.find = (filter = {}) => {
    state.eventQueries.push(filter);
    const resolve = async () => {
      const rows = state.events.filter((event) =>
        matchesFilter(event, filter),
      );
      return rows.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    };

    return {
      sort() {
        return { lean: resolve };
      },
      lean: resolve,
    };
  };

  Event.findById = (id) => ({
    lean: async () =>
      state.events.find((event) => String(event._id) === String(id)) ?? null,
  });

  Event.findByIdAndUpdate = async (id, update) => {
    const event = state.events.find((item) => String(item._id) === String(id));
    if (!event) return null;
    state.eventUpdates.push({ id, update });
    Object.assign(event, update.$set);
    return { ...event };
  };

  Event.findByIdAndDelete = async (id) => {
    const index = state.events.findIndex((item) => String(item._id) === String(id));
    if (index === -1) return null;
    const [deleted] = state.events.splice(index, 1);
    state.deletedEvents.push(id);
    return deleted;
  };

  Event.countDocuments = async (filter = {}) =>
    (await Event.find(filter).lean()).length;

  User.find = (filter = {}) => {
    state.userQueries.push(filter);
    const resolve = async () =>
      [...state.users.values()].filter((user) => {
        if (filter.role && user.role !== filter.role) return false;
        if (filter.accountStatus && user.accountStatus !== filter.accountStatus) {
          return false;
        }
        if (filter._id?.$in) {
          return filter._id.$in.map(String).includes(String(user._id));
        }
        if (filter.$or) {
          return filter.$or.some((clause) => {
            const [field, pattern] = Object.entries(clause)[0] ?? [];
            return matchesRegex(user[field], pattern);
          });
        }
        return true;
      });

    return {
      sort() {
        return { lean: resolve };
      },
      lean: resolve,
    };
  };

  User.findById = async (id) => state.users.get(String(id)) ?? null;

  User.findByIdAndUpdate = async (id, update) => {
    const user = state.users.get(String(id));
    if (!user) return null;
    state.userUpdates.push({ id, update });
    const updated = { ...user, ...update.$set };
    state.users.set(String(id), updated);
    return updated;
  };

  User.countDocuments = async (filter = {}) =>
    (await User.find(filter).lean()).length;

  Report.find = (filter = {}) => {
    state.reportQueries.push(filter);
    const resolve = async () =>
      state.reports
        .filter((report) => {
          if (filter.status && report.status !== filter.status) return false;
          if (filter.eventId && String(report.eventId) !== String(filter.eventId)) {
            return false;
          }
          if (filter.reporterId && String(report.reporterId) !== String(filter.reporterId)) {
            return false;
          }
          if (filter._id?.$in) {
            return filter._id.$in.map(String).includes(String(report._id));
          }
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

    return {
      sort() {
        return { lean: resolve };
      },
      lean: resolve,
    };
  };

  Report.findOne = (filter = {}) => ({
    lean: async () =>
      state.reports.find(
        (report) =>
          String(report.eventId) === String(filter.eventId) &&
          String(report.reporterId) === String(filter.reporterId) &&
          report.status === filter.status,
      ) ?? null,
  });

  Report.create = async (data) => {
    state.nextReportId += 1;
    const now = new Date();
    const report = {
      _id: `507f1f77bcf86cd799439${state.nextReportId}`,
      ...data,
      status: "open",
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.reports.push(report);
    state.createdReports.push(report);
    return report;
  };

  Report.findByIdAndUpdate = async (id, update) => {
    const report = state.reports.find((item) => String(item._id) === String(id));
    if (!report) return null;
    Object.assign(report, update.$set);
    state.reportUpdates.push({ id, update });
    return { ...report };
  };

  Report.updateMany = async (filter, update) => {
    state.reportBulkUpdates.push({ filter, update });
    let modifiedCount = 0;
    for (const report of state.reports) {
      if (
        String(report.eventId) === String(filter.eventId) &&
        report.status === filter.status
      ) {
        Object.assign(report, update.$set);
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  };

  Report.countDocuments = async (filter = {}) =>
    (await Report.find(filter).lean()).length;
}

function createState() {
  const users = new Map([
    [
      ownerId,
      {
        _id: ownerId,
        fullName: "Event Owner",
        email: "owner@example.com",
        phone: null,
        role: "User",
        accountStatus: "active",
        emailVerified: true,
        verifiedVia: "Email",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    [
      otherId,
      {
        _id: otherId,
        fullName: "Other User",
        email: "other@example.com",
        phone: null,
        role: "User",
        accountStatus: "active",
        emailVerified: true,
        verifiedVia: "Email",
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    ],
    [
      adminId,
      {
        _id: adminId,
        fullName: "Admin User",
        email: "admin@example.com",
        phone: null,
        role: "Admin",
        accountStatus: "active",
        emailVerified: true,
        verifiedVia: "Email",
        createdAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    ],
    [
      targetId,
      {
        _id: targetId,
        fullName: "Target Player",
        email: "target@example.com",
        phone: null,
        role: "User",
        accountStatus: "active",
        emailVerified: true,
        verifiedVia: "Email",
        passwordHash: "never-exposed",
        createdAt: new Date("2026-01-04T00:00:00.000Z"),
      },
    ],
  ]);

  return {
    users,
    events: [
      makeLegacyEvent("pending", {
        _id: eventPendingId,
        title: "Pending Volleyball Cup",
        createdAt: new Date("2026-12-22T10:00:00.000Z"),
      }),
      makeEvent({
        _id: eventApprovedId,
        title: "Approved Kabaddi League",
        publishingStatus: "published",
        createdAt: new Date("2026-12-21T10:00:00.000Z"),
      }),
      makeLegacyEvent("rejected", {
        _id: eventRejectedId,
        userId: otherId,
        title: "Rejected Cricket Match",
        createdAt: new Date("2026-12-20T10:00:00.000Z"),
      }),
    ],
    reports: [],
    nextReportId: 500,
    eventQueries: [],
    userQueries: [],
    reportQueries: [],
    eventUpdates: [],
    userUpdates: [],
    reportUpdates: [],
    reportBulkUpdates: [],
    deletedEvents: [],
    createdReports: [],
  };
}

test("admin API routes require authentication and enforce the Admin role", async (t) => {
  const state = createState();
  const api = await startTestServer(t, () => installMockModels(state));

  const endpoints = [
    ["/admin/stats", "GET"],
    ["/admin/events", "GET"],
    [`/admin/events/${eventPendingId}/publishing-status`, "PATCH"],
    [`/admin/events/${eventPendingId}`, "DELETE"],
    ["/admin/users", "GET"],
    [`/admin/users/${targetId}`, "PATCH"],
    ["/admin/reports", "GET"],
    [`/admin/reports/${missingId}`, "PATCH"],
  ];

  for (const [path, method] of endpoints) {
    const anonymous = await api(path, { method });
    assert.equal(anonymous.status, 401, `${method} ${path} should require auth`);
    assert.equal(anonymous.data.success, false);

    const regularUser = await api(path, { method, token: ownerToken });
    assert.equal(
      regularUser.status,
      403,
      `${method} ${path} should reject regular users`,
    );
    assert.equal(regularUser.data.success, false);
  }

  assert.equal(state.eventUpdates.length, 0);
  assert.equal(state.userUpdates.length, 0);
  assert.equal(state.reportUpdates.length, 0);
  assert.equal(state.deletedEvents.length, 0);
});

test("admin stats, event moderation, user management, and report review work through real routes", async (t) => {
  const state = createState();
  const api = await startTestServer(t, () => installMockModels(state));

  // Overview stats.
  const stats = await api("/admin/stats", { token: adminToken });
  assert.equal(stats.status, 200);
  assert.equal(stats.data.success, true);
  assert.deepEqual(stats.data.stats.events, {
    total: 3,
    published: 2,
    hidden: 1,
  });
  assert.deepEqual(stats.data.stats.users, {
    total: 4,
    admins: 1,
    active: 4,
    pending: 0,
    suspended: 0,
  });
  assert.deepEqual(stats.data.stats.reports, { total: 0, open: 0 });

  // Event listing, filters, and forbidden fields.
  const allEvents = await api("/admin/events", { token: adminToken });
  assert.equal(allEvents.status, 200);
  assert.equal(allEvents.data.count, 3);
  assert.deepEqual(
    allEvents.data.events.map((event) => event.id),
    [eventPendingId, eventApprovedId, eventRejectedId],
  );
  assert.deepEqual(
    allEvents.data.events.map((event) => event.publishingStatus),
    ["published", "published", "hidden"],
  );
  for (const event of allEvents.data.events) {
    assert.equal("approvalStatus" in event, false);
    assert.equal("eventType" in event, false);
    assert.equal("category" in event, false);
    assert.equal("endTime" in event, false);
    assert.equal("registrationLink" in event, false);
    assert.ok(event.lifecycleStatus);
  }

  const publishedEvents = await api("/admin/events?publishingStatus=published", {
    token: adminToken,
  });
  assert.equal(publishedEvents.status, 200);
  assert.equal(publishedEvents.data.count, 2);
  assert.deepEqual(
    publishedEvents.data.events.map((event) => event.id),
    [eventPendingId, eventApprovedId],
  );

  const hiddenEvents = await api("/admin/events?publishingStatus=hidden", {
    token: adminToken,
  });
  assert.equal(hiddenEvents.status, 200);
  assert.equal(hiddenEvents.data.count, 1);
  assert.equal(hiddenEvents.data.events[0].id, eventRejectedId);

  const searchedEvents = await api("/admin/events?search=Kabaddi", {
    token: adminToken,
  });
  assert.equal(searchedEvents.status, 200);
  assert.equal(searchedEvents.data.count, 1);
  assert.equal(searchedEvents.data.events[0].id, eventApprovedId);

  const badFilter = await api("/admin/events?publishingStatus=unknown", {
    token: adminToken,
  });
  assert.equal(badFilter.status, 422);
  assert.ok(badFilter.data.errors.publishingStatus);

  // Admin hide/unhide moderation controls public visibility.
  const publicBeforeHide = await api("/events");
  assert.equal(publicBeforeHide.status, 200);
  assert.equal(
    publicBeforeHide.data.events.some((event) => event.id === eventApprovedId),
    true,
  );

  const hideEvent = await api(
    `/admin/events/${eventApprovedId}/publishing-status`,
    {
      method: "PATCH",
      token: adminToken,
      body: { publishingStatus: "hidden" },
    },
  );
  assert.equal(hideEvent.status, 200);
  assert.equal(hideEvent.data.event.publishingStatus, "hidden");
  assert.equal(hideEvent.data.message, "Event hidden from public listings.");
  assert.equal("eventType" in hideEvent.data.event, false);

  const publicAfterHide = await api("/events");
  assert.equal(publicAfterHide.status, 200);
  assert.equal(publicAfterHide.data.count, 1);
  assert.equal(
    publicAfterHide.data.events.some((event) => event.id === eventApprovedId),
    false,
  );

  const publishEvent = await api(
    `/admin/events/${eventApprovedId}/publishing-status`,
    {
      method: "PATCH",
      token: adminToken,
      body: { publishingStatus: "published" },
    },
  );
  assert.equal(publishEvent.status, 200);
  assert.equal(publishEvent.data.event.publishingStatus, "published");
  assert.equal(publishEvent.data.message, "Event published successfully.");

  const publicAfterPublish = await api("/events");
  assert.equal(publicAfterPublish.status, 200);
  assert.equal(publicAfterPublish.data.count, 2);
  assert.equal(
    publicAfterPublish.data.events.some((event) => event.id === eventApprovedId),
    true,
  );

  const invalidStatus = await api(
    `/admin/events/${eventPendingId}/publishing-status`,
    {
      method: "PATCH",
      token: adminToken,
      body: { publishingStatus: "approved" },
    },
  );
  assert.equal(invalidStatus.status, 422);
  assert.ok(invalidStatus.data.errors.publishingStatus);

  const missingEvent = await api(
    `/admin/events/${missingId}/publishing-status`,
    {
      method: "PATCH",
      token: adminToken,
      body: { publishingStatus: "hidden" },
    },
  );
  assert.equal(missingEvent.status, 404);

  const invalidEventId = await api("/admin/events/not-an-id/publishing-status", {
    method: "PATCH",
    token: adminToken,
    body: { publishingStatus: "hidden" },
  });
  assert.equal(invalidEventId.status, 400);

  // User management, filtering, safety guards, and private field protection.
  const users = await api("/admin/users", { token: adminToken });
  assert.equal(users.status, 200);
  assert.equal(users.data.count, 4);
  for (const user of users.data.users) {
    assert.equal("passwordHash" in user, false);
    assert.equal(user.emailVerified, true);
  }

  const adminUsers = await api("/admin/users?role=Admin", { token: adminToken });
  assert.equal(adminUsers.status, 200);
  assert.deepEqual(
    adminUsers.data.users.map((user) => user.id),
    [adminId],
  );

  const searchedUsers = await api("/admin/users?search=Target", {
    token: adminToken,
  });
  assert.equal(searchedUsers.status, 200);
  assert.deepEqual(
    searchedUsers.data.users.map((user) => user.id),
    [targetId],
  );

  const badUserFilter = await api("/admin/users?role=Owner", {
    token: adminToken,
  });
  assert.equal(badUserFilter.status, 422);
  assert.ok(badUserFilter.data.errors.role);

  const updateTarget = await api(`/admin/users/${targetId}`, {
    method: "PATCH",
    token: adminToken,
    body: { role: "Admin", accountStatus: "suspended" },
  });
  assert.equal(updateTarget.status, 200);
  assert.equal(updateTarget.data.user.role, "Admin");
  assert.equal(updateTarget.data.user.accountStatus, "suspended");
  assert.equal("passwordHash" in updateTarget.data.user, false);
  assert.deepEqual(state.userUpdates.at(-1).update.$set, {
    role: "Admin",
    accountStatus: "suspended",
  });

  const selfDemote = await api(`/admin/users/${adminId}`, {
    method: "PATCH",
    token: adminToken,
    body: { role: "User" },
  });
  assert.equal(selfDemote.status, 403);

  const selfSuspend = await api(`/admin/users/${adminId}`, {
    method: "PATCH",
    token: adminToken,
    body: { accountStatus: "suspended" },
  });
  assert.equal(selfSuspend.status, 403);

  const invalidUserUpdate = await api(`/admin/users/${targetId}`, {
    method: "PATCH",
    token: adminToken,
    body: { role: "SuperAdmin" },
  });
  assert.equal(invalidUserUpdate.status, 422);

  const emptyUserUpdate = await api(`/admin/users/${targetId}`, {
    method: "PATCH",
    token: adminToken,
    body: {},
  });
  assert.equal(emptyUserUpdate.status, 422);

  const missingUser = await api(`/admin/users/${missingId}`, {
    method: "PATCH",
    token: adminToken,
    body: { accountStatus: "suspended" },
  });
  assert.equal(missingUser.status, 404);

  // Admin activation cannot bypass email OTP verification for pending accounts.
  state.users.set(missingId, {
    _id: missingId,
    fullName: "Unverified Pending User",
    email: "unverified@example.com",
    phone: null,
    role: "User",
    accountStatus: "pending",
    emailVerified: false,
    verifiedVia: null,
    createdAt: new Date("2026-01-05T00:00:00.000Z"),
  });
  const activateUnverified = await api(`/admin/users/${missingId}`, {
    method: "PATCH",
    token: adminToken,
    body: { accountStatus: "active" },
  });
  assert.equal(activateUnverified.status, 409);
  assert.equal(
    state.users.get(missingId).accountStatus,
    "pending",
  );

  const suspendUnverified = await api(`/admin/users/${missingId}`, {
    method: "PATCH",
    token: adminToken,
    body: { accountStatus: "suspended" },
  });
  assert.equal(suspendUnverified.status, 200);
  assert.equal(suspendUnverified.data.user.accountStatus, "suspended");

  // Regular users can report approved events, with duplicate protection.
  const unauthenticatedReport = await api(`/events/${eventApprovedId}/report`, {
    method: "POST",
    body: { reason: "Spam listing" },
  });
  assert.equal(unauthenticatedReport.status, 401);

  const invalidReport = await api(`/events/${eventApprovedId}/report`, {
    method: "POST",
    token: ownerToken,
    body: { reason: "x" },
  });
  assert.equal(invalidReport.status, 422);
  assert.ok(invalidReport.data.errors.reason);

  const hiddenReport = await api(`/events/${eventRejectedId}/report`, {
    method: "POST",
    token: ownerToken,
    body: { reason: "Not allowed on hidden rejected event" },
  });
  assert.equal(hiddenReport.status, 404);

  const submittedReport = await api(`/events/${eventApprovedId}/report`, {
    method: "POST",
    token: ownerToken,
    body: {
      reason: "  Duplicate\u0000 listing  ",
      details:
        "The same event was posted twice with a different title.\u0001\u0001",
    },
  });
  assert.equal(submittedReport.status, 201);
  assert.equal(submittedReport.data.report.status, "open");
  assert.equal(submittedReport.data.report.eventId, eventApprovedId);
  assert.equal(submittedReport.data.report.reason, "Duplicate listing");
  assert.equal(
    submittedReport.data.report.details,
    "The same event was posted twice with a different title.",
  );
  assert.equal(state.createdReports.length, 1);
  assert.equal(state.createdReports[0].reason, "Duplicate listing");

  const duplicateReport = await api(`/events/${eventApprovedId}/report`, {
    method: "POST",
    token: ownerToken,
    body: { reason: "Duplicate listing again" },
  });
  assert.equal(duplicateReport.status, 409);

  const reportList = await api("/admin/reports?status=open", {
    token: adminToken,
  });
  assert.equal(reportList.status, 200);
  assert.equal(reportList.data.count, 1);
  assert.equal(reportList.data.reports[0].event.title, "Approved Kabaddi League");
  assert.equal(reportList.data.reports[0].reporter.fullName, "Event Owner");
  assert.equal("passwordHash" in reportList.data.reports[0].reporter, false);

  const invalidReportFilter = await api("/admin/reports?status=unknown", {
    token: adminToken,
  });
  assert.equal(invalidReportFilter.status, 422);

  const reportId = submittedReport.data.report.id;
  const reviewReport = await api(`/admin/reports/${reportId}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "reviewed" },
  });
  assert.equal(reviewReport.status, 200);
  assert.equal(reviewReport.data.report.status, "reviewed");
  assert.equal(reviewReport.data.report.reviewedBy, adminId);
  assert.ok(reviewReport.data.report.reviewedAt);
  assert.equal(reviewReport.data.message, "Report marked as reviewed.");

  const dismissMissing = await api(`/admin/reports/${missingId}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "dismissed" },
  });
  assert.equal(dismissMissing.status, 404);

  const invalidReportUpdate = await api(`/admin/reports/${reportId}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "open" },
  });
  assert.equal(invalidReportUpdate.status, 422);
  assert.ok(invalidReportUpdate.data.errors.status);

  // Admin deletion removes the event and closes its open reports.
  const secondReport = await api(`/events/${eventApprovedId}/report`, {
    method: "POST",
    token: otherToken,
    body: { reason: "Misleading venue details" },
  });
  assert.equal(secondReport.status, 201);

  const deleteEvent = await api(`/admin/events/${eventApprovedId}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(deleteEvent.status, 200);
  assert.equal(deleteEvent.data.success, true);
  assert.deepEqual(state.deletedEvents, [eventApprovedId]);
  assert.equal(
    state.events.some((event) => event._id === eventApprovedId),
    false,
  );
  assert.equal(state.reportBulkUpdates.length, 1);
  assert.equal(state.reportBulkUpdates[0].filter.eventId, eventApprovedId);
  const closedReport = state.reports.find(
    (report) => report._id === secondReport.data.report.id,
  );
  assert.equal(closedReport.status, "reviewed");
  assert.equal(String(closedReport.reviewedBy), adminId);

  const deleteMissing = await api(`/admin/events/${missingId}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(deleteMissing.status, 404);

  const afterDeleteList = await api("/admin/events", { token: adminToken });
  assert.equal(afterDeleteList.data.count, 2);
});

test("admin dashboard report listing tolerates reports whose events were removed", async (t) => {
  const state = createState();
  const now = new Date("2026-12-23T10:00:00.000Z");
  state.reports.push({
    _id: "507f1f77bcf86cd799439301",
    eventId: missingId,
    reporterId: ownerId,
    reason: "Removed event report",
    details: null,
    status: "open",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const api = await startTestServer(t, () => installMockModels(state));

  const reports = await api("/admin/reports", { token: adminToken });
  assert.equal(reports.status, 200);
  assert.equal(reports.data.count, 1);
  assert.equal(reports.data.reports[0].event, null);
  assert.equal(reports.data.reports[0].reporter.id, ownerId);
  assert.equal(reports.data.reports[0].reviewer, null);
});
