import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight routing only. Full auth (token verification + directory lookup)
 * happens server-side in lib/auth/session.ts, which the protected layouts call.
 * Middleware here just sends the bare root to the app.
 */
export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/campaigns";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
