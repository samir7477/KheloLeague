"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import AdminEventActions from "@/components/admin/AdminEventActions";
import EventCard from "@/components/events/EventCard";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import { getAdminEvents } from "@/services/admin.service";
import { cn } from "@/utils/cn";

const FILTER_LINKS = [
  { key: "", label: "All Events", href: "/admin/events" },
  { key: "published", label: "Published", href: "/admin/events/published" },
  { key: "hidden", label: "Hidden", href: "/admin/events/hidden" },
];

export default function AdminEventsContent({
  publishingStatus = "",
  title = "All Events",
  description = "Review every event posted to Khelo League, hide inappropriate listings, or delete them permanently.",
}) {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getAdminEvents({
        publishingStatus: publishingStatus || undefined,
        search: appliedSearch || undefined,
      });
      setEvents(data.events ?? []);
    } catch (loadError) {
      setError(loadError?.message ?? "Unable to load events. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [appliedSearch, publishingStatus]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleUpdated = (updatedEvent, message) => {
    setNotice(message || "Event updated successfully.");
    setError("");
    setEvents((current) => {
      if (
        publishingStatus &&
        updatedEvent.publishingStatus !== publishingStatus
      ) {
        return current.filter((event) => event.id !== updatedEvent.id);
      }
      return current.map((event) =>
        event.id === updatedEvent.id ? updatedEvent : event,
      );
    });
  };

  const handleDeleted = (eventId, message) => {
    setNotice(message || "Event deleted successfully.");
    setError("");
    setEvents((current) => current.filter((event) => event.id !== eventId));
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setNotice("");
    setAppliedSearch(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput("");
    setAppliedSearch("");
    setNotice("");
  };

  const refresh = () => {
    setNotice("");
    loadEvents();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Event Moderation
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-midnight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{description}</p>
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
        aria-label="Filter admin events by publishing status"
        className="flex flex-wrap gap-2"
      >
        {FILTER_LINKS.map((filter) => {
          const isActive = publishingStatus === filter.key;

          return (
            <Link
              key={filter.key || "all"}
              href={filter.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
                isActive
                  ? "border-blue bg-blue text-white"
                  : "border-border bg-surface text-midnight hover:border-blue hover:text-blue",
              )}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="admin-event-search" className="sr-only">
          Search submitted events
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="admin-event-search"
            name="search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by title, venue, city, district, or state"
            className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-3.5 text-sm text-midnight placeholder:text-muted/70 transition-all duration-200 hover:border-border-strong focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/20"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
        {appliedSearch ? (
          <Button type="button" variant="ghost" onClick={clearSearch}>
            <X className="size-4" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </form>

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
          ? "Loading submitted events..."
          : `${events.length} event${events.length === 1 ? "" : "s"} found`}
      </p>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-96 animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card padding="lg" className="text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-midnight">No events found</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            {appliedSearch
              ? "No events match your search in this category. Try a different keyword."
              : "There are no events in this category yet."}
          </p>
          {appliedSearch ? (
            <Button type="button" variant="outline" className="mt-5" onClick={clearSearch}>
              Clear Search
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              actions={
                <AdminEventActions
                  event={event}
                  onUpdated={handleUpdated}
                  onDeleted={handleDeleted}
                />
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
