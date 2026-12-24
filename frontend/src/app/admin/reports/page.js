import AdminReportsContent from "@/components/admin/AdminReportsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Reported Events",
  description: "Review reported events submitted by Khelo League users.",
};

export default function AdminReportsPage() {
  return (
    <AdminRoute>
      <AdminReportsContent />
    </AdminRoute>
  );
}
