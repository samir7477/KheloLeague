import { ArrowRight, LayoutDashboard, UserRound } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";

export const metadata = {
  title: "My Dashboard",
  description: "Your Khelo League dashboard.",
};

export default function DashboardPage() {
  return (
    <Section spacing="lg" aria-labelledby="dashboard-heading">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
          <LayoutDashboard className="size-4" aria-hidden="true" />
          My Dashboard
        </span>
        <h1
          id="dashboard-heading"
          className="mt-5 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl"
        >
          Welcome to your dashboard
        </h1>
        <p className="mt-3 text-base leading-7 text-muted">
          Your Khelo League account is active. Event posting and management tools will
          appear here in the next phases.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Card padding="lg" className="flex flex-col">
          <span className="flex size-10 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
            <UserRound className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-midnight">Account profile</h2>
          <p className="mt-2 flex-1 text-sm leading-6 text-muted">
            View your profile details and keep your contact information up to date.
          </p>
          <Button href="/profile" variant="outline" size="sm" className="mt-5 w-full sm:w-fit">
            View Profile
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </Card>

        <Card padding="lg" className="flex flex-col">
          <span className="flex size-10 items-center justify-center rounded-xl bg-orange-tint text-midnight">
            <LayoutDashboard className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-midnight">Events</h2>
          <p className="mt-2 flex-1 text-sm leading-6 text-muted">
            Browse upcoming events around you while posting and event tools are being built.
          </p>
          <Button href="/#explore-events" variant="outline" size="sm" className="mt-5 w-full sm:w-fit">
            Explore Events
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </Card>
      </div>
    </Section>
  );
}
