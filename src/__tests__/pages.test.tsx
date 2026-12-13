import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import manifest from "../app/manifest";
import MerchPage, {
  generateMetadata as merchMetadata,
} from "../app/public-pages/[locale]/merch/page";
import GlobalError from "../app/global-error";
import GlobalNotFound from "../app/global-not-found";
import robots from "../app/robots";
import ShowsPage, {
  generateMetadata as showsMetadata,
} from "../app/public-pages/[locale]/shows/page";
import sitemap from "../app/sitemap";
import { SHARE_IMAGE } from "@/config/embed";
import type { MerchItem, Show } from "@/content/schema";
import { translations } from "@/i18n/translations";

vi.mock("../app/fonts", () => ({ fontVariables: "" }));

const getShowsMock = vi.hoisted(() => vi.fn<() => Promise<Show[]>>());
const getMerchItemsMock = vi.hoisted(() => vi.fn<() => Promise<MerchItem[]>>());

vi.mock("@/content/shows", () => ({ getShows: getShowsMock }));
vi.mock("@/content/merch", () => ({ getMerchItems: getMerchItemsMock }));

const labels = translations.en;
const BASE = "https://www.schmat.co.za";
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const en = params("en");

function createShow(overrides: Partial<Show>): Show {
  return {
    id: "70164137-f515-40b9-be69-d059f433bf21",
    date: "2099-06-01T20:00:00+02:00",
    hasHappened: false,
    venue: "Mercury Live",
    city: "Cape Town",
    createdAt: "2026-01-21T00:00:00Z",
    updatedAt: "2026-01-21T16:47:08.839Z",
    ...overrides,
  };
}

function jsonLd(container: HTMLElement) {
  return Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map(
    (script) => JSON.parse(script.textContent ?? "null") as unknown,
  );
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", BASE);
  getShowsMock.mockReset();
  getMerchItemsMock.mockReset();
  getShowsMock.mockResolvedValue([]);
  getMerchItemsMock.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("/shows", () => {
  it("has a localized description, its own canonical URL and hreflang alternates", async () => {
    expect(await showsMetadata(en)).toEqual({
      title: labels.shows.title,
      description: labels.shows.introPrefix + labels.shows.introSuffix,
      alternates: {
        canonical: "/shows",
        languages: { en: "/shows", af: "/af/shows", "x-default": "/shows" },
      },
      openGraph: {
        type: "website",
        siteName: "schmät",
        images: [SHARE_IMAGE],
        locale: "en_US",
        alternateLocale: ["af_ZA"],
        url: "/shows",
      },
    });
    const af = translations.af;
    expect(await showsMetadata(params("af"))).toMatchObject({
      title: af.shows.title,
      description: af.shows.introPrefix + af.shows.introSuffix,
      alternates: {
        canonical: "/af/shows",
        languages: { en: "/shows", af: "/af/shows", "x-default": "/shows" },
      },
      openGraph: { locale: "af_ZA", alternateLocale: ["en_US"], url: "/af/shows" },
    });
  });

  it("renders in Afrikaans and points its events at the Afrikaans URLs", async () => {
    getShowsMock.mockResolvedValue([createShow({})]);
    const af = translations.af;
    const { container } = render(await ShowsPage(params("af")));
    expect(screen.getByRole("heading", { level: 1, name: af.shows.title })).toBeVisible();
    const [events] = jsonLd(container) as [Record<string, unknown>[]];
    expect(events[0]).toMatchObject({
      url: `${BASE}/af/shows`,
      performer: { url: `${BASE}/af` },
    });
  });

  it("throws on a storage error, so a failed regeneration keeps the last good page", async () => {
    getShowsMock.mockRejectedValue(new Error("blob down"));
    await expect(ShowsPage(en)).rejects.toThrow("blob down");
  });

  it("says nothing is upcoming above a past-only list and emits no events", async () => {
    getShowsMock.mockResolvedValue([
      createShow({ date: "2020-03-01T20:00:00+02:00", venue: "Old Show", hasHappened: true }),
    ]);
    const { container } = render(await ShowsPage(en));
    const upcoming = screen.getByRole("region", { name: labels.shows.upcomingTitle });
    expect(within(upcoming).getByText(labels.shows.noUpcoming)).toBeInTheDocument();
    const past = screen.getByRole("region", { name: labels.shows.pastTitle });
    expect(within(past).getByText("Old Show")).toBeInTheDocument();
    expect(upcoming.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(jsonLd(container)).toEqual([]);
  });

  it("describes each upcoming show as a MusicEvent", async () => {
    getShowsMock.mockResolvedValue([
      createShow({ ticketUrl: "https://tickets.example/x", price: "R150" }),
      createShow({
        id: "faf2fd84-a901-4054-b87d-c8d4765024fe",
        date: "2020-03-01T20:00:00+02:00",
        venue: "Old Show",
        hasHappened: true,
      }),
    ]);
    const { container } = render(await ShowsPage(en));
    expect(screen.queryByText(labels.shows.noUpcoming)).not.toBeInTheDocument();
    const [events] = jsonLd(container) as [Record<string, unknown>[]];
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      "@type": "MusicEvent",
      startDate: "2099-06-01T20:00:00+02:00",
      url: `${BASE}/shows`,
      performer: { url: `${BASE}/` },
      offers: { price: "150", priceCurrency: "ZAR", url: "https://tickets.example/x" },
    });
  });

  it("keeps the empty state when there are no shows at all", async () => {
    const { container } = render(await ShowsPage(en));
    expect(container).toHaveTextContent(labels.shows.empty);
    expect(screen.queryByText(labels.shows.noUpcoming)).not.toBeInTheDocument();
  });

  it("does not eager-load the header photo that phones never show", async () => {
    const { container } = render(await ShowsPage(en));
    for (const image of container.querySelectorAll("img")) {
      expect(image).not.toHaveAttribute("loading", "eager");
    }
  });
});

