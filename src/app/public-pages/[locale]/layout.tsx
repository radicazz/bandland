import type { Metadata, Viewport } from "next";
import "../../globals.css";
import { fontVariables } from "../../fonts";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ErrorMessagesProvider } from "@/components/ErrorMessagesProvider";
import { PlaybackProvider } from "@/components/player/PlaybackProvider";
import { PlayerBar } from "@/components/player/PlayerBar";
import { getMetadataBase } from "@/config/embed";
import { site } from "@/config/site";
import { loadSiteSettings } from "@/content/settings";
import { openGraphBase } from "@/i18n/metadata";
import { localePath } from "@/i18n/routing";
import { getTranslations } from "@/i18n/server";
import { locales } from "@/i18n/translations";
import { hasContentStore } from "@/lib/content-store";

/**
 * Public pages are static per language and regenerate in the background at most every
 * 15 minutes, so the next show and the upcoming/past split move on without a deploy.
 * Admin saves invalidate them immediately (see revalidateContent).
 */
export const revalidate = 900;

/**
 * Both languages are prerendered at build time when the content store is configured. A build
 * without it (CI) prerenders nothing rather than baking empty pages: each language is then
 * rendered on its first request and cached from there.
 */
export function generateStaticParams() {
  if (!hasContentStore()) {
    console.warn(
      "[Build] CONTENT_BLOB_READ_WRITE_TOKEN is not set: public pages will render on first request.",
    );
    return [];
  }
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  // Mirrors --paper in globals.css; viewport metadata cannot read CSS variables.
  themeColor: "#f1e8d4",
};

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: Pick<LocaleLayoutProps, "params">): Promise<Metadata> {
  const { labels, locale } = getTranslations((await params).locale);

  return {
    metadataBase: getMetadataBase(),
    title: {
      default: labels.meta.title,
      template: `%s · ${site.name}`,
    },
    description: labels.meta.description,
    // Pages add their URL; Next fills og:title/og:description from each page's own.
    openGraph: openGraphBase(locale),
    twitter: {
      card: "summary_large_image",
    },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale, labels } = getTranslations((await params).locale);
  const settings = await loadSiteSettings();
  return (
    <html lang={locale} className={`${fontVariables} bg-bg text-text`} suppressHydrationWarning>
      <body className="antialiased">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-text"
        >
          {labels.common.skipToContent}
        </a>
        {/* Playback lives here so the track keeps going across client navigation. Switching
            language remounts this layout; the player keeps its audio across that remount. */}
        <PlaybackProvider>
          <div className="flex min-h-dvh flex-col">
            <SiteHeader locale={locale} labels={labels} socials={settings.socials} />
            {/* Focus target for the skip link and mobile menu navigation; not a control, so no ring. */}
            <main id="content" tabIndex={-1} className="flex-1 outline-none">
              <ErrorMessagesProvider
                labels={labels.errors}
                loadingLabel={labels.common.loading}
                homeHref={localePath(locale, "/")}
              >
                {children}
              </ErrorMessagesProvider>
            </main>
            <SiteFooter
              tagline={settings.footer.tagline ?? labels.footer.tagline}
              bookingLabel={labels.footer.booking}
              newTabLabel={labels.common.opensInNewTab}
              contactEmail={settings.footer.contactEmail}
              socials={settings.socials}
            />
            <PlayerBar labels={labels.player} />
          </div>
        </PlaybackProvider>
      </body>
    </html>
  );
}
