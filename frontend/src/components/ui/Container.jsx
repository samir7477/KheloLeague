import { cn } from "@/utils/cn";

const sizeStyles = {
  sm: "max-w-3xl",
  md: "max-w-5xl",
  lg: "max-w-7xl",
  full: "max-w-none",
};

/**
 * Consistent horizontal padding and max-width for page content.
 */
export default function Container({
  as: Component = "div",
  size = "lg",
  className,
  children,
  ...props
}) {
  return (
    <Component
      className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", sizeStyles[size], className)}
      {...props}
    >
      {children}
    </Component>
  );
}
