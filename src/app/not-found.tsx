import type { Metadata } from "next";
import Link from "next/link";

import { PageIntro, PageSection } from "@/components/PageSection";
import { getTranslationsFromCookies } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { labels } = await getTranslationsFromCookies();
  return { title: labels.notFound.title };
}

export default async function NotFound() {
  const { labels } = await getTranslationsFromCookies();
  return (
    <PageSection>
      <PageIntro
        label="404"
        title={labels.notFound.title}
        description={labels.notFound.description}
        photo="/photos/03-drummer-wide.webp"
      />
      <div className="mt-10 flex flex-wrap gap-4">
        <Link href="/" className="btn-zine-red">
          {labels.errors.home}
        </Link>
        <Link href="/shows" className="btn-zine">
          {labels.nav.shows}
        </Link>
      </div>
    </PageSection>
  );
}
