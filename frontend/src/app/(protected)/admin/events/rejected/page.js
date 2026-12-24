import AdminEventsContent from "@/components/admin/AdminEventsContent";

export const metadata = {
  title: "Rejected Events",
  description: "Review rejected events on Khelo League.",
};

export default function AdminRejectedEventsPage() {
  return (
    <AdminEventsContent
      status="rejected"
      title="Rejected Events"
      description="Rejected events are hidden from public listings. You can approve them later or delete them permanently."
    />
  );
}
