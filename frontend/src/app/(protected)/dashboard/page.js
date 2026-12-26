import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardContent from "@/components/events/DashboardContent";

export const metadata = {
  title: "My Dashboard",
  description: "Manage your events and Khelo League account.",
};

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
