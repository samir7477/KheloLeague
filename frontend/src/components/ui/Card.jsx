import { cn } from "@/utils/cn";

const variantStyles = {
  default: "border border-border bg-surface shadow-soft",
  muted: "border border-border bg-light",
  highlight: "border border-blue/15 bg-blue-tint",
  dark: "border border-white/10 bg-midnight text-white shadow-card",
};

const paddingStyles = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

/**
 * Surface container for grouped content. Set `interactive` for clickable
 * cards to get a subtle lift and stronger shadow on hover.
 */
export default function Card({
  as: Component = "div",
  variant = "default",
  padding = "md",
  interactive = false,
  className,
  children,
  ...props
}) {
  return (
    <Component
      className={cn(
        "rounded-2xl transition-all duration-200 ease-out",
        variantStyles[variant],
        paddingStyles[padding],
        interactive && "hover:-translate-y-0.5 hover:shadow-card",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
