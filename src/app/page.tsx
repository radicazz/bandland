import type { Metadata } from "next";

import { HomeZine } from "@/components/home/HomeZine";
import { JsonLd } from "@/components/JsonLd";
import { buildMusicGroupJsonLd } from "@/components/structuredData";
import { getSiteBaseUrl } from "@/config/embed";
import { getSiteSettings } from "@/content/settings";
import { getTranslationsFromCookies } from "@/i18n/server";

// Title and description come from the root layout; only the canonical URL is per page.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const { labels, locale } = await getTranslationsFromCookies();
  const settings = await getSiteSettings();

  return (
    <>
      <JsonLd
        data={buildMusicGroupJsonLd(getSiteBaseUrl(), settings.socials, labels.meta.description)}
      />
      <HomeZine labels={labels} locale={locale} settings={settings} />
    </>
  );
}
