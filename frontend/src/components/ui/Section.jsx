import Container from "./Container";
import { cn } from "@/utils/cn";

const toneStyles = {
  default: "bg-background text-foreground",
  surface: "bg-surface text-foreground",
  light: "bg-light text-foreground",
  midnight: "bg-midnight text-white",
  none: "",
};

const spacingStyles = {
  sm: "py-10 sm:py-12",
  md: "py-14 sm:py-20",
  lg: "py-20 sm:py-28",
};

/**
 * Page section with consistent vertical rhythm and background tones.
 * Wraps content in a Container by default; set `contained={false}` for
 * full-bleed layouts.
 */
export default function Section({
  as: Component = "section",
  tone = "default",
  spacing = "md",
  contained = true,
  containerSize = "lg",
  className,
  containerClassName,
  children,
  ...props
}) {
  return (
    <Component
      className={cn(toneStyles[tone], spacingStyles[spacing], className)}
      {...props}
    >
      {contained ? (
        <Container size={containerSize} className={containerClassName}>
          {children}
        </Container>
      ) : (
        children
      )}
    </Component>
  );
}
