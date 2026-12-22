import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { formatEventDate } from "@/utils/format-date";
import EventPoster from "./EventPoster";
import StatusBadge from "./StatusBadge";

export default function EventCard({ event }) {
  const { title, date, location, status, posterTone, slug } = event;

  return (
    <Card
      as="article"
      padding="none"
      interactive
      className="group flex h-full flex-col overflow-hidden"
    >
      <EventPoster
        date={date}
        tone={posterTone}
        className="aspect-[16/10] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold leading-snug text-midnight">{title}</h3>
          <StatusBadge status={status} />
        </div>

        <dl className="mt-4 space-y-2.5 text-sm text-muted">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-blue" aria-hidden="true" />
            <dt className="sr-only">Date</dt>
            <dd>{formatEventDate(date)}</dd>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
            <dt className="sr-only">Location</dt>
            <dd>
              {location.venue}, {location.city}
            </dd>
          </div>
        </dl>

        <div className="mt-auto pt-5">
          <Button
            href={`/events/${slug}`}
            variant="outline"
            size="sm"
            className="group/button w-full"
            aria-label={`View details for ${title}`}
          >
            View Details
            <ArrowRight
              className="size-4 transition-transform duration-200 group-hover/button:translate-x-0.5"
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>
    </Card>
  );
}
