import { describe, expect, it } from "vitest";

import { getDefaultSettings } from "@/content/settings-defaults";
import { parseStoredMerch, parseStoredSettings, parseStoredShows } from "@/content/stored";

const stamps = {
  createdAt: "2026-01-01T00:00:00+02:00",
  updatedAt: "2026-01-01T00:00:00+02:00",
};

describe("legacy http links", () => {
  it("reads show and merch links as https", () => {
    const shows = parseStoredShows([
      {
        id: "11111111-1111-4111-8111-111111111111",
        date: "2027-01-01T18:00:00+02:00",
        venue: "Venue",
        city: "City",
        ticketUrl: "http://tickets.example/a",
        ...stamps,
      },
    ]);
    expect(shows.valid[0]?.ticketUrl).toBe("https://tickets.example/a");

    const merch = parseStoredMerch([
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Shirt",
        price: "R200",
        href: "http://shop.example/shirt",
        ...stamps,
      },
    ]);
    expect(merch.invalid).toEqual([]);
    expect(merch.valid[0]?.href).toBe("https://shop.example/shirt");
  });

  it("keeps the admin's release and social links", () => {
    const settings = parseStoredSettings({
      ...getDefaultSettings(),
      release: { title: "Song", href: "http://music.example/song" },
      socials: [{ label: "Instagram", href: "http://instagram.com/band" }],
    });
    expect(settings.release.href).toBe("https://music.example/song");
    expect(settings.socials).toEqual([{ label: "Instagram", href: "https://instagram.com/band" }]);
  });
});
