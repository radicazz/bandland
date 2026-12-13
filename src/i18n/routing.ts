import { defaultLocale, isLocale, locales, type Locale } from "./translations";

/** Public page paths that exist in every language. */
export const PUBLIC_PATHS = ["/", "/shows", "/merch"] as const;
export type PublicPath = (typeof PUBLIC_PATHS)[number];

/** The URL of `path` in `locale`: `/shows` stays `/shows` in English, `/af/shows` in Afrikaans. */
export function localePath(locale: Locale, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (locale === defaultLocale) return normalized;
  return normalized === "/" ? `/${locale}` : `/${locale}${normalized}`;
}

/**
 * Splits a browser pathname into its URL locale prefix (if any) and the unprefixed path.
 * `/af/shows` gives `{ prefix: "af", path: "/shows" }`; `/shows` gives `{ prefix: null }`.
 */
export function splitLocalePath(pathname: string): { prefix: Locale | null; path: string } {
  // Prerendering sees the internal rewrite target (/public-pages/{locale}/...; see
  // next.config.ts), so map it back to the public URL the browser will show.
  const internal = pathname.match(/^\/public-pages\/([^/]+)(\/.*)?$/);
  if (internal && isLocale(internal[1])) {
    return splitLocalePath(localePath(internal[1], internal[2] ?? "/"));
  }
  const [, first = "", ...rest] = pathname.split("/");
  if (isLocale(first)) {
    const path = `/${rest.join("/")}`;
    return { prefix: first, path: path === "/" ? "/" : path.replace(/\/$/, "") };
  }
  return { prefix: null, path: pathname || "/" };
}

/**
 * Canonical and hreflang alternates for a public page. Each language has its own indexable
 * URL. The unprefixed English URL is also x-default.
 */
export function localeAlternates(locale: Locale, path: PublicPath) {
  return {
    canonical: localePath(locale, path),
    languages: {
      ...Object.fromEntries(locales.map((code) => [code, localePath(code, path)])),
      "x-default": localePath(defaultLocale, path),
    } as Record<Locale | "x-default", string>,
  };
}

export const OPEN_GRAPH_LOCALES: Record<Locale, string> = { en: "en_US", af: "af_ZA" };
