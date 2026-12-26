const primaryLinks = [
  { label: "Home", href: "/" },
  { label: "Explore Events", href: "/#explore-events" },
  { label: "Upcoming", href: "/#upcoming-events" },
];

export const guestNavLinks = primaryLinks;

export const authenticatedNavLinks = [...primaryLinks];

export const adminNavLinks = [
  ...primaryLinks,
  { label: "Admin", href: "/admin" },
];

export const profileMenuLinks = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard" },
  { key: "post-event", label: "Post Event", href: "/events/new" },
  { key: "profile-settings", label: "Profile Settings", href: "/profile" },
];

export function getNavLinks(isAuthenticated, isAdmin = false) {
  if (!isAuthenticated) return guestNavLinks;
  return isAdmin ? adminNavLinks : authenticatedNavLinks;
}

export function getProfileMenuLinks(isAuthenticated) {
  return isAuthenticated ? profileMenuLinks : [];
}

export const footerContact = {
  email: "kheloleague07@gmail.com",
  location: "India",
  hours: "Monday – Saturday, 9:00 AM – 6:00 PM IST",
};

export const footerSections = [
  {
    title: "Explore",
    links: [
      { label: "Home", href: "/" },
      { label: "Explore Events", href: "/#explore-events" },
      { label: "Upcoming Events", href: "/#upcoming-events" },
      { label: "Post an Event", href: "/events/new" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "Help and Support", href: "/help-support" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms and Conditions", href: "/terms-and-conditions" },
    ],
  },
];

export const footerLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms and Conditions", href: "/terms-and-conditions" },
  { label: "Help and Support", href: "/help-support" },
];
