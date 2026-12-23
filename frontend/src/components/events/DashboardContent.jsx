"use client";

import { useCallback, useEffect, useState } from "react";
import {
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
import DeleteEventButton from "@/components/events/DeleteEventButton";
import EventCard from "@/components/events/EventCard";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import Section from "@/components/ui/Section";
import { useAuth } from "@/hooks/useAuth";
import { getMyEvents } from "@/services/events.service";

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
};

function StatCard({ label, value, tone }) {
  const styles = STAT_STYLES[tone];
  const Icon = styles.icon;

  return (
    <Card padding="sm" className="flex items-center gap-3">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${styles.iconClass}`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        <p className="mt-0.5 text-2xl font-bold leading-none text-midnight">{value}</p>
      </div>
    </Card>
  );
}

function LoadingCards() {
  return (
    <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-96 animate-pulse rounded-2xl border border-border bg-surface"
        />
      ))}
    </div>
  );
}

export default function DashboardContent() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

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
      return totals;
    },
    { total: 0, pending: 0, approved: 0, rejected: 0 },
  );

  const handleDeleted = (eventId) => {
    setEvents((current) => current.filter((event) => event.id !== eventId));
  };

  return (
    <Section spacing="lg" aria-labelledby="dashboard-heading">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <LayoutDashboard className="size-4" aria-hidden="true" />
            My Dashboard
          </span>
          <h1
            id="dashboard-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl"
          >
            Welcome{user?.fullName ? `, ${user.fullName}` : ""}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">
            Post events, track their approval status, and update your event details from one
            place.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button href="/events/new" size="lg">
            <CalendarPlus className="size-4" aria-hidden="true" />
            Post New Event
          </Button>
          <Button href="/profile" variant="outline" size="lg">
            <UserRound className="size-4" aria-hidden="true" />
            View Profile
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total events" value={counts.total} tone="total" />
        <StatCard label="Pending approval" value={counts.pending} tone="pending" />
        <StatCard label="Approved" value={counts.approved} tone="approved" />
        <StatCard label="Rejected" value={counts.rejected} tone="rejected" />
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-midnight">My Events</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Pending and rejected events remain private until an admin approves them.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={loadEvents}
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
        <FormAlert type="error" className="mt-4">
          {error}
        </FormAlert>
      ) : null}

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
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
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
    </Section>
  );
}
