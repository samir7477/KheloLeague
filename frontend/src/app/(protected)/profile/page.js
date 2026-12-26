import ProtectedRoute from "@/components/auth/ProtectedRoute";
import ProfileContent from "@/components/profile/ProfileContent";

export const metadata = {
  title: "My Profile",
  description: "View and update your Khelo League profile.",
};

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  );
}
