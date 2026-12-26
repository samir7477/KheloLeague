/**
 * Keep this layout renderable so Next.js can validate every protected page.
 * Each page applies ProtectedRoute inside its own segment.
 */
export default function ProtectedLayout({ children }) {
  return children;
}
