"use client";

import { useState } from "react";
import { CalendarDays, MapPin, SearchX, Sparkles, X } from "lucide-react";
import EventDay from "@/components/events/EventDay";
import EventSection from "@/components/events/EventSection";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";
import { sampleEvents } from "@/data/sample-events";
import { filterEvents, hasActiveFilters } from "@/utils/event-filters";
import Hero from "./Hero";

const eventSections = [
  {
    id: "upcoming-events",
    title: "Upcoming Events",
    description: "Fresh fixtures and community competitions coming up next.",
    icon: CalendarDays,
    tone: "default",
    events: sampleEvents.upcoming,
  },
  {
    id: "near-you",
    title: "Events Near You",
    description: "A look at events happening close to your village, town or city.",
    icon: MapPin,
    tone: "surface",
    events: sampleEvents.nearYou,
  },
  {
    id: "recently-added",
    title: "Recently Added Events",
    description: "The newest events added to Khelo League.",
    icon: Sparkles,
    tone: "default",
    events: sampleEvents.recentlyAdded,
  },
];

const EMPTY_FILTERS = { query: "", location: "" };

export default function LandingContent() {
  const [formValues, setFormValues] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const filtersActive = hasActiveFilters(filters);

  const visibleSections = eventSections
    .map((section) => ({ ...section, events: filterEvents(section.events, filters) }))
    .filter((section) => !filtersActive || section.events.length > 0);

  const eventDay = filtersActive
    ? filterEvents([sampleEvents.eventDay], filters)[0]
    : sampleEvents.eventDay;
  const showEventDay = Boolean(eventDay);

  const resultCount =
    visibleSections.reduce((total, section) => total + section.events.length, 0) +
    (showEventDay ? 1 : 0);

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
        {filtersActive && (
          <Section
            spacing="sm"
            tone="surface"
            className="border-y border-border"
            aria-live="polite"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                <span className="font-semibold text-midnight">
                  {resultCount} {resultCount === 1 ? "event" : "events"} found
                </span>
                {filters.query ? ` for “${filters.query}”` : ""}
                {filters.location
                  ? `${filters.query ? " in" : " near"} “${filters.location}”`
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
        )}

        {visibleSections.map((section) => (
          <EventSection
            key={section.id}
            id={section.id}
            title={section.title}
            description={section.description}
            icon={section.icon}
            tone={section.tone}
            events={section.events}
          />
        ))}

        {showEventDay && <EventDay event={eventDay} />}

        {resultCount === 0 && (
          <Section spacing="lg">
            <Card padding="lg" className="mx-auto max-w-xl text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
                <SearchX className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-semibold text-midnight">No events found</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Try a different event name or location, or clear your search to see all
                events.
              </p>
              <Button variant="outline" className="mt-6" onClick={handleClear}>
                Clear search
              </Button>
            </Card>
          </Section>
        )}
      </div>
    </>
  );
}
