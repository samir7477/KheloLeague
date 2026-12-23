import EventDetailsContent from "@/components/events/EventDetailsContent";

export const metadata = {
  title: "Event Details",
  description: "View complete event information on Khelo League.",
};

export const instant = false;

export default async function EventDetailsPage({ params }) {
  const { id } = await params;
  return <EventDetailsContent eventId={id} />;
}
