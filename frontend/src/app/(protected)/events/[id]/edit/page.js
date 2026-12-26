import ProtectedRoute from "@/components/auth/ProtectedRoute";
import EditEventContent from "@/components/events/EditEventContent";

export const metadata = {
  title: "Edit Event",
  description: "Update your Khelo League event.",
};

export const instant = false;

export default async function EditEventPage({ params }) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <EditEventContent eventId={id} />
    </ProtectedRoute>
  );
}
