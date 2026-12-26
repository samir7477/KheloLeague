import { USER_ROLES } from "../models/User.js";
import { EVENT_PUBLISHING_STATUSES } from "../models/Event.js";
import { REPORT_STATUSES } from "../models/Report.js";
import {
  sanitizeMultilineText,
  sanitizeSingleLineText,
} from "./sanitize-text.js";

const READABLE_ROLES = new Set(Object.values(USER_ROLES));
const ADMIN_PUBLISHING_STATUSES = new Set(
  Object.values(EVENT_PUBLISHING_STATUSES),
);
const ADMIN_ACCOUNT_STATUSES = new Set(["active", "suspended"]);
const FILTER_ACCOUNT_STATUSES = new Set(["active", "pending", "suspended"]);
const REVIEWABLE_REPORT_STATUSES = new Set([
  REPORT_STATUSES.REVIEWED,
  REPORT_STATUSES.DISMISSED,
]);

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function invalidBodyResult() {
  return {
    values: {},
    errors: { _form: "Request body must be a JSON object." },
  };
}

export function validateEventReportInput(body = {}) {
  if (!isPlainObject(body)) return invalidBodyResult();

  const reason = sanitizeSingleLineText(body.reason);
  const details = sanitizeMultilineText(body.details);
  const errors = {};

  if (!reason) {
    errors.reason = "Report reason is required.";
  } else if (reason.length < 3) {
    errors.reason = "Report reason must be at least 3 characters.";
  } else if (reason.length > 200) {
    errors.reason = "Report reason must be 200 characters or fewer.";
  }

  if (details.length > 1000) {
    errors.details = "Report details must be 1000 characters or fewer.";
  }

  return {
    values: {
      reason,
      details: details || null,
    },
    errors,
  };
}

export function validateAdminPublishingStatusInput(body = {}) {
  if (!isPlainObject(body)) return invalidBodyResult();

  const publishingStatus = readString(body.publishingStatus).toLowerCase();
  const errors = {};

  if (!ADMIN_PUBLISHING_STATUSES.has(publishingStatus)) {
    errors.publishingStatus = "Publishing status must be published or hidden.";
  }

  return { values: { publishingStatus }, errors };
}

export function validateAdminUserUpdateInput(body = {}) {
  if (!isPlainObject(body)) return invalidBodyResult();

  const values = {};
  const errors = {};
  let providedFieldCount = 0;

  if (Object.prototype.hasOwnProperty.call(body, "role")) {
    providedFieldCount += 1;
    const role = readString(body.role);
    if (!READABLE_ROLES.has(role)) {
      errors.role = "Role must be User or Admin.";
    } else {
      values.role = role;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "accountStatus")) {
    providedFieldCount += 1;
    const accountStatus = readString(body.accountStatus).toLowerCase();
    if (!ADMIN_ACCOUNT_STATUSES.has(accountStatus)) {
      errors.accountStatus = "Account status must be active or suspended.";
    } else {
      values.accountStatus = accountStatus;
    }
  }

  if (providedFieldCount === 0) {
    return {
      values: {},
      errors: { _form: "Provide a role or account status to update." },
    };
  }

  return { values, errors };
}

export function validateAdminReportUpdateInput(body = {}) {
  if (!isPlainObject(body)) return invalidBodyResult();

  const status = readString(body.status).toLowerCase();
  const errors = {};

  if (!REVIEWABLE_REPORT_STATUSES.has(status)) {
    errors.status = "Report status must be reviewed or dismissed.";
  }

  return { values: { status }, errors };
}

export function validateAdminEventFilter(query = {}) {
  if (
    query.publishingStatus === undefined ||
    query.publishingStatus === "" ||
    query.publishingStatus === "all"
  ) {
    return { publishingStatus: undefined, error: null };
  }

  const publishingStatus = readString(query.publishingStatus).toLowerCase();
  if (!Object.values(EVENT_PUBLISHING_STATUSES).includes(publishingStatus)) {
    return {
      publishingStatus: undefined,
      error: "Publishing status must be published or hidden.",
    };
  }

  return { publishingStatus, error: null };
}

export function validateAdminUserFilter(query = {}) {
  const filter = { role: undefined, accountStatus: undefined, search: "" };

  if (query.role !== undefined && query.role !== "") {
    const role = readString(query.role);
    if (!READABLE_ROLES.has(role)) {
      return { filter, errors: { role: "Role must be User or Admin." } };
    }
    filter.role = role;
  }

  if (query.accountStatus !== undefined && query.accountStatus !== "") {
    const accountStatus = readString(query.accountStatus).toLowerCase();
    if (!FILTER_ACCOUNT_STATUSES.has(accountStatus)) {
      return {
        filter,
        errors: {
          accountStatus: "Account status must be active, pending, or suspended.",
        },
      };
    }
    filter.accountStatus = accountStatus;
  }

  filter.search = readString(query.search).slice(0, 120);

  return { filter, errors: {} };
}

export function validateAdminReportFilter(query = {}) {
  if (query.status === undefined || query.status === "" || query.status === "all") {
    return { status: undefined, error: null };
  }

  const status = readString(query.status).toLowerCase();
  if (!Object.values(REPORT_STATUSES).includes(status)) {
    return {
      status: undefined,
      error: "Report status must be open, reviewed, or dismissed.",
    };
  }

  return { status, error: null };
}
