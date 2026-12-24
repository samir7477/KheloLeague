"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Loader2,
  Pencil,
  RefreshCw,
  UserRound,
  XCircle,
} from "lucide-react";
import DashboardShell from "@/components/dashboard/DashboardShell";
import DeleteEventButton from "@/components/events/DeleteEventButton";
import EventCard from "@/components/events/EventCard";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import { useAuth } from "@/hooks/useAuth";
import { getMyEvents } from "@/services/events.service";
import { cn } from "@/utils/cn";

const APPROVAL_FILTERS = ["pending", "approved", "rejected"];
const LIFECYCLE_FILTERS = ["upcoming", "event_day", "ended"];

const EVENT_FILTERS = [
  { key: "all", label: "All Events" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "upcoming", label: "Upcoming" },
  { key: "event_day", label: "Event Day" },
  { key: "ended", label: "Ended" },
];

const STAT_STYLES = {
  total: {
    icon: CalendarDays,
    iconClass: "bg-blue-tint text-blue-hover",
  },
  pending: {
    icon: Clock,
    iconClass: "bg-orange-tint text-midnight",
  },
  approved: {
    icon: CheckCircle2,
    iconClass: "bg-success-tint text-success",
  },
  rejected: {
    icon: XCircle,
    iconClass: "bg-danger-tint text-danger",
  },
  upcoming: {
    icon: CalendarClock,
    iconClass: "bg-blue-tint text-blue-hover",
  },
  event_day: {
    icon: Clock,
    iconClass: "bg-orange-tint text-midnight",
  },
  ended: {
    icon: CheckCircle2,
    iconClass: "bg-light text-muted",
  },
};

function MetricCard({ label, value, tone }) {
  const styles = STAT_STYLES[tone];
  const Icon = styles.icon;

  return (
    <Card padding="sm" className="flex items-center gap-3">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          styles.iconClass,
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

function LoadingCards() {
  return (
    <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-96 animate-pulse rounded-2xl border border-border bg-surface"
        />
      ))}
    </div>
  );
}

function matchesFilter(event, filterKey) {
  if (filterKey === "all") return true;
  if (APPROVAL_FILTERS.includes(filterKey)) {
    return event.approvalStatus === filterKey;
  }
  if (LIFECYCLE_FILTERS.includes(filterKey)) {
    return event.lifecycleStatus === filterKey;
  }
  return true;
}

function countEvents(events, filterKey) {
  return events.filter((event) => matchesFilter(event, filterKey)).length;
}

