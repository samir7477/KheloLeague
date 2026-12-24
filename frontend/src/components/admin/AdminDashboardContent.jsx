"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import { getAdminStats } from "@/services/admin.service";
import { cn } from "@/utils/cn";

const METRIC_STYLES = {
  blue: "bg-blue-tint text-blue-hover",
  orange: "bg-orange-tint text-midnight",
  green: "bg-success-tint text-success",
  red: "bg-danger-tint text-danger",
  muted: "bg-light text-muted",
};

function MetricCard({ label, value, icon: Icon, tone = "blue" }) {
  return (
    <Card padding="sm" className="flex items-center gap-3">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          METRIC_STYLES[tone],
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        <p className="mt-0.5 text-2xl font-bold leading-none text-midnight">{value}</p>
      </div>
    </Card>
  );
}

function LoadingStats() {
  return (
    <div className="space-y-8" aria-hidden="true">
      {[0, 1, 2].map((section) => (
        <div key={section} className="space-y-4">
          <div className="h-6 w-44 animate-pulse rounded-lg bg-border" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-2xl border border-border bg-surface"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboardContent() {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getAdminStats();
      setStats(data.stats ?? null);
    } catch (loadError) {
      setError(loadError?.message ?? "Unable to load admin statistics. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Admin Dashboard
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-midnight sm:text-4xl">
            Platform overview
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">
            Monitor submitted events, moderate pending approvals, manage user accounts, and
            review reported listings.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadStats}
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

      {error ? (
        <FormAlert type="error">
          {error}
          <div className="mt-3">
            <Button type="button" variant="outline" size="sm" onClick={loadStats}>
              Try again
            </Button>
          </div>
        </FormAlert>
      ) : null}

      {isLoading ? <LoadingStats /> : null}

      {!isLoading && stats ? (
        <>
          <section aria-labelledby="admin-events-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="admin-events-heading"
                  className="text-xl font-bold tracking-tight text-midnight"
                >
                  Events
                </h2>
                <p className="mt-1 text-sm text-muted">
                  All user-submitted events and their approval status.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button href="/admin/events" variant="outline" size="sm">
                  All Events
                </Button>
                <Button href="/admin/events/pending" size="sm">
                  Review Pending
                </Button>
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Total events"
                value={stats.events.total}
                icon={CalendarDays}
                tone="blue"
              />
              <MetricCard
                label="Pending"
                value={stats.events.pending}
                icon={Clock}
                tone="orange"
              />
              <MetricCard
                label="Approved"
                value={stats.events.approved}
                icon={CheckCircle2}
                tone="green"
              />
              <MetricCard
                label="Rejected"
                value={stats.events.rejected}
                icon={XCircle}
                tone="red"
              />
            </div>
          </section>

          <section aria-labelledby="admin-users-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="admin-users-heading"
                  className="text-xl font-bold tracking-tight text-midnight"
                >
                  Users
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Account roles, verification, and suspension status.
                </p>
              </div>
              <Button href="/admin/users" variant="outline" size="sm">
                Manage Users
              </Button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <MetricCard
                label="Total users"
                value={stats.users.total}
                icon={Users}
                tone="blue"
              />
              <MetricCard
                label="Admins"
                value={stats.users.admins}
                icon={ShieldCheck}
                tone="orange"
              />
              <MetricCard
                label="Active"
                value={stats.users.active}
                icon={CheckCircle2}
                tone="green"
              />
              <MetricCard
                label="Pending"
                value={stats.users.pending}
                icon={Clock}
                tone="orange"
              />
              <MetricCard
                label="Suspended"
                value={stats.users.suspended}
                icon={XCircle}
                tone="red"
              />
            </div>
          </section>

          <section aria-labelledby="admin-reports-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="admin-reports-heading"
                  className="text-xl font-bold tracking-tight text-midnight"
                >
                  Reports
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Reported events submitted by the Khelo League community.
                </p>
              </div>
              <Button href="/admin/reports" variant="outline" size="sm">
                Review Reports
              </Button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <MetricCard
                label="Total reports"
                value={stats.reports.total}
                icon={Flag}
                tone="muted"
              />
              <MetricCard
                label="Open reports"
                value={stats.reports.open}
                icon={Flag}
                tone="orange"
              />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
