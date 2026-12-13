import type { MerchItem, Show, SiteSettings } from "@/content/schema";
import { getDefaultSettings } from "@/content/settings-defaults";

/**
 * Read-only sample content for running the site without Vercel Blob credentials
 * (`npm run dev:sample`, or BANDLAND_SAMPLE_CONTENT=1). It is for local development and
 * agents only: it is ignored on Production and Preview deployments and it never writes anywhere.
 */
export function isSampleContentMode() {
  // `vercel env pull` may write VERCEL_ENV=development locally, so only deployed
  // environments switch it off.
  const deployed = process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";
  return process.env.BANDLAND_SAMPLE_CONTENT === "1" && !deployed;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const STAMP = "2026-01-01T00:00:00.000Z";

/** A date `days` from now at 20:00 Johannesburg time, as stored (ISO with offset). */
function showDate(days: number, now: number) {
  const day = new Date(now + days * DAY_MS).toISOString().slice(0, 10);
  return `${day}T20:00:00+02:00`;
}

function sampleShows(now: number): Show[] {
  return [
    {
      id: "5a1e0c1a-0000-4000-8000-000000000001",
      date: showDate(12, now),
      timeFrame: "Doors 19:00, on stage 21:00",
      venue: "Sample Venue",
      city: "Cape Town",
      priceOnline: "R120",
      priceDoor: "R150",
      ticketUrl: "https://example.com/tickets/sample-1",
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    {
      id: "5a1e0c1a-0000-4000-8000-000000000002",
      date: showDate(40, now),
      venue: "Another Sample Hall",
      city: "Stellenbosch",
      price: "R100",
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    {
      id: "5a1e0c1a-0000-4000-8000-000000000003",
      date: showDate(-30, now),
      venue: "Past Sample Club",
      city: "Johannesburg",
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ];
}

function sampleMerch(): MerchItem[] {
  return [
    {
      id: "5a1e0c1a-0000-4000-8000-000000000101",
      name: "Sample T-shirt",
      description: "Black shirt, cream print.",
      price: "R250",
      href: "https://example.com/shop/sample-shirt",
      badge: "new",
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    {
      id: "5a1e0c1a-0000-4000-8000-000000000102",
      name: "Sample patch",
      price: "R50",
      href: "https://example.com/shop/sample-patch",
      badge: "sold-out",
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ];
}

export type SampleDocuments = {
  shows: Show[];
  merch: MerchItem[];
  settings: SiteSettings;
  audit: [];
};

export function getSampleDocument<K extends keyof SampleDocuments>(
  key: K,
  now = Date.now(),
): SampleDocuments[K] {
  const documents: SampleDocuments = {
    shows: sampleShows(now),
    merch: sampleMerch(),
    settings: getDefaultSettings(),
    audit: [],
  };
  return documents[key];
}
