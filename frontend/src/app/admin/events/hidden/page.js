import AdminEventsContent from "@/components/admin/AdminEventsContent";
import AdminRoute from "@/components/admin/AdminRoute";

export const metadata = {
  title: "Hidden Events",
  description: "Review events hidden from public listings on Khelo League.",
};

export default function AdminHiddenEventsPage() {
  return (
    <AdminRoute>
      <AdminEventsContent
        publishingStatus="hidden"
        title="Hidden Events"
        description="Hidden events do not appear in public listings. You can publish them again or delete them permanently."
      />
    </AdminRoute>
  );
}
