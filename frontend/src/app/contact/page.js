import {
  ArrowRight,
  CircleHelp,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import StaticPageShell from "@/components/content/StaticPageShell";
import { footerContact } from "@/components/layout/nav-links";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Contact Us",
  description: "Get in touch with the Khelo League team for questions, support and feedback.",
};

const contactChannels = [
  {
    icon: Mail,
    label: "Email us",
    value: footerContact.email,
    href: `mailto:${footerContact.email}`,
    description: "For general questions, account help and platform feedback.",
  },
  {
    icon: MapPin,
    label: "Location",
    value: footerContact.location,
    description: "Khelo League serves local communities across India.",
  },
  {
    icon: Clock,
    label: "Support hours",
    value: footerContact.hours,
    description: "We aim to reply to emails within one business day.",
  },
];

const quickLinks = [
  {
    icon: CircleHelp,
    title: "Help and Support",
    description: "Answers to common questions about accounts, events and moderation.",
    href: "/help-support",
  },
  {
    icon: MessageSquare,
    title: "Report an event",
    description:
      "Signed-in users can report an event from its details page if it breaks our guidelines.",
    href: "/",
  },
];

export default function ContactPage() {
  return (
    <StaticPageShell
      eyebrow="Contact"
      title="We would love to hear from you"
      description="Questions about Khelo League, your account or an event listing? Reach out through any of the channels below and our team will get back to you."
      icon={Mail}
      wide
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {contactChannels.map((channel) => {
          const Icon = channel.icon;
          const content = (
            <>
              <span className="flex size-11 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
                {channel.label}
              </p>
              <p className="mt-1 break-words text-base font-semibold text-midnight">
                {channel.value}
              </p>
              <p className="mt-2 text-sm leading-6 text-muted">{channel.description}</p>
            </>
          );

          return channel.href ? (
            <a
              key={channel.label}
              href={channel.href}
              className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
            >
              <Card interactive padding="lg" className="h-full">
                {content}
              </Card>
            </a>
          ) : (
            <Card key={channel.label} padding="lg" className="h-full">
              {content}
            </Card>
          );
        })}
      </div>

      <div className="mt-12 grid gap-5 md:grid-cols-2">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} padding="lg" className="flex h-full flex-col">
              <span className="flex size-10 items-center justify-center rounded-xl bg-orange-tint text-midnight">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-midnight">{item.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">{item.description}</p>
              <Link
                href={item.href}
                className="mt-4 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
              >
                {item.title === "Report an event" ? "Browse events" : "Visit Help and Support"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Card>
          );
        })}
      </div>

      <Card variant="highlight" padding="lg" className="mt-12">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-midnight">Looking to post an event?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              Create an account or sign in to submit your event for review.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button href="/events/new">
              Post an Event
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/help-support" variant="outline">
              Help and Support
            </Button>
          </div>
        </div>
      </Card>
    </StaticPageShell>
  );
}
