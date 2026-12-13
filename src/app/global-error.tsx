"use client";

import { useEffect } from "react";

import "./globals.css";
import { fontVariables } from "./fonts";
import { PageIntro, PageSection } from "@/components/PageSection";
import { translations } from "@/i18n/translations";

const en = translations.en;
const af = translations.af;

/**
 * Replaces a root layout that failed to render (for example a content-store outage on a page's
 * first, uncached render). It has no locale or settings, so like global-not-found it is
 * bilingual. Errors inside a page are handled by the per-segment error.tsx files instead.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[global] Root layout error:", error);
  }, [error]);

  return (
    <html lang="en" className={`${fontVariables} bg-bg text-text`}>
      <body className="antialiased">
        <main id="content" className="min-h-dvh">
          <PageSection>
            <PageIntro
              title={en.errors.general.title}
              description={en.errors.general.description}
            />
            <p lang="af" className="mt-6 max-w-2xl text-lg font-medium leading-8 text-text-muted">
              <span className="font-extrabold text-text">{af.errors.general.title}.</span>{" "}
              {af.errors.general.description}
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <button onClick={() => retry()} className="btn-zine-red" type="button">
                {en.errors.retry}
              </button>
              {/* Plain links: a full load recovers from a broken root layout. */}
              <a href="/" className="btn-zine">
                {en.errors.home}
              </a>
              <a href="/af" lang="af" className="btn-zine">
                {af.errors.home}
              </a>
            </div>
          </PageSection>
        </main>
      </body>
    </html>
  );
}
