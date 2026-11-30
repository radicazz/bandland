import type { NextAuthRequest } from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { auth } from "@/auth";
/** Admin routes keep the existing sign-in gate. Only they touch the session. */
const adminProxy = auth((request: NextAuthRequest) => {
  if (request.nextUrl.pathname === "/admin") {
    return NextResponse.next();
  }

  if (!request.auth?.user) {
    const redirectUrl = new URL("/admin", request.nextUrl);
    redirectUrl.searchParams.set("from", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
});

type Proxy = (
  request: NextRequest,
  event: NextFetchEvent,
) => NextResponse | Response | Promise<Response | undefined>;

// Auth.js types the wrapped handler as a route handler, but also supports the Proxy signature.
export default adminProxy as unknown as Proxy;

export const config = { matcher: ["/admin/:path*"] };
