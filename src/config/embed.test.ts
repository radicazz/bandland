import { afterEach, describe, expect, it } from "vitest";

import { getSiteBaseUrl } from "@/config/embed";

describe("getSiteBaseUrl", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it("drops trailing slashes so joined paths do not get a double slash", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://example.com/ ";
    expect(getSiteBaseUrl()).toBe("https://example.com");
    expect(`${getSiteBaseUrl()}/sitemap.xml`).toBe("https://example.com/sitemap.xml");
  });
});
