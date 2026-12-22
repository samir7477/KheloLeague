import { cn } from "@/utils/cn";

const statusStyles = {
  Open: { badge: "bg-blue-tint text-blue-hover", dot: "bg-blue" },
  "Filling Fast": { badge: "bg-orange-tint text-midnight", dot: "bg-orange" },
  Closed: { badge: "border border-border bg-light text-muted", dot: "bg-muted" },
};

const fallbackStyles = statusStyles.Closed;

export default function StatusBadge({ status, onDark = false, className }) {
  const styles = statusStyles[status] ?? fallbackStyles;

  const dotClass = onDark
    ? status === "Closed"
      ? "bg-white/60"
      : styles.dot
    : styles.dot;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        onDark ? "border border-white/15 bg-white/10 text-white" : styles.badge,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dotClass)} aria-hidden="true" />
      {status}
    </span>
  );
}
