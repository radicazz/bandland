import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import manifest from "../app/manifest";
import MerchPage, { generateMetadata as merchMetadata } from "../app/merch/page";
import NotFound, { generateMetadata as notFoundMetadata } from "../app/not-found";
import robots from "../app/robots";
import ShowsPage, { generateMetadata as showsMetadata } from "../app/shows/page";
import sitemap from "../app/sitemap";
import type { MerchItem, Show } from "@/content/schema";
import { translations } from "@/i18n/translations";

const getShowsMock = vi.hoisted(() => vi.fn<() => Promise<Show[]>>());
const getMerchItemsMock = vi.hoisted(() => vi.fn<() => Promise<MerchItem[]>>());

vi.mock("@/content/shows", () => ({ getShows: getShowsMock }));
vi.mock("@/content/merch", () => ({ getMerchItems: getMerchItemsMock }));

const labels = translations.en;
const BASE = "https://www.schmat.co.za";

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
  it("has a localized description and its own canonical URL", async () => {
    expect(await showsMetadata()).toEqual({
      title: labels.shows.title,
      description: labels.shows.introPrefix + labels.shows.introSuffix,
      alternates: { canonical: "/shows" },
    });
  });

  it("says nothing is upcoming above a past-only list and emits no events", async () => {
    getShowsMock.mockResolvedValue([
      createShow({ date: "2020-03-01T20:00:00+02:00", venue: "Old Show", hasHappened: true }),
    ]);
    const { container } = render(await ShowsPage());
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
    const { container } = render(await ShowsPage());
    expect(screen.queryByText(labels.shows.noUpcoming)).not.toBeInTheDocument();
    const [events] = jsonLd(container) as [Record<string, unknown>[]];
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      "@type": "MusicEvent",
      startDate: "2099-06-01T20:00:00+02:00",
      url: `${BASE}/shows`,
      offers: { price: "150", priceCurrency: "ZAR", url: "https://tickets.example/x" },
    });
  });

  it("keeps the empty state when there are no shows at all", async () => {
    const { container } = render(await ShowsPage());
    expect(container).toHaveTextContent(labels.shows.empty);
    expect(screen.queryByText(labels.shows.noUpcoming)).not.toBeInTheDocument();
  });

  it("does not eager-load the header photo that phones never show", async () => {
    const { container } = render(await ShowsPage());
    for (const image of container.querySelectorAll("img")) {
      expect(image).not.toHaveAttribute("loading", "eager");
    }
  });
});

describe("/merch", () => {
  it("has a localized description and its own canonical URL", async () => {
    expect(await merchMetadata()).toEqual({
      title: labels.merch.title,
      description: labels.merch.introPrefix + labels.merch.introSuffix,
      alternates: { canonical: "/merch" },
    });
    render(await MerchPage());
    expect(screen.getByRole("heading", { level: 1, name: labels.merch.title })).toBeVisible();
  });
});

describe("not found", () => {
  it("renders a themed, translated 404 with a way home", async () => {
    expect(await notFoundMetadata()).toEqual({ title: labels.notFound.title });
    render(await NotFound());
    expect(screen.getByRole("heading", { level: 1, name: labels.notFound.title })).toBeVisible();
    expect(screen.getByText(labels.notFound.description)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.errors.home })).toHaveAttribute("href", "/");
  });
});

describe("crawler files", () => {
  it("points robots.txt at the sitemap", () => {
    expect(robots().sitemap).toBe(`${BASE}/sitemap.xml`);
  });

  it("lists the public pages without a build-time lastModified", () => {
    const entries = sitemap();
    expect(entries.map((entry) => entry.url)).toEqual([BASE, `${BASE}/shows`, `${BASE}/merch`]);
    for (const entry of entries) expect(entry).not.toHaveProperty("lastModified");
  });

  it("has a manifest with the paper theme and icons", () => {
    const data = manifest();
    expect(data).toMatchObject({ name: "schmät", start_url: "/", theme_color: "#f1e8d4" });
    expect(data.icons?.map((icon) => icon.src)).toEqual(["/icon.png", "/apple-icon.png"]);
  });
});
