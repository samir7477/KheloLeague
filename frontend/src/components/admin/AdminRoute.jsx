"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import Card from "@/components/ui/Card";
import { useAuth } from "@/hooks/useAuth";

/**
 * Client-side access gate for admin pages. Admin routes live outside the
 * (protected) route group so their layout remains renderable during instant
 * navigation validation; this guard handles both unauthenticated and
 * non-admin redirects. The backend admin APIs enforce the Admin role
 * independently.
 */
export default function AdminRoute({ children }) {
  const { user, isAuthLoading, isLoggingOut } = useAuth();
  const router = useRouter();
  const isAdmin = user?.role === "Admin";

  useEffect(() => {
    if (isAuthLoading || isLoggingOut) return;

    if (!user) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (!isAdmin) {
      router.replace("/dashboard");
    }
  }, [isAdmin, isAuthLoading, isLoggingOut, router, user]);

  if (isAuthLoading || isLoggingOut) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center"
      >
        <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
        <p className="text-sm font-medium text-muted">Checking admin access...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center"
      >
        <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
        <p className="text-sm font-medium text-muted">Redirecting to login...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-10">
        <Card padding="lg" className="w-full max-w-md text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-danger-tint text-danger">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-midnight">Admin access required</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            This area is only available to administrators. Redirecting you to your dashboard...
          </p>
        </Card>
      </div>
    );
  }

  return children;
}
