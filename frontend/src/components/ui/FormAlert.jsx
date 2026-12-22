import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/utils/cn";

const tones = {
  error: {
    className: "border-danger/20 bg-danger-tint text-danger",
    Icon: CircleAlert,
    role: "alert",
  },
  success: {
    className: "border-success/20 bg-success-tint text-success",
    Icon: CircleCheck,
    role: "status",
  },
  info: {
    className: "border-blue/15 bg-blue-tint text-blue-hover",
    Icon: Info,
    role: "status",
  },
};

export default function FormAlert({ type = "error", children, className }) {
  const tone = tones[type] ?? tones.error;
  const Icon = tone.Icon;

  return (
    <div
      role={tone.role}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium",
        tone.className,
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
