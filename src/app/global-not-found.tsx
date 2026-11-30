import type { Metadata } from "next";
import Link from "next/link";

import "./globals.css";
import { fontVariables } from "./fonts";
import { PageIntro, PageSection } from "@/components/PageSection";
import { getMetadataBase } from "@/config/embed";
import { site } from "@/config/site";
import { translations } from "@/i18n/translations";

const en = translations.en;
const af = translations.af;

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: `${en.notFound.title} · ${site.name}`,
  description: en.notFound.description,
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${fontVariables} bg-bg text-text`}>
      <body className="antialiased">
        <main id="content" className="min-h-dvh">
          <PageSection>
            <PageIntro
              label="404"
              title={en.notFound.title}
              description={en.notFound.description}
              photo="/photos/03-drummer-wide.webp"
            />
            <p lang="af" className="mt-6 max-w-2xl text-lg font-medium leading-8 text-text-muted">
              <span className="font-extrabold text-text">{af.notFound.title}.</span>{" "}
              {af.notFound.description}
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/" className="btn-zine-red">
                {en.errors.home}
              </Link>
              <Link href="/af" lang="af" className="btn-zine">
                {af.errors.home}
              </Link>
            </div>
          </PageSection>
        </main>
      </body>
    </html>
  );
}
