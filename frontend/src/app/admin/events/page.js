import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "All Events",
  description: "Review all events posted to Khelo League.",
};

export default function AdminEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        title="All Events"
        description="Review every event posted to Khelo League, hide inappropriate listings, or delete them permanently."
      />
    </AdminRoute>
  );
}
