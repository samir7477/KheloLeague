import Link from "next/link";
import { Clock, Mail, MapPin } from "lucide-react";
import Container from "@/components/ui/Container";
import BrandLogo from "./BrandLogo";
import { footerContact, footerSections } from "./nav-links";

const linkStyles =
  "rounded text-sm font-medium text-midnight transition-colors duration-200 hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2";

const contactLinkStyles =
  "rounded text-sm text-midnight transition-colors duration-200 hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2";

function ContactRow({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-hover">
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <span className="min-w-0 text-sm leading-6 text-midnight">{children}</span>
    </li>
  );
}

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <Container className="py-12 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_0.85fr_0.85fr_1.15fr] lg:gap-12">
          <div className="max-w-md sm:col-span-2 lg:col-span-1">
            <BrandLogo />
            <p className="mt-4 text-base font-semibold text-midnight">
              Discover What&apos;s Happening Around You.
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Find upcoming events in your village, town and city — or share your own
              event with the community.
            </p>
            <Link
              href="/events/new"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-blue-hover hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
            >
              Post an Event
            </Link>
          </div>

          {footerSections.map((section) => {
            const headingId = `footer-${section.title.toLowerCase().replace(/\s+/g, "-")}`;
            return (
              <nav key={section.title} aria-labelledby={headingId}>
                <h2
                  id={headingId}
                  className="text-xs font-semibold uppercase tracking-[0.18em] text-muted"
                >
                  {section.title}
                </h2>
                <ul className="mt-4 grid gap-y-3">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={linkStyles}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}

          <div id="contact">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
              Contact
            </h2>
            <ul className="mt-4 grid gap-y-3">
              <ContactRow icon={Mail}>
                <a href={`mailto:${footerContact.email}`} className={contactLinkStyles}>
                  <span className="break-all">{footerContact.email}</span>
                </a>
              </ContactRow>
              <ContactRow icon={MapPin}>
                <span className="text-muted">{footerContact.location}</span>
              </ContactRow>
              <ContactRow icon={Clock}>
                <span className="text-muted">{footerContact.hours}</span>
              </ContactRow>
            </ul>
            <Link
              href="/contact"
              className="mt-4 inline-flex rounded text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
            >
              Visit the contact page
            </Link>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; Khelo League. All rights reserved.</p>
          <p>Made for local communities across India.</p>
        </div>
      </Container>
    </footer>
  );
}
