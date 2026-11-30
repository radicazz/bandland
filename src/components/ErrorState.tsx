"use client";

import { useEffect } from "react";
import Link from "next/link";

import { PageIntro, PageSection } from "@/components/PageSection";
import { useErrorMessages, useHomeHref } from "@/components/ErrorMessagesProvider";

/** Props Next passes to error.tsx. `retry` re-fetches the segment; `reset` only re-renders. */
export type ErrorStateProps = {
  error: unknown;
  retry: () => void;
};

function getDigest(error: unknown) {
  if (typeof error !== "object" || error === null || !("digest" in error)) return undefined;
  return typeof error.digest === "string" ? error.digest : undefined;
}

export function ErrorState({
  error,
  retry,
  scope = "general",
}: ErrorStateProps & { scope?: "general" | "shows" | "merch" }) {
  const labels = useErrorMessages();
  const homeHref = useHomeHref();
  useEffect(() => {
    console.error(`[${scope}] Page error:`, error);
  }, [error, scope]);
  const digest = getDigest(error);

  return (
    <PageSection>
      <PageIntro title={labels[scope].title} description={labels[scope].description} />
      <div className="mt-10 flex flex-wrap gap-4">
        <button onClick={() => retry()} className="btn-zine-red" type="button">
          {labels.retry}
        </button>
        <Link href={homeHref} className="btn-zine">
          {labels.home}
        </Link>
      </div>
      {digest ? (
        <p className="mt-6 break-words font-mono text-xs text-text-dim">
          {labels.reference}: {digest}
        </p>
      ) : null}
    </PageSection>
  );
}
