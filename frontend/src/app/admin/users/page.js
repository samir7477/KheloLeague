import AdminRoute from "@/components/admin/AdminRoute";
import AdminUsersContent from "@/components/admin/AdminUsersContent";

export const metadata = {
  title: "Manage Users",
  description: "Manage Khelo League user roles and account statuses.",
};

export default function AdminUsersPage() {
  return (
    <AdminRoute>
      <AdminUsersContent />
    </AdminRoute>
  );
}
