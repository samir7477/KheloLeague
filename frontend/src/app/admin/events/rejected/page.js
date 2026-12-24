import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Rejected Events",
  description: "Review rejected events on Khelo League.",
};

export default function AdminRejectedEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        status="rejected"
        title="Rejected Events"
        description="Rejected events are hidden from public listings. You can approve them later or delete them permanently."
      />
    </AdminRoute>
  );
}
