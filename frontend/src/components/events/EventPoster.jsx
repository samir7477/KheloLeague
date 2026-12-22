import { Trophy } from "lucide-react";
import { cn } from "@/utils/cn";
import { getPosterDateParts } from "@/utils/format-date";

const toneStyles = {
  blue: {
    surface: "bg-gradient-to-br from-blue via-blue to-midnight",
    text: "text-white",
    muted: "text-white/80",
    badge: "bg-white/15 text-white",
    glowPrimary: "bg-white/20",
    glowSecondary: "bg-orange/40",
  },
  orange: {
    surface: "bg-gradient-to-br from-orange via-orange to-[#ff9a4d]",
    text: "text-midnight",
    muted: "text-midnight/75",
    badge: "bg-midnight/10 text-midnight",
    glowPrimary: "bg-white/30",
    glowSecondary: "bg-blue/20",
  },
  midnight: {
    surface: "bg-gradient-to-br from-midnight via-midnight to-blue",
    text: "text-white",
    muted: "text-white/75",
    badge: "bg-white/10 text-white",
    glowPrimary: "bg-blue/30",
    glowSecondary: "bg-orange/30",
  },
};

const dotPatternStyle = {
  backgroundImage: "radial-gradient(circle, rgba(255, 255, 255, 0.4) 1px, transparent 1px)",
  backgroundSize: "18px 18px",
};

/**
 * Styled poster placeholder for sample events. Uses CSS artwork so no
 * external image hosting is required during visual development.
 */
export default function EventPoster({ date, tone = "blue", className }) {
  const styles = toneStyles[tone] ?? toneStyles.blue;
  const { day, monthYear } = getPosterDateParts(date);

  return (
    <div className={cn("relative isolate overflow-hidden", styles.surface, className)}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className={cn(
            "absolute -right-10 -top-12 size-40 rounded-full blur-2xl",
            styles.glowPrimary,
          )}
        />
        <div
          className={cn(
            "absolute -bottom-16 -left-10 size-44 rounded-full blur-2xl",
            styles.glowSecondary,
          )}
        />
        <div className="absolute inset-0 opacity-25" style={dotPatternStyle} />
        <Trophy
          className={cn(
            "absolute right-4 top-1/2 size-28 -translate-y-1/2 rotate-12 opacity-15 sm:size-32",
            styles.text,
          )}
        />
      </div>

      <div className="relative flex h-full flex-col justify-between p-5">
        <span
          className={cn(
            "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-sm",
            styles.badge,
          )}
        >
          <Trophy className="size-3.5" aria-hidden="true" />
          Khelo League
        </span>

        <div>
          <p className={cn("text-4xl font-bold leading-none tracking-tight", styles.text)}>
            {day}
          </p>
          <p
            className={cn(
              "mt-1.5 text-xs font-semibold uppercase tracking-[0.2em]",
              styles.muted,
            )}
          >
            {monthYear}
          </p>
        </div>
      </div>
    </div>
  );
}
