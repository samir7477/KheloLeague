import AdminEventsContent from "@/components/admin/AdminEventsContent";

export const metadata = {
  title: "All Submitted Events",
  description: "Review all events submitted to Khelo League.",
};

export default function AdminEventsPage() {
  return (
    <AdminEventsContent
      title="All Submitted Events"
      description="Review every event submitted by Khelo League users and moderate their approval status."
    />
  );
}
