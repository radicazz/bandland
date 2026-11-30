import type { MetadataRoute } from "next";

import { getSiteBaseUrl } from "@/config/embed";
import { localeAlternates, type PublicPath } from "@/i18n/routing";
import { locales } from "@/i18n/translations";

const PAGES: { path: PublicPath; changeFrequency: "daily" | "weekly"; priority: number }[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/shows", changeFrequency: "daily", priority: 0.8 },
  { path: "/merch", changeFrequency: "weekly", priority: 0.6 },
];

/**
 * Every public page in every language, each listing all its language versions (hreflang).
 * No lastModified: the build time says nothing about when shows or merch last changed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteBaseUrl();
  const absolute = (path: string) => (path === "/" ? baseUrl : `${baseUrl}${path}`);

  return PAGES.flatMap(({ path, changeFrequency, priority }) =>
    locales.map((locale) => {
      const { canonical, languages } = localeAlternates(locale, path);
      return {
        url: absolute(canonical),
        changeFrequency,
        priority,
        alternates: {
          languages: Object.fromEntries(
            Object.entries(languages).map(([code, href]) => [code, absolute(href)]),
          ),
        },
      };
    }),
  );
}
