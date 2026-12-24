import AdminEventsContent from "@/components/admin/AdminEventsContent";

export const metadata = {
  title: "Pending Approval Events",
  description: "Approve or reject events awaiting review on Khelo League.",
};

export default function AdminPendingEventsPage() {
  return (
    <AdminEventsContent
      status="pending"
      title="Pending Approval"
      description="These events are waiting for admin review and are not publicly visible until approved."
    />
  );
}
