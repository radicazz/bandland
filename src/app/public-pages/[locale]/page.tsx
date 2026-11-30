import type { Metadata } from "next";

import { HomeZine } from "@/components/home/HomeZine";
import { JsonLd } from "@/components/JsonLd";
import { buildMusicGroupJsonLd } from "@/components/structuredData";
import { getSiteBaseUrl } from "@/config/embed";
import { loadSiteSettings } from "@/content/settings";
import { publicPageMetadata } from "@/i18n/metadata";
import { localePath } from "@/i18n/routing";
import { getTranslations } from "@/i18n/server";

type HomeProps = { params: Promise<{ locale: string }> };

// Title and description come from the root layout; the URLs are per page.
export async function generateMetadata({ params }: HomeProps): Promise<Metadata> {
  const { locale } = getTranslations((await params).locale);
  return publicPageMetadata(locale, "/");
}

export default async function Home({ params }: HomeProps) {
  const { labels, locale } = getTranslations((await params).locale);
  const settings = await loadSiteSettings();

  return (
    <>
      <JsonLd
        data={buildMusicGroupJsonLd(
          getSiteBaseUrl(),
          settings.socials,
          labels.meta.description,
          localePath(locale, "/"),
        )}
      />
      <HomeZine labels={labels} locale={locale} settings={settings} />
    </>
  );
}
