import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  LOCALE_COOKIE,
  defaultLocale,
  isLocale,
  translations,
  type Locale,
  type Translations,
} from "@/i18n/translations";

/**
 * The language of a public page, from its `[locale]` segment. Public pages are static per
 * language, so they never read the cookie; an unknown segment is a 404.
 */
export function getTranslations(value: string): { locale: Locale; labels: Translations } {
  if (!isLocale(value)) notFound();
  return { locale: value, labels: translations[value] };
}

/** Admin only: admin pages render per request, so they may follow the visitor's cookie. */
export async function getLocaleFromCookies(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
}

/** Admin only; see getLocaleFromCookies. */
export async function getTranslationsFromCookies(): Promise<{
  locale: Locale;
  labels: Translations;
}> {
  const locale = await getLocaleFromCookies();
  return { locale, labels: translations[locale] };
}
