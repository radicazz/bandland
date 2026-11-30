"use client";

import { useEffect } from "react";
import Link from "next/link";

import { Container } from "@/components/Container";

export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[Admin] Page error:", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <Container className="py-6 sm:py-10">
      <div className="panel p-5 sm:p-8">
        <p className="kicker">Admin</p>
        <h1 className="headline mt-4 text-4xl">Something went wrong</h1>
        <p role="alert" className="mt-3 text-sm text-text-muted">
          The admin page could not be loaded. Check the storage connection or try again. If you were
          saving a change, check whether it was applied.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="btn-zine-red" onClick={() => retry()}>
            Try again
          </button>
          <Link href="/admin/dashboard" className="btn-zine">
            Back to dashboard
          </Link>
        </div>
        {digest ? (
          <p className="mt-6 break-words font-mono text-xs text-text-dim">Reference: {digest}</p>
        ) : null}
      </div>
    </Container>
  );
}
