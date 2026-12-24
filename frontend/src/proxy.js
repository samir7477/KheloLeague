import { NextResponse } from "next/server";

const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME ?? "kl_token";

/**
 * Fast redirect for visitors without an auth cookie. Full token
 * verification happens in the backend and in ProtectedRoute.
 */
export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/profile",
    "/profile/:path*",
    "/events/new",
    "/events/new/:path*",
    "/events/:id/edit",
    "/admin",
    "/admin/:path*",
  ],
};
