import { ArrowLeft, CalendarPlus } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";

export const metadata = {
  title: "Post Event",
  description: "Post a new event on Khelo League.",
};

export default function NewEventPage() {
  return (
    <Section spacing="lg" aria-labelledby="post-event-heading">
      <Card padding="lg" className="mx-auto max-w-2xl text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blue-tint text-blue-hover">
          <CalendarPlus className="size-6" aria-hidden="true" />
        </span>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange px-3 py-1 text-xs font-semibold uppercase tracking-wider text-midnight">
          Post Event
        </span>
        <h1
          id="post-event-heading"
          className="mt-4 text-2xl font-bold tracking-tight text-midnight sm:text-3xl"
        >
          Event posting is coming soon
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
          You are signed in and this page is protected. Event creation will be enabled in
          a future phase.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/dashboard" variant="outline">
            <ArrowLeft className="size-4" aria-hidden="true" />
            My Dashboard
          </Button>
          <Button href="/">Back to Home</Button>
        </div>
      </Card>
    </Section>
  );
}
