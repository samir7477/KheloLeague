import { cn } from "@/utils/cn";

const baseInputStyles =
  "h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-midnight placeholder:text-muted/70 transition-all duration-200 hover:border-border-strong focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/20 disabled:cursor-not-allowed disabled:bg-light disabled:text-muted";

/**
 * Accessible labelled input with optional leading icon, trailing control,
 * hint, and error.
 */
export default function FormField({
  id,
  label,
  error,
  hint,
  icon: Icon,
  trailing,
  className,
  inputClassName,
  ...props
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-midnight">
        {label}
      </label>

      <div className="relative">
        {Icon ? (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
        ) : null}
        <input
          id={id}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(
            baseInputStyles,
            Icon && "pl-10",
            trailing && "pr-11",
            error &&
              "border-danger hover:border-danger focus:border-danger focus:ring-danger/20",
            inputClassName,
          )}
          {...props}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        ) : null}
      </div>

      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
