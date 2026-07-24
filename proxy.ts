import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Next.js 16 uses proxy.ts (middleware.ts is deprecated). Runs on Node.js.
const SESSION_COOKIE = "gmbv_session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  // Gate the authenticated app area. Deeper authz (org scoping) happens in server code.
  if (pathname.startsWith("/app")) {
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*"],
};
