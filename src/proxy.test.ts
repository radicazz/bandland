// @vitest-environment node
import { NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { describe, expect, it, vi } from "vitest";

// auth(handler) wraps the handler and attaches the session as request.auth; here the
// tests attach it themselves, so the wrapper just returns the handler.
vi.mock("@/auth", () => ({ auth: (handler: unknown) => handler }));

import proxy, { config } from "@/proxy";

type Handler = (request: NextAuthRequest) => Response;

function request(path: string, session: NextAuthRequest["auth"]) {
  const next = new NextRequest(`https://bandland.test${path}`) as NextAuthRequest;
  next.auth = session;
  return (proxy as unknown as Handler)(next);
}

describe("admin proxy", () => {
  it("only runs on admin routes", () => {
    expect(config.matcher).toEqual(["/admin/:path*"]);
  });

  it("always lets the sign-in page through", () => {
    const response = request("/admin", null);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends signed-out visitors to sign in, remembering where they were going", () => {
    const response = request("/admin/shows", null);
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/admin");
    expect(location.searchParams.get("from")).toBe("/admin/shows");
  });

  it("lets a signed-in admin through", () => {
    const response = request("/admin/settings", {
      user: { name: "Admin" },
      expires: "2099-01-01T00:00:00.000Z",
    });
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
