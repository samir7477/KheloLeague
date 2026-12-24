const primaryLinks = [
  { label: "Home", href: "/" },
  { label: "Explore Events", href: "/#explore-events" },
  { label: "Upcoming", href: "/#upcoming-events" },
];

export const guestNavLinks = primaryLinks;

export const authenticatedNavLinks = [
  ...primaryLinks,
  { label: "Post Event", href: "/events/new" },
  { label: "My Dashboard", href: "/dashboard" },
  { label: "Profile", href: "/profile" },
];

export const adminNavLinks = [
  ...authenticatedNavLinks,
  { label: "Admin", href: "/admin" },
];

export function getNavLinks(isAuthenticated, isAdmin = false) {
  if (!isAuthenticated) return guestNavLinks;
  return isAdmin ? adminNavLinks : authenticatedNavLinks;
}

export const footerLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms and Conditions", href: "/terms-and-conditions" },
  { label: "Help and Support", href: "/help-support" },
];
