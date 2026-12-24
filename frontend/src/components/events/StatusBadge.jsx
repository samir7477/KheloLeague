import { cn } from "@/utils/cn";

const statusStyles = {
  pending: {
    label: "Pending approval",
    badge: "bg-orange-tint text-midnight",
    dot: "bg-orange",
  },
  approved: {
    label: "Approved",
    badge: "bg-success-tint text-success",
    dot: "bg-success",
  },
  rejected: {
    label: "Rejected",
    badge: "bg-danger-tint text-danger",
    dot: "bg-danger",
  },
  upcoming: {
    label: "Upcoming",
    badge: "bg-blue-tint text-blue-hover",
    dot: "bg-blue",
  },
  event_day: {
    label: "Event Day",
    badge: "bg-orange-tint text-midnight",
    dot: "bg-orange",
  },
  ended: {
    label: "Ended",
    badge: "bg-light text-muted",
    dot: "bg-muted",
  },
};

const fallbackStyles = statusStyles.pending;

export default function StatusBadge({ status, onDark = false, className }) {
  const normalized = String(status ?? "").toLowerCase();
  const styles = statusStyles[normalized] ?? fallbackStyles;
  const label = statusStyles[normalized] ? styles.label : String(status ?? styles.label);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        onDark ? "border border-white/15 bg-white/10 text-white" : styles.badge,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", styles.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}
