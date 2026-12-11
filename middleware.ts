import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight routing only. Full auth (token verification + directory lookup)
 * happens server-side in lib/auth/session.ts, which the protected layouts call.
 * Middleware here just sends the bare root to the app.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // The mock provider-consent screen must not exist outside mock mode.
  if (pathname === "/onboarding/email/mock-consent" && process.env.USE_MOCKS === "false") {
    return new NextResponse("Not found", { status: 404 });
  }

  if (pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/campaigns";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/onboarding/email/mock-consent"],
};
