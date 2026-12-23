import { cn } from "@/utils/cn";

const textareaStyles =
  "min-h-28 w-full resize-y rounded-xl border border-border bg-surface px-3.5 py-3 text-sm leading-6 text-midnight placeholder:text-muted/70 transition-all duration-200 hover:border-border-strong focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/20 disabled:cursor-not-allowed disabled:bg-light disabled:text-muted";

/**
 * Accessible labelled textarea with hint and error support.
 */
export default function TextAreaField({
  id,
  label,
  error,
  hint,
  className,
  rows = 5,
  ...props
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-midnight">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={cn(
          textareaStyles,
          error && "border-danger hover:border-danger focus:border-danger focus:ring-danger/20",
        )}
        {...props}
      />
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
