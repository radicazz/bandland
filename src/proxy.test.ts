// @vitest-environment node
import { NextRequest, type NextFetchEvent, type NextResponse } from "next/server";
import { isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import type { NextAuthRequest } from "next-auth";
import { describe, expect, it, vi } from "vitest";

// auth(handler) wraps the handler and attaches the session as request.auth; here the
// tests attach it themselves, so the wrapper just returns the handler.
vi.mock("@/auth", () => ({ auth: (handler: unknown) => handler }));

import proxy, { config } from "@/proxy";

const ORIGIN = "https://bandland.test";

function request(
  path: string,
  { session = null, cookie }: { session?: NextAuthRequest["auth"]; cookie?: string } = {},
) {
  const next = new NextRequest(`${ORIGIN}${path}`, {
    headers: cookie ? { cookie: `bandland-locale=${cookie}` } : {},
  }) as NextAuthRequest;
  next.auth = session;
  // The mocked auth() wrapper is synchronous, so every response here is immediate.
  return proxy(next, {} as NextFetchEvent) as NextResponse;
}

const matches = (path: string) => unstable_doesMiddlewareMatch({ config, url: `${ORIGIN}${path}` });

describe("proxy matcher", () => {
  it.each(["/admin", "/admin/shows", "/admin/settings"])("runs on the admin path %s", (path) => {
    expect(matches(path)).toBe(true);
  });

  it.each([
    "/",
    "/shows",
    "/merch",
    "/af",
    "/af/shows",
    "/af/merch",
    "/en/merch",
    "/api/auth/session",
    "/api/blob/upload",
    "/_next/static/chunks/main.js",
    "/_next/image",
    "/_vercel/insights/script.js",
    "/photos/02-guitarist-wide.webp",
    "/audio/engel-uit-die-hemel.mp3",
    "/favicon.ico",
    "/icon.png",
    "/apple-icon.png",
    "/manifest.webmanifest",
    "/sitemap.xml",
    "/robots.txt",
    "/opengraph-image.jpg",
    "/opengraph-image.alt.txt",
  ])("never runs on %s", (path) => {
    expect(matches(path)).toBe(false);
  });
});

describe("admin proxy", () => {
  it("always lets the sign-in page through without a rewrite", () => {
    const response = request("/admin", { cookie: "af" });
    expect(response.headers.get("location")).toBeNull();
    expect(isRewrite(response)).toBe(false);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends signed-out visitors to sign in, remembering where they were going", () => {
    const response = request("/admin/shows");
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/admin");
    expect(location.searchParams.get("from")).toBe("/admin/shows");
  });

  it("lets a signed-in admin through without a rewrite", () => {
    const response = request("/admin/settings", {
      cookie: "af",
      session: { user: { name: "Admin" }, expires: "2099-01-01T00:00:00.000Z" },
    });
    expect(response.headers.get("location")).toBeNull();
    expect(isRewrite(response)).toBe(false);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
