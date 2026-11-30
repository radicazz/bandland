"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Translations } from "@/i18n/translations";

const ErrorMessages = createContext<Translations["errors"] | null>(null);
const LoadingLabel = createContext<string | null>(null);

/**
 * Hands the current locale's status copy to the client-only route states (error.tsx and
 * loading.tsx), which cannot read the locale cookie themselves. The root layout re-renders
 * on a language change, so these follow the toggle.
 */
export function ErrorMessagesProvider({
  labels,
  loadingLabel,
  children,
}: {
  labels: Translations["errors"];
  loadingLabel: string;
  children: ReactNode;
}) {
  return (
    <ErrorMessages value={labels}>
      <LoadingLabel value={loadingLabel}>{children}</LoadingLabel>
    </ErrorMessages>
  );
}

export function useErrorMessages() {
  const labels = useContext(ErrorMessages);
  if (!labels) throw new Error("ErrorState requires ErrorMessagesProvider.");
  return labels;
}

export function useLoadingLabel() {
  const label = useContext(LoadingLabel);
  if (label === null) throw new Error("LoadingState requires ErrorMessagesProvider.");
  return label;
}
