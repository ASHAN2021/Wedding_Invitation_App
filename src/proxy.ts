import { type NextRequest, NextResponse } from "next/server";

/**
 * Optimistic check only: send visitors without a session cookie to the login page.
 * It never touches the database. Real authentication and authorization happen in
 * src/lib/auth/session.ts, inside every page and server action.
 */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/reset-password"];

// Auth.js cookie names (the __Secure- prefix is used on https; large cookies get .0, .1 … chunks).
const SESSION_COOKIE_PREFIXES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  const hasSession = request.cookies
    .getAll()
    .some((c) => SESSION_COOKIE_PREFIXES.some((prefix) => c.name.startsWith(prefix)));
  if (hasSession) return NextResponse.next();

  const login = new URL("/admin/login", request.url);
  login.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin/:path*"],
};
