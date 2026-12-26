import { ArrowRight, CalendarDays, Clock, IndianRupee, MapPin } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { formatEntryFee, formatTimeLabel } from "@/utils/event-display";
import { formatEventDate } from "@/utils/format-date";
import EventPoster from "./EventPoster";
import StatusBadge from "./StatusBadge";

export default function EventCard({ event, actions, showStatus = true }) {
  if (!event) return null;

  const {
    id,
    title,
    eventDate,
    startTime,
    venueName,
    villageTownCity,
    district,
    state,
    posterUrl,
    entryFee,
    publishingStatus,
    lifecycleStatus,
  } = event;
  const timeLabel = formatTimeLabel(startTime);
  const feeLabel = formatEntryFee(entryFee);
  const locationLine = [venueName, villageTownCity, district, state]
    .filter(Boolean)
    .join(", ");

  return (
    <Card
      as="article"
      padding="none"
      interactive
      className="group flex h-full flex-col overflow-hidden"
    >
      <EventPoster
        date={eventDate}
        posterUrl={posterUrl}
        title={title}
        className="aspect-[16/10]"
        imageClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold leading-snug text-midnight">{title}</h3>
          {showStatus ? (
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <StatusBadge status={publishingStatus} />
              {lifecycleStatus ? <StatusBadge status={lifecycleStatus} /> : null}
            </div>
          ) : null}
        </div>

        <dl className="mt-4 space-y-2.5 text-sm text-muted">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
            <dt className="sr-only">Date</dt>
            <dd>{formatEventDate(eventDate)}</dd>
          </div>
          {timeLabel ? (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
              <dt className="sr-only">Start time</dt>
              <dd>{timeLabel}</dd>
            </div>
          ) : null}
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
            <dt className="sr-only">Location</dt>
            <dd>{locationLine}</dd>
          </div>
          {feeLabel ? (
            <div className="flex items-start gap-2">
              <IndianRupee className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
              <dt className="sr-only">Entry fee</dt>
              <dd>{feeLabel}</dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-auto space-y-2.5 pt-5">
          <Button
            href={`/events/${id}`}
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
          {actions}
        </div>
      </div>
    </Card>
  );
}
