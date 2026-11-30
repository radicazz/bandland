import type { Metadata } from "next";

import { SHARE_IMAGE } from "@/config/embed";
import { site } from "@/config/site";
import { OPEN_GRAPH_LOCALES, localeAlternates, type PublicPath } from "@/i18n/routing";
import { locales, type Locale } from "@/i18n/translations";

/**
 * Open Graph fields shared by every public page. A page's `openGraph` replaces the layout's
 * as a whole (including the image Next would add from app/opengraph-image.jpg), so each page
 * repeats them alongside its own URL. The Twitter card inherits the image.
 */
export function openGraphBase(locale: Locale) {
  return {
    type: "website" as const,
    siteName: site.name,
    images: [{ ...SHARE_IMAGE }],
    locale: OPEN_GRAPH_LOCALES[locale],
    alternateLocale: locales
      .filter((code) => code !== locale)
      .map((code) => OPEN_GRAPH_LOCALES[code]),
  };
}

/**
 * The URL metadata of a public page: canonical, hreflang alternates (en, af, x-default) and
 * the Open Graph URL. Title and description are optional; without them the layout's apply.
 */
export function publicPageMetadata(
  locale: Locale,
  path: PublicPath,
  text: { title?: string; description?: string } = {},
): Metadata {
  const alternates = localeAlternates(locale, path);
  return {
    ...(text.title ? { title: text.title } : {}),
    ...(text.description ? { description: text.description } : {}),
    alternates,
    // Next fills og:title/og:description (and the Twitter card) from the page's own.
    openGraph: { ...openGraphBase(locale), url: alternates.canonical },
  };
}
