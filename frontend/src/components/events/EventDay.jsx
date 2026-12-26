import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import { formatEventDate } from "@/utils/format-date";
import EventPoster from "./EventPoster";
import StatusBadge from "./StatusBadge";

export default function EventDay({ event }) {
  if (!event) return null;

  const { id, title, eventDate, venueName, villageTownCity, posterUrl, publishingStatus } =
    event;

  return (
    <Section
      id="event-day"
      tone="midnight"
      spacing="md"
      className="relative scroll-mt-20 overflow-hidden"
      aria-labelledby="event-day-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-0 size-80 rounded-full bg-blue/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-0 size-72 rounded-full bg-orange/20 blur-3xl"
      />

      <div className="relative grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-orange px-3 py-1 text-xs font-semibold uppercase tracking-wider text-midnight">
            <CalendarDays className="size-4" aria-hidden="true" />
            Event Day
          </span>

          <h2
            id="event-day-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl"
          >
            The next big day is on the calendar.
          </h2>

          <p className="mt-3 max-w-xl text-base leading-7 text-white/75">
            One day, one venue, and a full crowd of players and supporters. Here is what is
            coming up next.
          </p>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-semibold text-white">{title}</h3>
              <StatusBadge status={publishingStatus} onDark />
            </div>

            <dl className="mt-4 flex flex-col gap-3 text-sm text-white/80 sm:flex-row sm:flex-wrap sm:gap-x-6">
              <div className="flex items-center gap-2">
                <CalendarDays className="size-4 shrink-0 text-orange" aria-hidden="true" />
                <dt className="sr-only">Date</dt>
                <dd>{formatEventDate(eventDate)}</dd>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden="true" />
                <dt className="sr-only">Location</dt>
                <dd>
                  {venueName}, {villageTownCity}
                </dd>
              </div>
            </dl>

            <Button
              href={`/events/${id}`}
              className="mt-6 w-full sm:w-auto"
              aria-label={`View details for ${title}`}
            >
              View Details
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <EventPoster
          date={eventDate}
          posterUrl={posterUrl}
          title={title}
          className="aspect-[4/3] rounded-3xl shadow-2xl ring-1 ring-white/10"
        />
      </div>
    </Section>
  );
}
