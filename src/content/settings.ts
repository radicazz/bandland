import { unstable_cache } from "next/cache";
import { cache } from "react";

import type { SiteSettings } from "@/content/schema";
import { getDefaultSettings, normalizeWidgets } from "@/content/settings-defaults";
import { readSettings } from "@/lib/content-store";

const getCachedSettings = unstable_cache(async () => readSettings(), ["settings-data-v2"], {
  revalidate: 3600,
  tags: ["settings"],
});

/**
 * Site-wide settings for the static public pages. A missing settings document already
 * reads as the built-in defaults; a storage error throws on purpose, so a failed ISR
 * regeneration keeps the last good page instead of caching one built from defaults.
 */
export const loadSiteSettings = cache(async (): Promise<SiteSettings> => {
  const settings = await getCachedSettings();
  return { ...settings, widgets: normalizeWidgets(settings.widgets) };
});

/**
 * Site-wide settings for per-request pages (admin). A storage failure falls back to the
 * built-in defaults instead of taking the page down.
 */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    return await loadSiteSettings();
  } catch (error) {
    console.error("[Settings] Falling back to default settings", error);
    return getDefaultSettings();
  }
});
