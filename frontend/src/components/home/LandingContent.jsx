"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  Loader2,
  RefreshCw,
  SearchX,
  X,
} from "lucide-react";
import EventSection from "@/components/events/EventSection";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import Section from "@/components/ui/Section";
import { getApprovedEvents } from "@/services/events.service";
import { filterEvents, hasActiveFilters } from "@/utils/event-filters";
import Hero from "./Hero";

const EMPTY_FILTERS = { query: "", location: "" };

function LoadingEvents() {
  return (
    <Section
      spacing="md"
      className="scroll-mt-20"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
          <CalendarDays className="size-5" aria-hidden="true" />
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-midnight sm:text-3xl">
          Upcoming Events
        </h2>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium text-muted">
        <Loader2 className="size-4 animate-spin text-blue" aria-hidden="true" />
        Loading approved events...
      </p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-96 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
    </Section>
  );
}

export default function LandingContent() {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [formValues, setFormValues] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await getApprovedEvents();
      setEvents(data.events ?? []);
    } catch (loadError) {
      setError(
        loadError?.message ?? "Unable to load events. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filtersActive = hasActiveFilters(filters);
  const visibleEvents = useMemo(
    () => filterEvents(events, filters),
    [events, filters],
  );

  const handleFieldChange = (field) => (event) => {
    const { value } = event.target;
    setFormValues((current) => ({ ...current, [field]: value }));
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const nextFilters = {
      query: formValues.query.trim(),
      location: formValues.location.trim(),
    };

    setFilters(nextFilters);
    setFormValues(nextFilters);

    requestAnimationFrame(() => {
      document.getElementById("explore-events")?.scrollIntoView({ block: "start" });
    });
  };

  const handleClear = () => {
    setFilters(EMPTY_FILTERS);
    setFormValues(EMPTY_FILTERS);
  };

  return (
    <>
      <Hero values={formValues} onChange={handleFieldChange} onSubmit={handleSearch} />

      <div id="explore-events" className="scroll-mt-16">
        {filtersActive ? (
          <Section
            spacing="sm"
            tone="surface"
            className="border-y border-border"
            aria-live="polite"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                <span className="font-semibold text-midnight">
                  {visibleEvents.length} {visibleEvents.length === 1 ? "event" : "events"} found
                </span>
                {filters.query ? ` for "${filters.query}"` : ""}
                {filters.location
                  ? `${filters.query ? " in" : " near"} "${filters.location}"`
                  : ""}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClear}
                className="w-full sm:w-auto"
              >
                <X className="size-4" aria-hidden="true" />
                Clear search
              </Button>
            </div>
          </Section>
        ) : null}

        {isLoading ? (
          <LoadingEvents />
        ) : error ? (
          <Section spacing="lg">
            <Card padding="lg" className="mx-auto max-w-xl text-center">
              <FormAlert type="error">{error}</FormAlert>
              <Button variant="outline" className="mt-5" onClick={loadEvents}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Try again
              </Button>
            </Card>
          </Section>
        ) : visibleEvents.length > 0 ? (
          <EventSection
            id="upcoming-events"
            title={filtersActive ? "Matching Events" : "Upcoming Events"}
            description={
              filtersActive
                ? "Approved events matching your search."
                : "Approved events happening around you, sorted by event date."
            }
            icon={CalendarDays}
            tone="default"
            events={visibleEvents}
          />
        ) : (
          <Section spacing="lg">
            <Card padding="lg" className="mx-auto max-w-xl text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
                <SearchX className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-semibold text-midnight">
                {events.length === 0 ? "No approved events yet" : "No events found"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {events.length === 0
                  ? "New events appear here once they are approved by an admin. Have an event to share? Post it from your dashboard."
                  : "Try a different event name or location, or clear your search to see all approved events."}
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                {filtersActive ? (
                  <Button variant="outline" onClick={handleClear}>
                    Clear search
                  </Button>
                ) : (
                  <Button href="/events/new">
                    <CalendarPlus className="size-4" aria-hidden="true" />
                    Post an Event
                  </Button>
                )}
              </div>
            </Card>
          </Section>
        )}
      </div>
    </>
  );
}
