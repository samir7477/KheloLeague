import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Approved Events",
  description: "Review approved events on Khelo League.",
};

export default function AdminApprovedEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        status="approved"
        title="Approved Events"
        description="Approved events are publicly listed on Khelo League. You can still reject or delete them if needed."
      />
    </AdminRoute>
  );
}
