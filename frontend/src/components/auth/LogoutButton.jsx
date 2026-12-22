"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";

export default function LogoutButton({
  variant = "outline",
  size = "sm",
  className,
  onLoggedOut,
}) {
  const { logout } = useAuth();
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    if (isPending) return;

    setError("");
    setIsPending(true);

    try {
      await logout();
      onLoggedOut?.();
      router.replace("/");
      router.refresh();
    } catch (logoutError) {
      setError(logoutError?.message ?? "Unable to log out. Please try again.");
      setIsPending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={handleLogout}
        disabled={isPending}
        aria-busy={isPending}
      >
        {isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-4" aria-hidden="true" />
        )}
        {isPending ? "Logging out..." : "Logout"}
      </Button>

      {error ? (
        <p
          role="alert"
          className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl border border-danger/20 bg-danger-tint px-4 py-3 text-sm font-medium text-danger shadow-card"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
