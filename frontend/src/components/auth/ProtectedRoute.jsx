"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

function SessionLoading({ message }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
      <p className="text-sm font-medium text-muted">{message}</p>
    </div>
  );
}

/**
 * Client-side guard for protected pages. The proxy already redirects
 * requests without an auth cookie; this verifies the session with the
 * backend and handles expired or invalid tokens.
 */
export default function ProtectedRoute({ children }) {
  const { user, isAuthLoading, isLoggingOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Logout navigates to the home page itself; don't race it with a
    // redirect to the login page while the protected layout is unmounting.
    if (!isAuthLoading && !isLoggingOut && !user) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(currentPath)}`);
    }
  }, [isAuthLoading, isLoggingOut, user, router]);

  if (isAuthLoading) {
    return <SessionLoading message="Checking your session..." />;
  }

  if (isLoggingOut) {
    return <SessionLoading message="Logging out..." />;
  }

  if (!user) {
    return <SessionLoading message="Redirecting to login..." />;
  }

  return children;
}
