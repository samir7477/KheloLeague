import AdminRoute from "@/components/admin/AdminRoute";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default function AdminLayout({ children }) {
  return (
    <AdminRoute>
      <DashboardShell variant="admin">{children}</DashboardShell>
    </AdminRoute>
  );
}
