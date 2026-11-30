"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type PasswordFieldProps = {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  /** Sign-in error to show under the field and read out with it. */
  error?: string | undefined;
  /** Whether the error is about the typed password. */
  invalid?: boolean;
};

export function PasswordField({
  name,
  label,
  placeholder,
  required = false,
  autoComplete,
  error,
  invalid = false,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const { pending } = useFormStatus();

  // Focusing the field reads the error, including after a repeated failed attempt.
  useEffect(() => {
    if (error && !pending) inputRef.current?.focus();
  }, [error, pending]);

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-bold text-text">
        {label}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          aria-invalid={invalid}
          aria-describedby={error ? errorId : undefined}
          type={isVisible ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          className="w-full flex-1 border-2 border-text bg-bg px-4 py-3 text-sm text-text placeholder:text-text-dim"
          placeholder={placeholder}
        />
        <button
          type="button"
          aria-controls={inputId}
          aria-label={isVisible ? "Hide password" : "Show password"}
          onClick={() => setIsVisible((current) => !current)}
          className="min-h-11 w-full border-2 border-text bg-bg px-4 text-sm font-bold text-text transition-colors hover:bg-text hover:text-bg sm:min-w-[5.5rem] sm:w-auto"
        >
          {isVisible ? "Hide" : "Show"}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="mt-3 text-sm font-semibold text-highlight">
          {error}
        </p>
      ) : null}
    </div>
  );
}
