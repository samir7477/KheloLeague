"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Flag,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import StatusBadge from "@/components/events/StatusBadge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import { useAuth } from "@/hooks/useAuth";
import { getAdminReports, updateAdminReport } from "@/services/admin.service";
import {
  formatSubmittedDate,
} from "@/utils/event-display";
import { formatEventDate } from "@/utils/format-date";
import { cn } from "@/utils/cn";

const REPORT_FILTERS = [
  { key: "all", label: "All Reports" },
  { key: "open", label: "Open" },
  { key: "reviewed", label: "Reviewed" },
  { key: "dismissed", label: "Dismissed" },
];

const REPORT_STATUS_STYLES = {
  open: "bg-orange-tint text-midnight",
  reviewed: "bg-success-tint text-success",
  dismissed: "bg-light text-muted",
};

const REPORT_STATUS_LABELS = {
  open: "Open",
  reviewed: "Reviewed",
  dismissed: "Dismissed",
};

export default function AdminReportsContent() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("open");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getAdminReports(
        statusFilter === "all" ? {} : { status: statusFilter },
      );
      setReports(data.reports ?? []);
    } catch (loadError) {
      setError(loadError?.message ?? "Unable to load reports. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const refresh = () => {
    setNotice("");
    loadReports();
  };

  const handleUpdateReport = async (report, nextStatus) => {
    if (busyAction) return;

    setError("");
    setNotice("");
    setBusyAction(`${report.id}:${nextStatus}`);

    try {
      const data = await updateAdminReport(report.id, nextStatus);
      const updated = data.report;

      setReports((current) => {
        if (statusFilter !== "all" && updated.status !== statusFilter) {
          return current.filter((item) => item.id !== updated.id);
        }
        return current.map((item) => {
          if (item.id !== updated.id) return item;
          return {
            ...item,
            ...updated,
            event: item.event,
            reporter: item.reporter,
            reviewer: updated.reviewedBy
              ? { id: updated.reviewedBy, fullName: user?.fullName ?? "Admin" }
              : item.reviewer,
          };
        });
      });
      setNotice(data.message ?? "Report updated successfully.");
    } catch (updateError) {
      setError(updateError?.message ?? "Unable to update this report. Please try again.");
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <Flag className="size-4" aria-hidden="true" />
            Report Moderation
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-midnight sm:text-4xl">
            Reported Events
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">
            Review reports submitted by the community, then mark each report reviewed or dismiss
            it when no action is needed.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refresh}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-4" aria-hidden="true" />
          )}
          Refresh
        </Button>
      </div>

      <div
        role="group"
        aria-label="Filter reports by review status"
        className="flex flex-wrap gap-2"
      >
        {REPORT_FILTERS.map((filter) => {
          const isActive = statusFilter === filter.key;

          return (
            <button
              key={filter.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setNotice("");
                setStatusFilter(filter.key);
              }}
              className={cn(
                "inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
                isActive
                  ? "border-blue bg-blue text-white"
                  : "border-border bg-surface text-midnight hover:border-blue hover:text-blue",
              )}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {notice ? <FormAlert type="success">{notice}</FormAlert> : null}
      {error ? (
        <FormAlert type="error">
          {error}
          <div className="mt-3">
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              Try again
            </Button>
          </div>
        </FormAlert>
      ) : null}

      <p className="text-sm font-medium text-muted" role="status">
        {isLoading
          ? "Loading reports..."
          : `${reports.length} report${reports.length === 1 ? "" : "s"} found`}
      </p>

      {isLoading ? (
        <div className="space-y-4" aria-hidden="true">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card padding="lg" className="text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
            <Flag className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-midnight">No reports found</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            There are no reported events in this review category.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const reviewBusy = busyAction === `${report.id}:reviewed`;
            const dismissBusy = busyAction === `${report.id}:dismissed`;
            const anyBusy = Boolean(busyAction);
            const event = report.event;
            const locationLine = event
              ? [event.venueName, event.villageTownCity, event.district, event.state]
                  .filter(Boolean)
                  .join(", ")
              : "";

            return (
              <Card key={report.id} padding="md" as="article">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger-tint text-danger">
                      <Flag className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-midnight">
                          {report.reason}
                        </h2>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                            REPORT_STATUS_STYLES[report.status] ?? "bg-light text-muted",
                          )}
                        >
                          <span
                            className="size-1.5 rounded-full bg-current"
                            aria-hidden="true"
                          />
                          {REPORT_STATUS_LABELS[report.status] ?? report.status}
                        </span>
                      </div>
                      {report.details ? (
                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted">
                          {report.details}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted">
                        Reported by{" "}
                        <span className="font-semibold text-midnight">
                          {report.reporter?.fullName ?? "Unknown user"}
                        </span>
                        {report.reporter?.email ? ` (${report.reporter.email})` : ""}
                        {report.createdAt
                          ? ` on ${formatSubmittedDate(report.createdAt)}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-stretch">
                    {report.status !== "reviewed" ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleUpdateReport(report, "reviewed")}
                        disabled={anyBusy}
                        aria-label={`Mark report reviewed: ${report.reason}`}
                      >
                        {reviewBusy ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                        )}
                        {reviewBusy ? "Updating..." : "Mark Reviewed"}
                      </Button>
                    ) : null}

                    {report.status !== "dismissed" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleUpdateReport(report, "dismissed")}
                        disabled={anyBusy}
                        aria-label={`Dismiss report: ${report.reason}`}
                      >
                        {dismissBusy ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <XCircle className="size-4" aria-hidden="true" />
                        )}
                        {dismissBusy ? "Updating..." : "Dismiss Report"}
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Reported event
                    </p>
                    {event ? (
                      <div className="mt-2 rounded-xl border border-border bg-light/60 p-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-midnight">
                            {event.title}
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            <StatusBadge status={event.publishingStatus} />
                            {event.lifecycleStatus ? (
                              <StatusBadge status={event.lifecycleStatus} />
                            ) : null}
                          </div>
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-muted">
                          <p className="flex items-start gap-1.5">
                            <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-blue" aria-hidden="true" />
                            {formatEventDate(event.eventDate)}
                          </p>
                          <p className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 size-3.5 shrink-0 text-blue" aria-hidden="true" />
                            {locationLine}
                          </p>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button href={`/events/${event.id}`} variant="outline" size="sm">
                            View Event
                          </Button>
                          {event.publishingStatus !== "published" ? (
                            <Button href="/admin/events/hidden" variant="ghost" size="sm">
                              Review Hidden Events
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 rounded-xl border border-dashed border-border bg-light/60 p-3.5 text-sm text-muted">
                        This reported event has been deleted.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Review details
                    </p>
                    <p className="mt-2 text-sm leading-6 text-midnight">
                      {report.reviewedAt
                        ? `Reviewed by ${
                            report.reviewer?.fullName ?? "an admin"
                          } on ${formatSubmittedDate(report.reviewedAt)}.`
                        : "Open report - waiting for admin review."}
                    </p>
                    {report.reporter ? (
                      <p className="mt-2 text-xs text-muted">
                        Reporter ID: <span className="font-mono">{report.reporter.id}</span>
                      </p>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-muted">
        <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
        Admin actions are verified by the backend on every request.
      </p>
    </div>
  );
}
