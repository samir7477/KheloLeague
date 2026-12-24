function toObject(source) {
  return source && typeof source.toObject === "function" ? source.toObject() : source ?? {};
}

function referenceId(value) {
  if (value && typeof value === "object" && "_id" in value) {
    return String(value._id);
  }
  return value == null ? null : String(value);
}

export function toPublicReport(report) {
  const source = toObject(report);

  return {
    id: String(source._id ?? source.id),
    eventId: referenceId(source.eventId),
    reporterId: referenceId(source.reporterId),
    reason: source.reason,
    details: source.details ?? null,
    status: source.status,
    reviewedBy: referenceId(source.reviewedBy),
    reviewedAt: source.reviewedAt ?? null,
    createdAt: source.createdAt ?? null,
    updatedAt: source.updatedAt ?? null,
  };
}

export function toAdminReport(report, { event = null, reporter = null, reviewer = null } = {}) {
  return {
    ...toPublicReport(report),
    event: event ?? null,
    reporter: reporter
      ? {
          id: String(reporter._id ?? reporter.id),
          fullName: reporter.fullName ?? null,
          email: reporter.email ?? null,
        }
      : null,
    reviewer: reviewer
      ? {
          id: String(reviewer._id ?? reviewer.id),
          fullName: reviewer.fullName ?? null,
        }
      : null,
  };
}
