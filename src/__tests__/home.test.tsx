import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Home, { generateMetadata } from "../app/public-pages/[locale]/page";

vi.mock("@/content/settings", async () => {
  const { getDefaultSettings } = await import("@/content/settings-defaults");
  return { loadSiteSettings: async () => getDefaultSettings() };
});

vi.mock("@/components/home/HomeZine", () => ({
  HomeZine: function HomeZineMock({ locale }: { locale: string }) {
    return <h1>Zine {locale}</h1>;
  },
}));

const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("home", () => {
  it("renders the zine home in the language of its URL", async () => {
    render(await Home(params("af")));
    expect(screen.getByRole("heading", { level: 1, name: "Zine af" })).toBeInTheDocument();
  });

  it("describes the band as a MusicGroup at the home URL of its language", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.schmat.co.za");
    const { container } = render(await Home(params("en")));
    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.textContent ?? "{}") as Record<string, unknown>;
    expect(data).toMatchObject({
      "@type": "MusicGroup",
      name: "schmät",
      url: "https://www.schmat.co.za/",
    });
    expect(data.sameAs).toContain("https://www.instagram.com/schmatorkes/");
    cleanup();

    const af = render(await Home(params("af")));
    const afScript = af.container.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(afScript?.textContent ?? "{}")).toMatchObject({
      url: "https://www.schmat.co.za/af",
    });
  });

  it("gives each language its canonical URL and hreflang alternates", async () => {
    const en = await generateMetadata(params("en"));
    expect(en.alternates).toEqual({
      canonical: "/",
      languages: { en: "/", af: "/af", "x-default": "/" },
    });
    expect(en.openGraph).toMatchObject({
      url: "/",
      locale: "en_US",
      alternateLocale: ["af_ZA"],
      images: [expect.objectContaining({ url: "/opengraph-image.jpg", width: 1200, height: 630 })],
    });

    const af = await generateMetadata(params("af"));
    expect(af.alternates).toEqual({
      canonical: "/af",
      languages: { en: "/", af: "/af", "x-default": "/" },
    });
    expect(af.openGraph).toMatchObject({
      type: "website",
      siteName: "schmät",
      url: "/af",
      locale: "af_ZA",
      alternateLocale: ["en_US"],
    });
  });

  it("is a 404 for an unknown language", async () => {
    await expect(Home(params("xx"))).rejects.toThrow();
    await expect(generateMetadata(params("xx"))).rejects.toThrow();
  });
});
