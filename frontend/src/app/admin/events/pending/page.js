import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Pending Approval Events",
  description: "Approve or reject events awaiting review on Khelo League.",
};

export default function AdminPendingEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        status="pending"
        title="Pending Approval"
        description="These events are waiting for admin review and are not publicly visible until approved."
      />
    </AdminRoute>
  );
}
