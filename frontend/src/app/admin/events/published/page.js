import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Published Events",
  description: "Review events currently published on Khelo League.",
};

export default function AdminPublishedEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        publishingStatus="published"
        title="Published Events"
        description="Published events are visible on Khelo League. You can hide or delete any event that breaks the rules."
      />
    </AdminRoute>
  );
}
