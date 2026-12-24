import AdminDashboardContent from "@/components/admin/AdminDashboardContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Admin Dashboard",
  description: "Monitor and moderate Khelo League events, users, and reports.",
};

export default function AdminDashboardPage() {
  return (
    <AdminRoute>
      <AdminDashboardContent />
    </AdminRoute>
  );
}