export default function DashboardContent() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getMyEvents();
      setEvents(data.events ?? []);
    } catch (loadError) {
      setError(
        loadError?.message ?? "Unable to load your events. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const counts = events.reduce(
    (totals, event) => {
      totals.total += 1;
      if (event.approvalStatus === "pending") totals.pending += 1;
      if (event.approvalStatus === "approved") totals.approved += 1;
      if (event.approvalStatus === "rejected") totals.rejected += 1;
      if (event.lifecycleStatus === "upcoming") totals.upcoming += 1;
      if (event.lifecycleStatus === "event_day") totals.event_day += 1;
      if (event.lifecycleStatus === "ended") totals.ended += 1;
      return totals;
    },
    {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      upcoming: 0,
      event_day: 0,
      ended: 0,
    },
  );

  const filteredEvents = events.filter((event) => matchesFilter(event, statusFilter));

  const handleDeleted = (eventId) => {
    setEvents((current) => current.filter((event) => event.id !== eventId));
    setNotice("Event deleted successfully.");
  };

  const refreshEvents = () => {
    setNotice("");
    loadEvents();
  };

  return (
    <DashboardShell variant="user" activeKey="overview">
      <div id="overview" className="scroll-mt-24 space-y-8">
        <Card
          padding="lg"
          className="relative overflow-hidden border-0 bg-midnight text-white shadow-card"
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -right-16 -top-20 size-64 rounded-full bg-blue/35 blur-3xl" />
            <div className="absolute -bottom-24 left-1/3 size-56 rounded-full bg-orange/20 blur-3xl" />
          </div>
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                <LayoutDashboard className="size-3.5 text-orange" aria-hidden="true" />
                User Dashboard
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white/85">
                <UserRound className="size-3.5" aria-hidden="true" />
                {user?.role === "Admin" ? "Admin account" : "Player account"}
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Welcome{user?.fullName ? `, ${user.fullName}` : ""}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75 sm:text-base sm:leading-7">
              Post events, track approval and event-day statuses, edit your listings, and keep
              your Khelo League profile up to date.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/events/new" variant="accent" size="lg">
                <CalendarPlus className="size-4" aria-hidden="true" />
                Post New Event
              </Button>
              <Button
                href="/profile"
                variant="outline"
                size="lg"
                className="border-white/25 bg-white/10 text-white hover:border-white/40 hover:bg-white/15 hover:text-white"
              >
                <UserRound className="size-4" aria-hidden="true" />
                Profile Settings
              </Button>
            </div>
          </div>
        </Card>

        {notice ? <FormAlert type="success">{notice}</FormAlert> : null}
        {error ? <FormAlert type="error">{error}</FormAlert> : null}

        <section aria-labelledby="approval-overview-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="approval-overview-heading"
                className="text-xl font-bold tracking-tight text-midnight"
              >
                Approval overview
              </h2>
              <p className="mt-1 text-sm text-muted">
                Track whether your submitted events are pending, approved, or rejected.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={refreshEvents}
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

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Total events" value={counts.total} tone="total" />
            <MetricCard label="Pending" value={counts.pending} tone="pending" />
            <MetricCard label="Approved" value={counts.approved} tone="approved" />
            <MetricCard label="Rejected" value={counts.rejected} tone="rejected" />
          </div>
        </section>

        <section aria-labelledby="lifecycle-overview-heading">
          <div>
            <h2
              id="lifecycle-overview-heading"
              className="text-xl font-bold tracking-tight text-midnight"
            >
              Event timeline
            </h2>
            <p className="mt-1 text-sm text-muted">
              Lifecycle status updates automatically based on each event date.
            </p>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <MetricCard label="Upcoming" value={counts.upcoming} tone="upcoming" />
            <MetricCard label="Event Day" value={counts.event_day} tone="event_day" />
            <MetricCard label="Ended" value={counts.ended} tone="ended" />
          </div>
        </section>

        <section
          id="my-events"
          aria-labelledby="my-events-heading"
          className="scroll-mt-24"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="my-events-heading"
                className="text-2xl font-bold tracking-tight text-midnight"
              >
                My Posted Events
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Pending and rejected events stay private until an admin approves them. Edit or
                delete any event you posted.
              </p>
            </div>
            <Button href="/events/new" size="sm">
              <CalendarPlus className="size-4" aria-hidden="true" />
              Post Event
            </Button>
          </div>

          <div
            role="group"
            aria-label="Filter events by status"
            className="mt-4 flex flex-wrap gap-2"
          >
            {EVENT_FILTERS.map((filter) => {
              const isActive = statusFilter === filter.key;
              const count = countEvents(events, filter.key);

              return (
                <button
                  key={filter.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(filter.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
                    isActive
                      ? "border-blue bg-blue text-white"
                      : "border-border bg-surface text-midnight hover:border-blue hover:text-blue",
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                      isActive ? "bg-white/20 text-white" : "bg-light text-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <LoadingCards />
          ) : events.length === 0 ? (
            <Card padding="lg" className="mt-5 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
                <CalendarPlus className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-semibold text-midnight">
                You haven&apos;t posted any events yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                Share your first event with the Khelo League community. It will be reviewed by
                an admin before appearing publicly.
              </p>
              <Button href="/events/new" className="mt-6">
                <CalendarPlus className="size-4" aria-hidden="true" />
                Post Your First Event
              </Button>
            </Card>
          ) : filteredEvents.length === 0 ? (
            <Card padding="lg" className="mt-5 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-light text-muted">
                <CalendarDays className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-midnight">
                No events match this filter
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                Try another approval or timeline status to see more of your posted events.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => setStatusFilter("all")}
              >
                Clear Filter
              </Button>
            </Card>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  actions={
                    <div className="grid gap-2">
                      <Button
                        href={`/events/${event.id}/edit`}
                        variant="outline"
                        size="sm"
                        className="w-full"
                        aria-label={`Edit ${event.title}`}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                        Edit Event
                      </Button>
                      <DeleteEventButton
                        eventId={event.id}
                        eventTitle={event.title}
                        onDeleted={handleDeleted}
                      />
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
