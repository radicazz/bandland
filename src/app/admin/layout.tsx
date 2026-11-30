import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "../globals.css";
import { fontVariables } from "../fonts";
import { ErrorMessagesProvider } from "@/components/ErrorMessagesProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getMetadataBase } from "@/config/embed";
import { site } from "@/config/site";
import { getSiteSettings } from "@/content/settings";
import { getTranslationsFromCookies } from "@/i18n/server";

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: { default: "Admin", template: `%s · Admin · ${site.name}` },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // Mirrors --paper in globals.css; viewport metadata cannot read CSS variables.
  themeColor: "#f1e8d4",
};

/**
 * Admin's own root layout: the public pages' root layout lives under `[locale]` and is
 * static. Admin renders per request (it checks the session), so its header may follow the
 * visitor's language cookie; the admin copy itself is English. There is no player here:
 * moving between admin and the public pages is a full page load (different root layouts).
 */
export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  const [{ locale, labels }, settings] = await Promise.all([
    getTranslationsFromCookies(),
    getSiteSettings(),
  ]);
  return (
    <html lang="en" className={`${fontVariables} bg-bg text-text`} suppressHydrationWarning>
      <body className="antialiased">
        <a
          href="#content"
          lang={locale}
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-text"
        >
          {labels.common.skipToContent}
        </a>
        <div className="flex min-h-dvh flex-col">
          <SiteHeader
            locale={locale}
            labels={labels}
            socials={settings.socials}
            {...(locale === "en" ? {} : { lang: locale })}
          />
          {/* Focus target for the skip link; not a control, so no ring. */}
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
            {...(locale === "en" ? {} : { lang: locale })}
          />
        </div>
      </body>
    </html>
  );
}
