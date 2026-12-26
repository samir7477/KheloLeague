import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  HeartHandshake,
  Info,
  Users,
} from "lucide-react";
import StaticPageShell from "@/components/content/StaticPageShell";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "About Us",
  description: "Learn how Khelo League helps communities discover and share local events.",
};

const pillars = [
  {
    icon: Users,
    title: "Built for local communities",
    description:
      "Khelo League connects people with the events happening in their village, town and city, from sports competitions to cultural gatherings.",
  },
  {
    icon: CalendarDays,
    title: "Simple event discovery",
    description:
      "Browse approved events in one place, search by name or location, and open full details including venue, date, time and organiser contact.",
  },
  {
    icon: ClipboardCheck,
    title: "Fair and moderated listings",
    description:
      "Every submitted event is reviewed by an admin before it appears publicly, helping keep listings accurate and appropriate for everyone.",
  },
];

const steps = [
  {
    title: "Create your account",
    description: "Sign up with your email address and verify it with the one-time code sent to you.",
  },
  {
    title: "Post your event",
    description:
      "Add event details, an optional poster, venue information and a contact number from your dashboard.",
  },
  {
    title: "Get approved and discovered",
    description:
      "Once approved, your event appears on the home page for the community to find and share.",
  },
];

export default function AboutPage() {
  return (
    <StaticPageShell
      eyebrow="About Khelo League"
      title="Bringing local events and communities closer"
      description="Khelo League is a community event platform designed to make it easier to find what is happening nearby — and to share the events you care about with the people around you."
      icon={Info}
    >
      <div className="grid gap-5 md:grid-cols-3">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <Card key={pillar.title} padding="lg" className="h-full">
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-midnight">{pillar.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{pillar.description}</p>
            </Card>
          );
        })}
      </div>

      <div className="mt-12">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-tint text-midnight">
            <HeartHandshake className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-midnight">How it works</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              From sign-up to sharing your event in three straightforward steps.
            </p>
          </div>
        </div>

        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Card padding="md" className="h-full">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-midnight text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-base font-semibold text-midnight">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{step.description}</p>
              </Card>
            </li>
          ))}
        </ol>
      </div>

      <Card variant="highlight" padding="lg" className="mt-12">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-midnight">Ready to share an event?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              Post your event from your dashboard and reach your local community.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button href="/events/new">
              Post an Event
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/contact" variant="outline">
              Contact Us
            </Button>
          </div>
        </div>
      </Card>
    </StaticPageShell>
  );
}
