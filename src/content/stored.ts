import { z } from "zod";

import {
  merchItemSchema,
  showSchema,
  siteSettingsSchema,
  type MerchItem,
  type Show,
  type SiteSettings,
} from "@/content/schema";
import { getDefaultSettings } from "@/content/settings-defaults";
import { isHttpsUrl } from "@/lib/public-url";

/**
 * Tolerant readers for stored JSON. The stored schemas require https links, but older
 * documents may hold http links saved before that rule. One bad record must never take
 * down a whole public list or block every later admin save, so:
 *
 * - http links are read as https,
 * - optional links that still are not https (e.g. `javascript:`) are dropped,
 * - a record that is still invalid is left out of reads and logged, but kept verbatim
 *   when the list is written back, so nothing is silently deleted from storage.
 */

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function upgradeHttp(value: unknown): unknown {
  return typeof value === "string" ? value.replace(/^http:\/\//i, "https://") : value;
}

function upgradeLinks(raw: unknown, keys: readonly string[]): unknown {
  if (!isRecord(raw)) return raw;
  const next: Raw = { ...raw };
  for (const key of keys) {
    if (next[key] !== undefined) next[key] = upgradeHttp(next[key]);
  }
  return next;
}

function dropNonHttpsLinks(raw: unknown, keys: readonly string[]): unknown {
  if (!isRecord(raw)) return raw;
  const next: Raw = { ...raw };
  for (const key of keys) {
    const value = next[key];
    if (value !== undefined && !(typeof value === "string" && isHttpsUrl(value))) {
      delete next[key];
    }
  }
  return next;
}

export type StoredList<T> = {
  /** Records that pass the stored schema (after dropping legacy optional links). */
  valid: T[];
  /** Records that could not be repaired; kept as stored so writes preserve them. */
  invalid: unknown[];
};

function parseStoredList<T>(
  raw: unknown,
  schema: z.ZodType<T>,
  links: readonly string[],
  optionalLinks: readonly string[],
  label: string,
): StoredList<T> {
  if (!Array.isArray(raw)) {
    throw new Error(`Stored ${label} is not a list.`);
  }
  const valid: T[] = [];
  const invalid: unknown[] = [];
  for (const item of raw) {
    const parsed = schema.safeParse(dropNonHttpsLinks(upgradeLinks(item, links), optionalLinks));
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      const id = isRecord(item) && typeof item.id === "string" ? item.id : "unknown";
      console.error(`[Content] Skipping invalid stored ${label} record ${id}`, parsed.error.issues);
      invalid.push(item);
    }
  }
  return { valid, invalid };
}

export function parseStoredShows(raw: unknown): StoredList<Show> {
  const links = ["ticketUrl", "imageUrl"];
  return parseStoredList(raw, showSchema, links, links, "show");
}

export function parseStoredMerch(raw: unknown): StoredList<MerchItem> {
  // The buy link is required, so it is upgraded but never dropped.
  return parseStoredList(raw, merchItemSchema, ["href", "imageUrl"], ["imageUrl"], "merch");
}

/**
 * Settings are one object, so they are repaired field by field: social links and the
 * release player that are not https are dropped, and a release link that is not https
 * falls back to the built-in one. Anything else that is invalid still throws.
 */
export function parseStoredSettings(raw: unknown): SiteSettings {
  if (!isRecord(raw)) return siteSettingsSchema.parse(raw);

  const next: Raw = { ...raw };
  if (Array.isArray(raw.socials)) {
    next.socials = raw.socials
      .map((social) => upgradeLinks(social, ["href"]))
      .filter(
        (social) => isRecord(social) && typeof social.href === "string" && isHttpsUrl(social.href),
      );
  }
  if (isRecord(raw.release)) {
    const upgraded = upgradeLinks(raw.release, ["href", "embedUrl"]);
    const release = dropNonHttpsLinks(upgraded, ["embedUrl"]) as Raw;
    if (!(typeof release.href === "string" && isHttpsUrl(release.href))) {
      release.href = getDefaultSettings().release.href;
    }
    next.release = release;
  }
  return siteSettingsSchema.parse(next);
}
