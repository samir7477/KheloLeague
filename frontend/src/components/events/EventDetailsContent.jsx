"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Edit3,
  ExternalLink,
  Flag,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  UserRound,
  XCircle,
} from "lucide-react";
import DeleteEventButton from "@/components/events/DeleteEventButton";
import EventPoster from "@/components/events/EventPoster";
import StatusBadge from "@/components/events/StatusBadge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import Section from "@/components/ui/Section";
import TextAreaField from "@/components/ui/TextAreaField";
import { useAuth } from "@/hooks/useAuth";
import { getEventById, reportEvent } from "@/services/events.service";
import {
  formatEntryFee,
  formatSubmittedDate,
  formatTimeLabel,
} from "@/utils/event-display";
import { formatEventDate } from "@/utils/format-date";

function DetailItem({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </dt>
        <dd className="mt-0.5 break-words text-sm font-medium text-midnight">{children}</dd>
      </div>
    </div>
  );
}

export default function EventDetailsContent({ eventId }) {
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportValues, setReportValues] = useState({ reason: "", details: "" });
  const [reportErrors, setReportErrors] = useState({});
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState("");
  const [isReporting, setIsReporting] = useState(false);

  const loadEvent = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await getEventById(eventId);
      setEvent(data.event ?? null);
    } catch (loadError) {
      setError(loadError ?? null);
      setEvent(null);
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleReportChange = (field) => (changeEvent) => {
    const { value } = changeEvent.target;
    setReportValues((current) => ({ ...current, [field]: value }));
    setReportErrors((current) => ({ ...current, [field]: undefined }));
    setReportError("");
  };

  const handleReportSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    if (isReporting || !event?.id) return;

    const reason = reportValues.reason.trim();
    const details = reportValues.details.trim();
    const nextErrors = {};

    if (!reason) nextErrors.reason = "Report reason is required.";
    else if (reason.length < 3) nextErrors.reason = "Report reason must be at least 3 characters.";
    else if (reason.length > 200) nextErrors.reason = "Report reason must be 200 characters or fewer.";
    if (details.length > 1000) nextErrors.details = "Report details must be 1000 characters or fewer.";

    setReportErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setReportError("");
    setIsReporting(true);

    try {
      await reportEvent(event.id, { reason, details });
      setReportSuccess("Report submitted. Our team will review it.");
      setIsReportOpen(false);
      setReportValues({ reason: "", details: "" });
      setReportErrors({});
    } catch (submitError) {
      if (submitError?.errors) {
        setReportErrors((current) => ({ ...current, ...submitError.errors }));
      }
      setReportError(submitError?.message ?? "Unable to submit report. Please try again.");
    } finally {
      setIsReporting(false);
    }
  };

  if (isLoading) {
    return (
      <Section spacing="lg" aria-busy="true" aria-live="polite">
        <div
          role="status"
          className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center"
        >
          <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
          <p className="text-sm font-medium text-muted">Loading event details...</p>
        </div>
      </Section>
    );
  }

  if (error || !event) {
    const isNotFound = error?.status === 404;
    return (
      <Section spacing="lg">
        <Card padding="lg" className="mx-auto max-w-xl text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
            <XCircle className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-midnight">
            {isNotFound ? "Event not found" : "Unable to load event"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {isNotFound
              ? "This event may not exist, or it may still be awaiting admin approval."
              : error?.message ?? "Please check your connection and try again."}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {!isNotFound ? (
              <Button variant="outline" onClick={loadEvent}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Try again
              </Button>
            ) : null}
            <Button href="/">Back to Events</Button>
          </div>
        </Card>
      </Section>
    );
  }

  const isOwner = Boolean(user && String(user.id) === String(event.userId));
  const isApproved = event.approvalStatus === "approved";
  const timeLabel = formatTimeLabel(event.startTime);
  const feeLabel = formatEntryFee(event.entryFee);
  const submittedLabel = formatSubmittedDate(event.createdAt);
  const contactHref = `tel:${String(event.contactNumber ?? "").replace(/[^\d+]/g, "")}`;
  const mapLocation = event.mapLocation?.trim() ?? "";
  const mapIsUrl = /^https?:\/\//i.test(mapLocation);

  return (
    <Section spacing="lg" aria-labelledby="event-details-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button href="/" variant="ghost" size="sm" className="-ml-3">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Events
        </Button>

        {isOwner ? (
          <div className="flex flex-wrap items-start gap-2">
            <Button href={`/events/${event.id}/edit`} variant="outline" size="sm">
              <Edit3 className="size-4" aria-hidden="true" />
              Edit Event
            </Button>
            <DeleteEventButton
              eventId={event.id}
              eventTitle={event.title}
              redirectTo="/dashboard"
              size="sm"
            />
          </div>
        ) : null}
      </div>

      {isOwner && !isApproved ? (
        <FormAlert type="info" className="mt-5">
          {event.approvalStatus === "pending"
            ? "This event is pending admin approval. It is visible only to you until it is approved."
            : "This event was not approved and is not publicly visible."}
        </FormAlert>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-start">
        <Card padding="none" className="overflow-hidden">
          <EventPoster
            date={event.eventDate}
            posterUrl={event.posterUrl}
            title={event.title}
            className="aspect-[4/3]"
          />
        </Card>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={event.approvalStatus} />
            {event.lifecycleStatus ? <StatusBadge status={event.lifecycleStatus} /> : null}
            {submittedLabel ? (
              <span className="text-xs font-medium text-muted">
                Submitted {submittedLabel}
              </span>
            ) : null}
          </div>

          <h1
            id="event-details-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl"
          >
            {event.title}
          </h1>

          <p className="mt-4 whitespace-pre-line text-base leading-7 text-muted">
            {event.description}
          </p>

          <dl className="mt-7 grid gap-5 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:grid-cols-2">
            <DetailItem icon={CalendarDays} label="Event date">
              {formatEventDate(event.eventDate)}
            </DetailItem>
            <DetailItem icon={Clock} label="Start time">
              {timeLabel ?? "Not specified"}
            </DetailItem>
            <DetailItem icon={MapPin} label="Venue">
              {event.venueName}
            </DetailItem>
            <DetailItem icon={MapPin} label="Village / Town / City">
              {event.villageTownCity}
            </DetailItem>
            <DetailItem icon={IndianRupee} label="Entry fee">
              {feeLabel ?? "Not specified"}
            </DetailItem>
            <DetailItem icon={MapPin} label="District & state">
              {event.district}, {event.state}
            </DetailItem>
          </dl>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card padding="lg" as="section" aria-labelledby="venue-location-heading">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-tint text-midnight">
              <MapPin className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="venue-location-heading" className="text-lg font-semibold text-midnight">
                Venue & location
              </h2>
              <p className="text-sm text-muted">Where the event takes place.</p>
            </div>
          </div>

          <dl className="mt-6 space-y-4 border-t border-border pt-5 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Venue
              </dt>
              <dd className="mt-1 font-medium text-midnight">{event.venueName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Address
              </dt>
              <dd className="mt-1 font-medium leading-6 text-midnight">
                {event.villageTownCity}, {event.district}, {event.state}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Map location
              </dt>
              <dd className="mt-1 font-medium leading-6 text-midnight">
                {mapLocation ? (
                  mapIsUrl ? (
                    <a
                      href={mapLocation}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
                    >
                      Open map location
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  ) : (
                    mapLocation
                  )
                ) : (
                  <span className="font-normal text-muted">Not provided</span>
                )}
              </dd>
            </div>
          </dl>
        </Card>

        <Card padding="lg" as="section" aria-labelledby="organiser-details-heading">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="organiser-details-heading"
                className="text-lg font-semibold text-midnight"
              >
                Organiser details
              </h2>
              <p className="text-sm text-muted">Get in touch with the event organiser.</p>
            </div>
          </div>

          <dl className="mt-6 space-y-4 border-t border-border pt-5 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Organiser
              </dt>
              <dd className="mt-1 font-medium text-midnight">{event.organiserName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                Contact number
              </dt>
              <dd className="mt-1 font-medium text-midnight">{event.contactNumber}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:flex-wrap">
            <Button href={contactHref} size="lg" className="w-full sm:w-auto">
              <Phone className="size-4" aria-hidden="true" />
              Call organiser
            </Button>
            <Button href="/#upcoming-events" variant="outline" size="lg" className="w-full sm:w-auto">
              Explore more events
            </Button>
          </div>
        </Card>
      </div>

      {user && !isOwner ? (
        <Card
          padding="lg"
          as="section"
          className="mt-8"
          aria-labelledby="report-event-heading"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger-tint text-danger">
                <Flag className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="report-event-heading" className="text-lg font-semibold text-midnight">
                  Report this event
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Let our admins know if this listing is inaccurate, duplicate, or inappropriate.
                </p>
              </div>
            </div>
            {!reportSuccess && !isReportOpen ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setReportError("");
                  setIsReportOpen(true);
                }}
              >
                <Flag className="size-4" aria-hidden="true" />
                Report Event
              </Button>
            ) : null}
          </div>

          {reportSuccess ? (
            <FormAlert type="success" className="mt-4">
              {reportSuccess}
            </FormAlert>
          ) : null}

          {isReportOpen ? (
            <form onSubmit={handleReportSubmit} noValidate className="mt-5 space-y-4 border-t border-border pt-5">
              {reportError ? <FormAlert type="error">{reportError}</FormAlert> : null}

              <FormField
                id="report-reason"
                name="reason"
                type="text"
                label="Reason for reporting"
                placeholder="For example: Duplicate listing or wrong venue"
                value={reportValues.reason}
                onChange={handleReportChange("reason")}
                error={reportErrors.reason}
                maxLength={200}
                disabled={isReporting}
              />

              <TextAreaField
                id="report-details"
                name="details"
                label="Additional details (optional)"
                placeholder="Share any details that will help our team review this report."
                value={reportValues.details}
                onChange={handleReportChange("details")}
                error={reportErrors.details}
                maxLength={1000}
                rows={4}
                disabled={isReporting}
              />

              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={isReporting}>
                  {isReporting ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Flag className="size-4" aria-hidden="true" />
                  )}
                  {isReporting ? "Submitting..." : "Submit Report"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsReportOpen(false);
                    setReportErrors({});
                    setReportError("");
                  }}
                  disabled={isReporting}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      ) : null}
    </Section>
  );
}
