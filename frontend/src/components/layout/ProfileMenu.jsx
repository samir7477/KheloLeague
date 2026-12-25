"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarPlus,
  ChevronDown,
  LayoutDashboard,
  Settings,
  UserRound,
} from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";
import { cn } from "@/utils/cn";
import { resolveMediaUrl } from "@/utils/event-display";
import { getProfileMenuLinks } from "./nav-links";

const menuIcons = {
  dashboard: LayoutDashboard,
  "post-event": CalendarPlus,
  "profile-settings": Settings,
};

function getInitials(fullName = "") {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return initials || "KL";
}

function isLinkActive(href, pathname) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function ProfileMenu({ user = null }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const pathname = usePathname();
  const links = getProfileMenuLinks(Boolean(user));

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const roleLabel = user.role === "Admin" ? "Admin" : "User";

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="profile-menu"
        className={cn(
          "inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-semibold text-midnight transition-colors duration-200 hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
          open && "border-blue text-blue",
        )}
      >
        <UserRound className="size-4" aria-hidden="true" />
        Profile
        <ChevronDown
          className={cn(
            "size-4 transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          id="profile-menu"
          role="menu"
          aria-label="Profile menu"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 rounded-2xl border border-border bg-surface p-2 shadow-card"
        >
          <div className="flex items-center gap-3 border-b border-border px-2.5 pb-3 pt-2">
            {user.profileImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolveMediaUrl(user.profileImageUrl)}
                alt={`${user.fullName || "User"} profile picture`}
                className="size-9 shrink-0 rounded-xl object-cover"
              />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-xs font-bold text-blue-hover">
                {getInitials(user.fullName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-midnight">
                {user.fullName || "Khelo League user"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-muted">{roleLabel}</p>
            </div>
          </div>

          <div className="space-y-0.5 py-2">
            {links.map((item) => {
              const Icon = menuIcons[item.key] ?? UserRound;
              const isActive = isLinkActive(item.href, pathname);

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue",
                    isActive
                      ? "bg-light text-midnight"
                      : "text-midnight hover:bg-light",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-blue" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="border-t border-border px-1 pb-1 pt-2">
            <LogoutButton
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onLoggedOut={() => setOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
