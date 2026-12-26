"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import Button from "@/components/ui/Button";
import Container from "@/components/ui/Container";
import { cn } from "@/utils/cn";
import BrandLogo from "./BrandLogo";
import MobileNav from "./MobileNav";
import { getNavLinks } from "./nav-links";
import ProfileMenu from "./ProfileMenu";

const navLinkStyles =
  "rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2";

export default function SiteHeader({
  user = null,
  isAuthenticated = false,
  isAuthLoading = false,
  isAdmin = false,
}) {
  const pathname = usePathname();
  const links = getNavLinks(isAuthenticated, isAdmin);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/85 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-4">
        <BrandLogo preload />

        <div className="hidden items-center gap-2 lg:flex">
          <nav aria-label="Primary" className="flex items-center gap-0.5">
            {links.map((item) => {
              const isActive = item.href === pathname;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    navLinkStyles,
                    isActive
                      ? "bg-light text-midnight"
                      : "text-muted hover:bg-light hover:text-midnight",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-2 flex items-center gap-2 border-l border-border pl-4">
            {isAuthLoading ? (
              <span
                className="h-9 w-24 animate-pulse rounded-xl bg-light"
                aria-hidden="true"
              />
            ) : isAuthenticated ? (
              <ProfileMenu user={user} />
            ) : (
              <>
                <Button href="/login" variant="ghost" size="sm">
                  <LogIn className="size-4" aria-hidden="true" />
                  Login
                </Button>
                <Button href="/signup" size="sm">
                  <UserPlus className="size-4" aria-hidden="true" />
                  Sign Up
                </Button>
              </>
            )}
          </div>
        </div>

        <MobileNav
          links={links}
          user={user}
          isAuthenticated={isAuthenticated}
          isAuthLoading={isAuthLoading}
        />
      </Container>
    </header>
  );
}
