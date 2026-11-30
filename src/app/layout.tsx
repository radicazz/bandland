import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Grenze_Gotisch } from "next/font/google";
import "./globals.css";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { ErrorMessagesProvider } from "@/components/ErrorMessagesProvider";
import { PlaybackProvider } from "@/components/player/PlaybackProvider";
import { PlayerBar } from "@/components/player/PlayerBar";
import { getMetadataBase } from "@/config/embed";
import { site } from "@/config/site";
import { getSiteSettings } from "@/content/settings";
import { getTranslationsFromCookies } from "@/i18n/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  preload: false,
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const bandlandGothic = Grenze_Gotisch({
  variable: "--font-bandland-gothic",
  subsets: ["latin"],
  weight: "700",
  display: "swap",
});

export const viewport: Viewport = {
  // Mirrors --paper in globals.css; viewport metadata cannot read CSS variables.
  themeColor: "#f1e8d4",
};

export async function generateMetadata(): Promise<Metadata> {
  const { labels, locale } = await getTranslationsFromCookies();
  const description = labels.meta.description;
  const ogLocale = locale === "af" ? "af_ZA" : "en_US";

  return {
    metadataBase: getMetadataBase(),
    title: {
      default: labels.meta.title,
      template: `%s · ${site.name}`,
    },
    description,
    // Titles, descriptions and the share image (app/opengraph-image.jpg) are filled in
    // per page by Next, so each page's preview matches that page.
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: ogLocale,
    },
    twitter: {
      card: "summary_large_image",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, labels } = await getTranslationsFromCookies();
  const settings = await getSiteSettings();
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} ${bandlandGothic.variable} bg-bg text-text`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-text"
        >
          {labels.common.skipToContent}
        </a>
        {/* Playback lives here so the track keeps going across client navigation. */}
        <PlaybackProvider>
          <div className="flex min-h-dvh flex-col">
            <SiteHeader locale={locale} labels={labels} socials={settings.socials} />
            {/* Focus target for the skip link and mobile menu navigation; not a control, so no ring. */}
            <main id="content" tabIndex={-1} className="flex-1 outline-none">
              <ErrorMessagesProvider labels={labels.errors} loadingLabel={labels.common.loading}>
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
