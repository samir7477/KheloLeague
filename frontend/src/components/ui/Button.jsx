import Link from "next/link";
import { cn } from "@/utils/cn";

const baseStyles =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60";

const variantStyles = {
  primary:
    "bg-blue text-white shadow-sm hover:bg-blue-hover hover:shadow-md active:bg-blue-hover",
  secondary:
    "bg-midnight text-white shadow-sm hover:bg-midnight/90 hover:shadow-md active:bg-midnight",
  accent:
    "bg-orange text-midnight shadow-sm hover:bg-orange/90 hover:shadow-md active:bg-orange",
  outline:
    "border border-border-strong bg-surface text-midnight hover:border-blue hover:text-blue active:bg-light",
  ghost: "text-midnight hover:bg-midnight/5 active:bg-midnight/10",
};

const sizeStyles = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

function isExternalHref(href) {
  return /^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:");
}

/**
 * Button that renders a Next.js <Link>, a plain <a>, or a <button>
 * depending on the props provided.
 */
export default function Button({
  href,
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}) {
  const classes = cn(baseStyles, variantStyles[variant], sizeStyles[size], className);

  if (href) {
    if (isExternalHref(href)) {
      return (
        <a href={href} className={classes} {...props}>
          {children}
        </a>
      );
    }

    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