describe("/merch", () => {
  it("has a localized description and its own canonical URL", async () => {
    expect(await merchMetadata(en)).toMatchObject({
      title: labels.merch.title,
      description: labels.merch.introPrefix + labels.merch.introSuffix,
      alternates: {
        canonical: "/merch",
        languages: { en: "/merch", af: "/af/merch", "x-default": "/merch" },
      },
      openGraph: { url: "/merch", locale: "en_US" },
    });
    expect((await merchMetadata(params("af"))).alternates?.canonical).toBe("/af/merch");
    render(await MerchPage(en));
    expect(screen.getByRole("heading", { level: 1, name: labels.merch.title })).toBeVisible();
  });

  it("is a 404 for an unknown language", async () => {
    await expect(MerchPage(params("xx"))).rejects.toThrow();
  });
});

describe("404", () => {
  it("has a bilingual global 404 for URLs outside the public pages", () => {
    const html = renderToStaticMarkup(<GlobalNotFound />);
    expect(html).toMatch(/^<html lang="en"/);
    expect(html).toContain(labels.notFound.title);
    expect(html).toContain(translations.af.notFound.description);
    expect(html).toContain('href="/af"');
  });
});

describe("global error", () => {
  it("replaces a failed root layout with a bilingual, themed page", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("boom")} retry={() => {}} />);
    expect(html).toMatch(/^<html lang="en"/);
    expect(html).toContain(labels.errors.general.description);
    expect(html).toContain(translations.af.errors.general.description);
    expect(html).toContain('href="/af"');
    expect(html).toContain(labels.errors.retry);
  });
});

describe("share image", () => {
  it("is set on every public page with the alt text of app/opengraph-image.alt.txt", async () => {
    const alt = readFileSync(join(process.cwd(), "src/app/opengraph-image.alt.txt"), "utf8");
    expect(SHARE_IMAGE.alt).toBe(alt.trim());
    for (const locale of ["en", "af"]) {
      for (const metadata of [
        await showsMetadata(params(locale)),
        await merchMetadata(params(locale)),
      ]) {
        expect(metadata.openGraph?.images).toEqual([SHARE_IMAGE]);
      }
    }
  });
});

describe("crawler files", () => {
  it("points robots.txt at the sitemap", () => {
    expect(robots().sitemap).toBe(`${BASE}/sitemap.xml`);
  });

  it("lists every public page in both languages without a build-time lastModified", () => {
    const entries = sitemap();
    expect(entries.map((entry) => entry.url)).toEqual([
      BASE,
      `${BASE}/af`,
      `${BASE}/shows`,
      `${BASE}/af/shows`,
      `${BASE}/merch`,
      `${BASE}/af/merch`,
    ]);
    for (const entry of entries) expect(entry).not.toHaveProperty("lastModified");
    expect(entries[3]?.alternates?.languages).toEqual({
      en: `${BASE}/shows`,
      af: `${BASE}/af/shows`,
      "x-default": `${BASE}/shows`,
    });
  });

  it("has a manifest with the paper theme and icons", () => {
    const data = manifest();
    expect(data).toMatchObject({ name: "schmät", start_url: "/", theme_color: "#f1e8d4" });
    expect(data.icons?.map((icon) => icon.src)).toEqual(["/icon.png", "/apple-icon.png"]);
  });
});
