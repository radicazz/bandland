import { describe, expect, it } from "vitest";
import {
  merchInputSchema,
  merchItemSchema,
  normalizeEmbedUrl,
  showInputSchema,
  showSchema,
} from "./schema";
import { parseStoredMerch, parseStoredShows } from "./stored";

const date = "2027-03-15T18:00:00Z";
const record = { id: "70164137-f515-40b9-be69-d059f433bf21", createdAt: date, updatedAt: date };

describe("published links", () => {
  it("requires HTTPS for ticket and store links on new saves", () => {
    const show = { date, venue: "Mercury Live", city: "Cape Town", hasHappened: false };
    const merch = { name: "Shirt", price: "R200" };
    expect(showInputSchema.safeParse({ ...show, ticketUrl: "https://example.com" }).success).toBe(
      true,
    );
    expect(showInputSchema.safeParse({ ...show, ticketUrl: "http://example.com" }).success).toBe(
      false,
    );
    expect(merchInputSchema.safeParse({ ...merch, href: "ftp://example.com" }).success).toBe(false);
  });

  it("requires HTTPS links in stored records too", () => {
    const show = { ...record, date, venue: "Mercury Live", city: "Cape Town" };
    expect(showSchema.safeParse({ ...show, ticketUrl: "http://example.com" }).success).toBe(false);
    expect(showSchema.safeParse({ ...show, imageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(
      merchItemSchema.safeParse({
        ...record,
        name: "Shirt",
        price: "R200",
        href: "ftp://example.com",
      }).success,
    ).toBe(false);
  });

  it("stores only the manual happened flag, never one derived from the date", () => {
    const pastShow = { ...record, date: "2020-01-01T20:00:00Z", venue: "Old", city: "Cape Town" };
    expect(showSchema.parse(pastShow)).not.toHaveProperty("hasHappened");
    expect(showSchema.parse({ ...pastShow, hasHappened: false }).hasHappened).toBe(false);
  });
});

describe("stored records", () => {
  it("drops legacy non-https optional links so old records still load", () => {
    const { valid, invalid } = parseStoredShows([
      {
        ...record,
        date,
        venue: "Mercury Live",
        city: "Cape Town",
        ticketUrl: "ftp://example.com",
      },
    ]);
    expect(invalid).toEqual([]);
    expect(valid[0]).not.toHaveProperty("ticketUrl");
  });

  it("sets aside records it cannot repair instead of failing the list", () => {
    const bad = { ...record, name: "Shirt", price: "R200", href: "ftp://example.com" };
    const good = { ...record, name: "Hoodie", price: "R400", href: "https://shop.example.com" };
    expect(parseStoredMerch([good, bad])).toEqual({ valid: [good], invalid: [bad] });
  });
});

describe("normalizeEmbedUrl", () => {
  it("turns Spotify share links, including localised ones, into embed links", () => {
    expect(normalizeEmbedUrl("https://open.spotify.com/album/abc?si=1")).toBe(
      "https://open.spotify.com/embed/album/abc?si=1",
    );
    expect(normalizeEmbedUrl("https://open.spotify.com/intl-de/track/abc")).toBe(
      "https://open.spotify.com/embed/track/abc",
    );
    expect(normalizeEmbedUrl("https://open.spotify.com/embed/intl-pt/album/abc")).toBe(
      "https://open.spotify.com/embed/album/abc",
    );
  });
});
