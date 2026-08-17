import { NextRequest, NextResponse } from "next/server";

/*
 * Route protection, ported from project_management's
 * src/layouts/AuthGuard.tsx (a client-side route guard that
 * redirected unauthenticated users to /login).
 *
 * This only checks that a session cookie is present - it does
 * NOT hit the database (middleware historically ran on the
 * Edge runtime, and Prisma's node-postgres adapter needs the
 * Node runtime). Full session validation - checking that the
 * session id is real and unexpired - happens in
 * `getCurrentUser()` (lib/auth.ts), which every protected
 * page/API route calls.
 */

const SESSION_COOKIE_NAME = "forma_session";
const PUBLIC_PATHS = ["/login", "/signup"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value
  );
  const isPublicPath = PUBLIC_PATHS.includes(pathname);

  if (!hasSession && !isPublicPath) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && isPublicPath) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - api/auth (needs to be reachable while logged out)
     * - _next/static, _next/image (Next internals)
     * - favicon.ico, public assets
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.svg$|.*\\.png$|.*\\.ico$).*)",
  ],
};
