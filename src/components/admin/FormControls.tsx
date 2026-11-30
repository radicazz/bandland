"use client";

import { useEffect, useId, type ReactNode, type RefObject } from "react";

import type { AdminFormState } from "@/lib/admin-form-state";

export const adminInputClassName =
  "mt-2 min-h-11 w-full border-2 bg-bg px-4 py-3 text-base text-text placeholder:text-text-dim";

export function SubmitButton({ label, pending }: { label: string; pending: boolean }) {
  return (
    <button
      type="submit"
      className="btn-zine-red min-w-[10rem] w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-70"
      disabled={pending}
    >
      {pending ? "Saving..." : label}
    </button>
  );
}

/** Joins the ids that are present, for `aria-describedby`. */
export function describedBy(...ids: Array<string | false | undefined>) {
  return ids.filter(Boolean).join(" ") || undefined;
}

/**
 * Not a live region: the form-level alert is the single announcement, and the invalid
 * input (focused after a failed save) reads this text through `aria-describedby`.
 */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="mt-2 text-xs font-semibold text-highlight">
      {message}
    </p>
  ) : null;
}

type FieldControlProps = {
  id: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type FieldProps = {
  label: string;
  error?: string | undefined;
  hint?: string;
  children: (control: FieldControlProps) => ReactNode;
};

/** A labelled control with its error and hint outside the label, linked to the control. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-text-muted">
        {label}
      </label>
      {children({
        id,
        className: `${adminInputClassName} ${error ? "border-highlight" : "border-text"}`,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy(Boolean(error) && errorId, Boolean(hint) && hintId),
      })}
      <FieldError id={errorId} message={error} />
      {hint ? (
        <p id={hintId} className="mt-2 text-sm text-text-dim">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({
  message,
  className = "",
}: {
  message: string | undefined;
  className?: string;
}) {
  return message ? (
    <p
      role="alert"
      tabIndex={-1}
      data-form-error
      className={`border-2 border-highlight bg-bg px-4 py-3 text-sm font-semibold text-highlight ${className}`}
    >
      {message}
    </p>
  ) : null;
}

/** After a failed save, focus the first invalid control, else the form-level message. */
export function useFocusOnError(state: AdminFormState, formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    if (state.status !== "error") return;
    const form = formRef.current;
    const target =
      form?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      form?.querySelector<HTMLElement>("[data-form-error]");
    target?.focus();
  }, [state, formRef]);
}
