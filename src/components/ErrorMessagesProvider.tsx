"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Translations } from "@/i18n/translations";

const ErrorMessages = createContext<Translations["errors"] | null>(null);
const LoadingLabel = createContext<string | null>(null);
const HomeHref = createContext("/");

/**
 * Hands the page language's status copy and home link to the client-only route states
 * (error.tsx and loading.tsx), which cannot read the `[locale]` segment themselves. The
 * root layout re-renders on a language change, so these follow the toggle.
 */
export function ErrorMessagesProvider({
  labels,
  loadingLabel,
  homeHref = "/",
  children,
}: {
  labels: Translations["errors"];
  loadingLabel: string;
  homeHref?: string;
  children: ReactNode;
}) {
  return (
    <ErrorMessages value={labels}>
      <LoadingLabel value={loadingLabel}>
        <HomeHref value={homeHref}>{children}</HomeHref>
      </LoadingLabel>
    </ErrorMessages>
  );
}

/** The home page in the current page's language. */
export function useHomeHref() {
  return useContext(HomeHref);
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
