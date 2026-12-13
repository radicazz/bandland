import { describe, expect, it } from "vitest";

import { localePath, splitLocalePath } from "@/i18n/routing";

describe("splitLocalePath", () => {
  it("splits public URLs", () => {
    expect(splitLocalePath("/")).toEqual({ prefix: null, path: "/" });
    expect(splitLocalePath("/shows")).toEqual({ prefix: null, path: "/shows" });
    expect(splitLocalePath("/af")).toEqual({ prefix: "af", path: "/" });
    expect(splitLocalePath("/af/shows/")).toEqual({ prefix: "af", path: "/shows" });
  });

  // Prerendering sees the rewritten internal path; the browser sees the public URL. Both must
  // give the same result, or the header's current-page marker is missing from static HTML.
  it("maps the internal prerender paths to the same result as their public URLs", () => {
    for (const locale of ["en", "af"] as const) {
      for (const path of ["/", "/shows", "/merch"]) {
        const internal = `/public-pages/${locale}${path === "/" ? "" : path}`;
        expect(splitLocalePath(internal)).toEqual(splitLocalePath(localePath(locale, path)));
      }
    }
  });
});
