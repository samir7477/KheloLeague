"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarPlus,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  Menu,
  Settings,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Container from "@/components/ui/Container";
import { cn } from "@/utils/cn";
import LogoutButton from "@/components/auth/LogoutButton";
import { getProfileMenuLinks } from "./nav-links";

const menuIcons = {
  dashboard: LayoutDashboard,
  "post-event": CalendarPlus,
  "profile-settings": Settings,
};

function isLinkActive(href, pathname) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function MobileNav({
  links,
  user = null,
  isAuthenticated,
  isAuthLoading,
}) {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const pathname = usePathname();
  const profileLinks = getProfileMenuLinks(isAuthenticated);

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

  useEffect(() => {
    setProfileOpen(false);
  }, [pathname]);

  const close = () => {
    setOpen(false);
    setProfileOpen(false);
  };

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => {
          setOpen((isOpen) => !isOpen);
          setProfileOpen(false);
        }}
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

            <div className="mt-3 border-t border-border pt-4">
              {isAuthLoading ? (
                <span
                  className="block h-11 w-full animate-pulse rounded-xl bg-light"
                  aria-hidden="true"
                />
              ) : isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={() => setProfileOpen((isOpen) => !isOpen)}
                    aria-expanded={profileOpen}
                    aria-controls="mobile-profile-navigation"
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue",
                      profileOpen
                        ? "bg-light text-midnight"
                        : "text-midnight hover:bg-light",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <UserRound className="size-4" aria-hidden="true" />
                      Profile
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-4 transition-transform duration-200",
                        profileOpen && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {profileOpen ? (
                    <div
                      id="mobile-profile-navigation"
                      className="mt-1 space-y-0.5 pl-2"
                    >
                      {profileLinks.map((item) => {
                        const Icon = menuIcons[item.key] ?? UserRound;
                        const isActive = isLinkActive(item.href, pathname);

                        return (
                          <Link
                            key={item.key}
                            href={item.href}
                            onClick={close}
                            aria-current={isActive ? "page" : undefined}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue",
                              isActive
                                ? "bg-light text-midnight"
                                : "text-midnight hover:bg-light",
                            )}
                          >
                            <Icon
                              className="size-4 shrink-0 text-blue"
                              aria-hidden="true"
                            />
                            {item.label}
                          </Link>
                        );
                      })}

                      {user?.fullName ? (
                        <p className="px-4 pb-1 pt-2 text-xs font-medium text-muted">
                          Signed in as {user.fullName}
                        </p>
                      ) : null}

                      <div className="px-2 pt-2">
                        <LogoutButton
                          variant="outline"
                          onLoggedOut={close}
                          className="w-full"
                        />
                      </div>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="flex flex-col gap-2">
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
                </div>
              )}
            </div>
          </Container>
        </nav>
      )}
    </div>
  );
}
