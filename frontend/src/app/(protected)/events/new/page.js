import { CalendarPlus } from "lucide-react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardShell from "@/components/dashboard/DashboardShell";
import EventForm from "@/components/events/EventForm";

export const metadata = {
  title: "Post Event",
  description: "Post a new event on Khelo League.",
};

export default function NewEventPage() {
  return (
    <ProtectedRoute>
      <DashboardShell variant="user" activeKey="post">
        <div id="post-event-heading" className="mx-auto max-w-4xl scroll-mt-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
              <CalendarPlus className="size-4" aria-hidden="true" />
              Post Event
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-balance text-midnight sm:text-4xl">
              Share your event with Khelo League
            </h1>
            <p className="mt-3 text-base leading-7 text-muted">
              Fill in the details below to post your event. New events are published
              immediately and become publicly visible right away.
            </p>
          </div>

          <div className="mt-8">
            <EventForm mode="create" />
          </div>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
