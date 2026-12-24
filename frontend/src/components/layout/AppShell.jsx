"use client";

import { useAuth } from "@/hooks/useAuth";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/**
 * Global application shell: skip link, sticky header, main landmark,
 * and footer wrapped around every page. Navigation follows the
 * authenticated session from AuthProvider.
 */
export default function AppShell({ children }) {
  const { user, isAuthLoading } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-midnight focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <SiteHeader
        user={user}
        isAuthenticated={Boolean(user)}
        isAuthLoading={isAuthLoading}
        isAdmin={user?.role === "Admin"}
      />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
