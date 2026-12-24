import DashboardShell from "@/components/dashboard/DashboardShell";

export default function AdminLayout({ children }) {
  return <DashboardShell variant="admin">{children}</DashboardShell>;
}
