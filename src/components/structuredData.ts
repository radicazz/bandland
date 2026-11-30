import { site } from "@/config/site";
import type { Show, SiteSettings } from "@/content/schema";
import { isHttpsUrl } from "@/lib/public-url";

/** schema.org JSON-LD for search engines. Only real data goes in; unknowns are left out. */
export type JsonLdObject = { [key: string]: JsonLdValue };
type JsonLdValue = string | number | boolean | JsonLdObject | JsonLdValue[];

const SCHEMA = "https://schema.org";

type EventShow = Pick<
  Show,
  "date" | "venue" | "city" | "price" | "priceOnline" | "priceDoor" | "ticketUrl" | "imageUrl"
>;

/** The band photo search engines can show beside the band (a real live shot). */
const BAND_IMAGE_PATH = "/photos/02-guitarist-wide.webp";
const LOGO_PATH = "/icon.png";

function absolute(baseUrl: string, path: string) {
  return new URL(path, baseUrl).toString();
}

/** `homePath` is the home page in the page's language: "/" or "/af". */
function performer(baseUrl: string, homePath: string): JsonLdObject {
  return { "@type": "MusicGroup", name: site.name, url: absolute(baseUrl, homePath) };
}

export function buildMusicGroupJsonLd(
  baseUrl: string,
  socials: SiteSettings["socials"],
  description: string,
  homePath = "/",
): JsonLdObject {
  const sameAs = socials.map((social) => social.href).filter((href) => isHttpsUrl(href));
  return {
    "@context": SCHEMA,
    ...performer(baseUrl, homePath),
    description,
    image: absolute(baseUrl, BAND_IMAGE_PATH),
    logo: absolute(baseUrl, LOGO_PATH),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/**
 * Reads a rand amount such as "R150", "R 150.00", "R1 200" or "ZAR 80,50". Anything else
 * (ranges, "Free", bare numbers, other currencies, extra words) returns undefined so no
 * price is guessed.
 */
export function parseZarPrice(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = /^(?:R|ZAR)\s?(\d{1,3}(?:[  ]\d{3})+|\d+)(?:[.,](\d{2}))?$/i.exec(value.trim());
  if (!match?.[1]) return undefined;
  const whole = match[1].replace(/[  ]/g, "");
  const cents = match[2];
  return cents && cents !== "00" ? `${Number(whole)}.${cents}` : String(Number(whole));
}

function offer(price: string | undefined, url: string | undefined): JsonLdObject | null {
  if (!price && !url) return null;
  return {
    "@type": "Offer",
    ...(url ? { url } : {}),
    ...(price ? { price, priceCurrency: "ZAR" } : {}),
  };
}

function buildOffers(show: EventShow): JsonLdObject[] {
  const ticketUrl = isHttpsUrl(show.ticketUrl) ? show.ticketUrl : undefined;
  const online = parseZarPrice(show.priceOnline);
  const door = parseZarPrice(show.priceDoor);
  const offers: (JsonLdObject | null)[] =
    show.priceOnline || show.priceDoor
      ? // The ticket link sells the online price; the door price has no link.
        [offer(online, ticketUrl), door ? offer(door, undefined) : null]
      : [offer(parseZarPrice(show.price), ticketUrl)];
  return offers.filter((value): value is JsonLdObject => value !== null);
}

const SAST_OFFSET_MS = 2 * 60 * 60 * 1000;

/**
 * The admin form saves "+02:00", but the schema accepts any offset (older data may be UTC).
 * Search engines show the time as written, so restate the instant in South African time
 * (no daylight saving, so the offset is fixed).
 */
export function toSastIso(value: string) {
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return value;
  return `${new Date(ms + SAST_OFFSET_MS).toISOString().slice(0, 19)}+02:00`;
}

/**
 * One MusicEvent for an upcoming show. The paths are the shows and home pages in the page's
 * language ("/shows" and "/", or "/af/shows" and "/af").
 */
export function buildMusicEventJsonLd(
  baseUrl: string,
  show: EventShow,
  paths: { shows: string; home: string } = { shows: "/shows", home: "/" },
): JsonLdObject {
  const offers = buildOffers(show);
  return {
    "@context": SCHEMA,
    "@type": "MusicEvent",
    name: `${site.name} @ ${show.venue}`,
    startDate: toSastIso(show.date),
    eventStatus: `${SCHEMA}/EventScheduled`,
    eventAttendanceMode: `${SCHEMA}/OfflineEventAttendanceMode`,
    url: absolute(baseUrl, paths.shows),
    location: {
      "@type": "Place",
      name: show.venue,
      address: { "@type": "PostalAddress", addressLocality: show.city },
    },
    performer: performer(baseUrl, paths.home),
    image: isHttpsUrl(show.imageUrl) ? show.imageUrl : absolute(baseUrl, BAND_IMAGE_PATH),
    ...(offers.length === 1 && offers[0] ? { offers: offers[0] } : {}),
    ...(offers.length > 1 ? { offers } : {}),
  };
}

/** JSON for a `<script type="application/ld+json">`; "<" is escaped so data cannot close it. */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
