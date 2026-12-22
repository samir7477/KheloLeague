import Link from "next/link";
import Container from "@/components/ui/Container";
import BrandLogo from "./BrandLogo";
import { footerLinks } from "./nav-links";

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <Container className="py-12 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <div className="max-w-md">
            <BrandLogo />
            <p className="mt-4 text-base font-semibold text-midnight">
              Discover What&apos;s Happening Around You.
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Find upcoming events in your village, town and city.
            </p>
          </div>

          <nav aria-label="Footer">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
              Quick Links
            </h2>
            <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded text-sm font-medium text-midnight transition-colors duration-200 hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <p className="text-sm text-muted">&copy; Khelo League. All rights reserved.</p>
        </div>
      </Container>
    </footer>
  );
}
