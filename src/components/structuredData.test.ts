import { describe, expect, it } from "vitest";

import {
  buildMusicEventJsonLd,
  buildMusicGroupJsonLd,
  parseZarPrice,
  serializeJsonLd,
  toSastIso,
} from "./structuredData";

const BASE = "https://www.schmat.co.za";

const show = {
  date: "2099-06-01T20:00:00+02:00",
  venue: "Mercury Live",
  city: "Cape Town",
};

describe("parseZarPrice", () => {
  it.each([
    ["R150", "150"],
    ["R 150", "150"],
    ["r150.00", "150"],
    ["R80,50", "80.50"],
    ["R1 200", "1200"],
    ["ZAR 95", "95"],
  ])("reads %s as %s", (input, expected) => {
    expect(parseZarPrice(input)).toBe(expected);
  });

  it.each(["150", "Free", "R100 - R150", "R150 at the door", "$20", "R1,200", ""])(
    "leaves %s out",
    (input) => {
      expect(parseZarPrice(input)).toBeUndefined();
    },
  );
});

describe("buildMusicGroupJsonLd", () => {
  it("describes the band with https socials as sameAs", () => {
    const data = buildMusicGroupJsonLd(
      BASE,
      [
        { label: "Instagram", href: "https://www.instagram.com/schmatorkes/" },
        { label: "Spotify", href: "http://open.spotify.com/artist/x" },
      ],
      "Music from schmät.",
    );
    expect(data).toMatchObject({
      "@context": "https://schema.org",
      "@type": "MusicGroup",
      name: "schmät",
      url: `${BASE}/`,
      logo: `${BASE}/icon.png`,
      sameAs: ["https://www.instagram.com/schmatorkes/"],
    });
  });

  it("leaves sameAs out without socials", () => {
    expect(buildMusicGroupJsonLd(BASE, [], "x")).not.toHaveProperty("sameAs");
  });
});

describe("buildMusicEventJsonLd", () => {
  it("uses the offset start date, venue, city and performer", () => {
    const data = buildMusicEventJsonLd(BASE, show);
    expect(data).toMatchObject({
      "@type": "MusicEvent",
      name: "schmät @ Mercury Live",
      startDate: "2099-06-01T20:00:00+02:00",
      eventStatus: "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: "Mercury Live",
        address: { "@type": "PostalAddress", addressLocality: "Cape Town" },
      },
      performer: { "@type": "MusicGroup", name: "schmät" },
    });
    expect(data).not.toHaveProperty("offers");
  });

  it("adds an offer only from a real ticket link or a clear rand price", () => {
    expect(
      buildMusicEventJsonLd(BASE, {
        ...show,
        ticketUrl: "https://tickets.example/x",
        price: "R150",
      }).offers,
    ).toEqual({
      "@type": "Offer",
      url: "https://tickets.example/x",
      price: "150",
      priceCurrency: "ZAR",
    });
    expect(
      buildMusicEventJsonLd(BASE, { ...show, ticketUrl: "https://t.example/", price: "TBA" })
        .offers,
    ).toEqual({ "@type": "Offer", url: "https://t.example/" });
    expect(buildMusicEventJsonLd(BASE, { ...show, price: "Free entry" })).not.toHaveProperty(
      "offers",
    );
  });

  it("splits online and door prices into separate offers", () => {
    const data = buildMusicEventJsonLd(BASE, {
      ...show,
      ticketUrl: "https://t.example/",
      priceOnline: "R120",
      priceDoor: "R150",
    });
    expect(data.offers).toEqual([
      { "@type": "Offer", url: "https://t.example/", price: "120", priceCurrency: "ZAR" },
      { "@type": "Offer", price: "150", priceCurrency: "ZAR" },
    ]);
  });
});

describe("toSastIso", () => {
  it("states every start time in South African time with its offset", () => {
    expect(toSastIso("2027-07-24T18:30:00.000Z")).toBe("2027-07-24T20:30:00+02:00");
    expect(toSastIso("2027-07-24T20:30:00+02:00")).toBe("2027-07-24T20:30:00+02:00");
    expect(toSastIso("2027-12-31T23:30:00+02:00")).toBe("2027-12-31T23:30:00+02:00");
    expect(buildMusicEventJsonLd(BASE, { ...show, date: "2027-07-24T18:30:00Z" }).startDate).toBe(
      "2027-07-24T20:30:00+02:00",
    );
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so a venue name cannot close the script tag", () => {
    const json = serializeJsonLd(
      buildMusicEventJsonLd(BASE, { ...show, venue: "</script><script>alert(1)</script>" }),
    );
    expect(json).not.toContain("<");
    expect(JSON.parse(json).location.name).toBe("</script><script>alert(1)</script>");
  });
});
