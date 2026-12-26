import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Mail,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import StaticPageShell from "@/components/content/StaticPageShell";
import { footerContact } from "@/components/layout/nav-links";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Help and Support",
  description: "Find answers to common questions about using Khelo League.",
};

const faqs = [
  {
    question: "How do I create an account?",
    answer:
      "Open the Sign Up page and enter your full name, email address and password. We send a six-digit verification code to your email; enter it on the Verify page to activate your account. You can then log in normally.",
  },
  {
    question: "How do I post an event?",
    answer:
      "Sign in and open Dashboard, then choose Post Event. Provide the event title, description, date, venue, location, organiser name and contact number. You can also upload an optional poster and add a start time, entry fee or map location.",
  },
  {
    question: "Why is my event waiting for approval?",
    answer:
      "Every new event is reviewed by an admin before it appears publicly. You can track its status from your dashboard. Once approved, it becomes visible on the home page and can be discovered by visitors.",
  },
  {
    question: "How do I edit or delete my event?",
    answer:
      "Open Dashboard to find your posted events. You can edit or delete any event you own, and the same actions are available on the event details page while you are signed in.",
  },
  {
    question: "How long does an event stay listed?",
    answer:
      "Events are shown while they are upcoming, on the event day, and for up to 15 calendar days afterwards. After that period they are automatically removed from the platform along with unreferenced poster images.",
  },
  {
    question: "What poster file types are supported?",
    answer:
      "Event posters must be JPG, JPEG or PNG images no larger than 2 MB. Other formats such as WebP, GIF, SVG or PDF are not accepted.",
  },
  {
    question: "How do I report an event?",
    answer:
      "Open the event details page while signed in and use the Report Event option. Describe the issue, and our moderation team will review your report.",
  },
  {
    question: "How do I reset my password or update my profile?",
    answer:
      "Sign in and open Profile Settings from your account menu to update your name, optional phone number or profile picture. For password or account access issues, contact our support team.",
  },
];

export default function HelpSupportPage() {
  return (
    <StaticPageShell
      eyebrow="Support"
      title="Help and Support"
      description="Find quick answers about accounts, posting events, approvals and moderation. If you still need help, our team is only a message away."
      icon={CircleHelp}
    >
      <div className="grid gap-5 sm:grid-cols-3">
        <Card padding="md" className="h-full">
          <ShieldCheck className="size-5 text-blue" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-midnight">Safe listings</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Events are reviewed before going live and can be reported by the community.
          </p>
        </Card>
        <Card padding="md" className="h-full">
          <MessageSquare className="size-5 text-blue" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-midnight">Quick answers</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Browse the frequently asked questions below for the most common topics.
          </p>
        </Card>
        <Card padding="md" className="h-full">
          <Mail className="size-5 text-blue" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-midnight">Direct support</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Email us at{" "}
            <a
              href={`mailto:${footerContact.email}`}
              className="break-all font-medium text-blue hover:text-blue-hover"
            >
              {footerContact.email}
            </a>
            .
          </p>
        </Card>
      </div>

      <div className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight text-midnight">
          Frequently asked questions
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          Select a question to read the answer.
        </p>

        <div className="mt-6 space-y-3">
          {faqs.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-2xl border border-border bg-surface shadow-soft open:border-blue/30"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-sm font-semibold text-midnight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 sm:px-6">
                {faq.question}
                <ChevronDown
                  className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="px-5 pb-5 text-sm leading-6 text-muted sm:px-6">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>

      <Card variant="highlight" padding="lg" className="mt-12">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-midnight">Still need help?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              Send us a message and we will get back to you within one business day.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button href="/contact">
              Contact Support
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/" variant="outline">
              Browse Events
            </Button>
          </div>
        </div>
      </Card>
    </StaticPageShell>
  );
}
