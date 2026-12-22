"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import FormField from "./FormField";

/**
 * Password input with an accessible show/hide toggle.
 */
export default function PasswordField({ id, label, ...props }) {
  const [isVisible, setIsVisible] = useState(false);
  const action = isVisible ? "Hide" : "Show";

  return (
    <FormField
      {...props}
      id={id}
      label={label}
      icon={LockKeyhole}
      type={isVisible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          onClick={() => setIsVisible((current) => !current)}
          aria-label={`${action} ${label.toLowerCase()}`}
          aria-pressed={isVisible}
          aria-controls={id}
          title={`${action} ${label.toLowerCase()}`}
          disabled={props.disabled}
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors duration-200 hover:bg-light hover:text-midnight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:pointer-events-none disabled:opacity-50"
        >
          {isVisible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}
