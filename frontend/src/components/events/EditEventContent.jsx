"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Edit3,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import EventForm from "@/components/events/EventForm";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";
import { useAuth } from "@/hooks/useAuth";
import { getEventById } from "@/services/events.service";

export default function EditEventContent({ eventId }) {
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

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

  if (isLoading) {
    return (
      <Section spacing="lg" aria-busy="true" aria-live="polite">
        <div
          role="status"
          className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center"
        >
          <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
          <p className="text-sm font-medium text-muted">Loading event...</p>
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
              ? "This event may not exist, or you do not have access to it."
              : error?.message ?? "Please check your connection and try again."}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {!isNotFound ? (
              <Button variant="outline" onClick={loadEvent}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Try again
              </Button>
            ) : null}
            <Button href="/dashboard">Back to Dashboard</Button>
          </div>
        </Card>
      </Section>
    );
  }

  const isOwner = Boolean(user && String(user.id) === String(event.userId));
  if (!isOwner) {
    return (
      <Section spacing="lg">
        <Card padding="lg" className="mx-auto max-w-xl text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-danger-tint text-danger">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-midnight">
            You cannot edit this event
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Only the user who posted this event can edit it.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button href={`/events/${event.id}`} variant="outline">
              View Event Details
            </Button>
            <Button href="/dashboard">Back to Dashboard</Button>
          </div>
        </Card>
      </Section>
    );
  }

  return (
    <Section spacing="lg" aria-labelledby="edit-event-heading">
      <div className="mx-auto max-w-4xl">
        <Button
          href={`/events/${event.id}`}
          variant="ghost"
          size="sm"
          className="-ml-3"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Event Details
        </Button>

        <div className="mt-4 max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <Edit3 className="size-4" aria-hidden="true" />
            Edit Event
          </span>
          <h1
            id="edit-event-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl"
          >
            Update your event
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">
            Edit the details for <span className="font-semibold text-midnight">{event.title}</span>.
            Changes are saved to your event while its publishing status stays unchanged.
          </p>
        </div>

        <div className="mt-8">
          <EventForm
            mode="edit"
            eventId={event.id}
            initialEvent={event}
            onUpdated={setEvent}
          />
        </div>
      </div>
    </Section>
  );
}
