"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Flag,
  LayoutDashboard,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";
import Card from "@/components/ui/Card";
import Container from "@/components/ui/Container";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/utils/cn";

const USER_NAV = [
  {
    key: "overview",
    href: "/dashboard#overview",
    label: "Dashboard Overview",
    icon: LayoutDashboard,
  },
  {
    key: "post",
    href: "/events/new",
    label: "Post New Event",
    icon: CalendarPlus,
  },
  {
    key: "events",
    href: "/dashboard#my-events",
    label: "My Posted Events",
    icon: CalendarDays,
  },
  {
    key: "profile",
    href: "/profile",
    label: "Profile Settings",
    icon: UserRound,
  },
];

const ADMIN_NAV = [
  {
    key: "admin-overview",
    href: "/admin",
    label: "Dashboard Overview",
    icon: LayoutDashboard,
  },
  {
    key: "all-events",
    href: "/admin/events",
    label: "All Submitted Events",
    icon: CalendarDays,
  },
  {
    key: "pending",
    href: "/admin/events/pending",
    label: "Pending Approval",
    icon: Clock,
  },
  {
    key: "approved",
    href: "/admin/events/approved",
    label: "Approved Events",
    icon: CheckCircle2,
  },
  {
    key: "rejected",
    href: "/admin/events/rejected",
    label: "Rejected Events",
    icon: XCircle,
  },
  {
    key: "users",
    href: "/admin/users",
    label: "Manage Users",
    icon: Users,
  },
  {
    key: "reports",
    href: "/admin/reports",
    label: "Reported Events",
    icon: Flag,
  },
];

function getAutoKey(variant, pathname) {
  if (variant === "admin") {
    if (pathname === "/admin") return "admin-overview";
    if (pathname === "/admin/events") return "all-events";
    if (pathname === "/admin/events/pending") return "pending";
    if (pathname === "/admin/events/approved") return "approved";
    if (pathname === "/admin/events/rejected") return "rejected";
    if (pathname === "/admin/users") return "users";
    if (pathname === "/admin/reports") return "reports";
    return "admin-overview";
  }

  if (pathname === "/profile") return "profile";
  if (pathname === "/events/new") return "post";
  if (pathname?.startsWith("/events/")) return "events";
  return "overview";
}

export default function DashboardShell({
  variant = "user",
  activeKey,
  children,
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [clickedKey, setClickedKey] = useState(null);
  const isAdminShell = variant === "admin";

  useEffect(() => {
    setClickedKey(null);
  }, [pathname, activeKey]);

  const autoKey = getAutoKey(variant, pathname);
  const currentKey = clickedKey ?? activeKey ?? autoKey;
  const links = isAdminShell ? ADMIN_NAV : USER_NAV;
  const isAdminUser = user?.role === "Admin";
  const showSidebar = !isAdminShell || isAdminUser;

  return (
    <div className="min-h-[60vh]">
      <Container className="py-8 sm:py-10">
        <div
          className={cn(
            "grid gap-6",
            showSidebar && "lg:grid-cols-[260px_minmax(0,1fr)]",
          )}
        >
          {showSidebar ? (
            <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card padding="sm" className="overflow-hidden">
              <div className="flex items-center gap-3 px-1 pb-4 pt-1">
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    isAdminShell
                      ? "bg-midnight text-white"
                      : "bg-blue-tint text-blue-hover",
                  )}
                >
                  {isAdminShell ? (
                    <ShieldCheck className="size-5" aria-hidden="true" />
                  ) : (
                    <LayoutDashboard className="size-5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {isAdminShell ? "Admin Panel" : "Account"}
                  </p>
                  <p className="truncate text-sm font-semibold text-midnight">
                    {user?.fullName || (isAdminShell ? "Administrator" : "Khelo League user")}
                  </p>
                </div>
              </div>

              <nav
                aria-label={isAdminShell ? "Admin dashboard" : "User dashboard"}
                className="flex gap-1.5 overflow-x-auto border-t border-border pt-4 lg:flex-col lg:overflow-visible"
              >
                {links.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentKey === item.key;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setClickedKey(item.key)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 lg:w-full",
                        isActive
                          ? "bg-blue text-white shadow-sm"
                          : "text-midnight hover:bg-light",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-4 space-y-1.5 border-t border-border pt-4">
                {isAdminShell ? (
                  <Link
                    href="/dashboard"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-midnight transition-colors duration-200 hover:bg-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
                  >
                    <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                    Back to User Dashboard
                  </Link>
                ) : isAdminUser ? (
                  <Link
                    href="/admin"
                    className="flex w-full items-center gap-2.5 rounded-xl bg-midnight px-3.5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-midnight/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
                  >
                    <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                    Open Admin Dashboard
                  </Link>
                ) : null}
                <LogoutButton variant="outline" size="sm" className="w-full" />
              </div>
              </Card>
            </aside>
          ) : null}

          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </div>
  );
}
