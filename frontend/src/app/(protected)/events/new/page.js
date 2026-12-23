import { CalendarPlus } from "lucide-react";
import EventForm from "@/components/events/EventForm";
import Section from "@/components/ui/Section";

export const metadata = {
  title: "Post Event",
  description: "Post a new event on Khelo League.",
};

export default function NewEventPage() {
  return (
    <Section spacing="lg" aria-labelledby="post-event-heading">
      <div className="mx-auto max-w-4xl">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <CalendarPlus className="size-4" aria-hidden="true" />
            Post Event
          </span>
          <h1
            id="post-event-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl"
          >
            Share your event with Khelo League
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">
            Fill in the details below to submit your event. New events are saved with
            pending approval status and become publicly visible only after an admin
            approves them.
          </p>
        </div>

        <div className="mt-8">
          <EventForm mode="create" />
        </div>
      </div>
    </Section>
  );
}
