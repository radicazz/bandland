import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Home, { metadata } from "../app/page";

vi.mock("@/content/settings", async () => {
  const { getDefaultSettings } = await import("@/content/settings-defaults");
  return { getSiteSettings: async () => getDefaultSettings() };
});

vi.mock("@/components/home/HomeZine", () => ({
  HomeZine: function HomeZineMock({ locale }: { locale: string }) {
    return <h1>Zine {locale}</h1>;
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("home", () => {
  it("renders the zine home with the current locale", async () => {
    render(await Home());
    expect(screen.getByRole("heading", { level: 1, name: "Zine en" })).toBeInTheDocument();
  });

  it("describes the band as a MusicGroup and sets the home canonical", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.schmat.co.za");
    const { container } = render(await Home());
    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.textContent ?? "{}") as Record<string, unknown>;
    expect(data).toMatchObject({
      "@type": "MusicGroup",
      name: "schmät",
      url: "https://www.schmat.co.za/",
    });
    expect(data.sameAs).toContain("https://www.instagram.com/schmatorkes/");
    expect(metadata.alternates?.canonical).toBe("/");
  });
});
