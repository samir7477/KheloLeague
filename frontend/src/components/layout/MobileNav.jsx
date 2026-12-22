"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Menu, UserPlus, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Container from "@/components/ui/Container";
import { cn } from "@/utils/cn";
import LogoutButton from "@/components/auth/LogoutButton";

export default function MobileNav({ links, isAuthenticated, isAuthLoading }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const handleBreakpointChange = (event) => {
      if (event.matches) setOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", handleBreakpointChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", handleBreakpointChange);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-midnight transition-colors duration-200 hover:bg-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface py-4 shadow-card lg:hidden"
        >
          <Container className="flex flex-col gap-1">
            {links.map((item) => {
              const isActive = item.href === pathname;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={close}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue",
                    isActive
                      ? "bg-light text-midnight"
                      : "text-midnight hover:bg-light",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-4">
              {isAuthLoading ? (
                <span
                  className="h-11 w-full animate-pulse rounded-xl bg-light"
                  aria-hidden="true"
                />
              ) : isAuthenticated ? (
                <LogoutButton onLoggedOut={close} className="w-full" />
              ) : (
                <>
                  <Button
                    href="/login"
                    variant="outline"
                    onClick={close}
                    className="w-full"
                  >
                    <LogIn className="size-4" aria-hidden="true" />
                    Login
                  </Button>
                  <Button href="/signup" onClick={close} className="w-full">
                    <UserPlus className="size-4" aria-hidden="true" />
                    Sign Up
                  </Button>
                </>
              )}
            </div>
          </Container>
        </nav>
      )}
    </div>
  );
}
