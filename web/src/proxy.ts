import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { getIronSession } from "iron-session";
import { routing } from "./i18n/routing";
import {
  sessionOptions,
  sessionSecretInsecure,
  type AdminSessionData,
} from "./server/auth/session-options";
import { isSameOriginRequest } from "./server/security/request";

const intlMiddleware = createMiddleware(routing);

function isAdminPage(pathname: string) {
  return /^\/(uz|ru)\/admin(\/|$)/.test(pathname);
}

function isAdminLoginPage(pathname: string) {
  return /^\/(uz|ru)\/admin\/login\/?$/.test(pathname);
}

function isHttps(req: NextRequest) {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return proto === "https" || req.nextUrl.protocol === "https:";
}

/**
 * Content-Security-Policy with a per-request nonce for scripts. Styles keep
 * 'unsafe-inline': the origin pages use inline style attributes for layout, and
 * a nonce would disable them. Inline scripts are never allowed without the nonce.
 */
function buildCsp(nonce: string, req: NextRequest) {
  const dev = process.env.NODE_ENV !== "production";
  const parts = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://static.tildacdn.com https://thb.tildacdn.com https://neo.tildacdn.com",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];
  if (!dev && isHttps(req)) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

function withSecurity(req: NextRequest, res: NextResponse, privateArea: boolean) {
  if (isHttps(req)) {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (privateArea) {
    res.headers.set("Cache-Control", "no-store, private");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    const adminApi = pathname.startsWith("/api/admin");
    if (!isSameOriginRequest(req)) {
      return withSecurity(
        req,
        NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 }),
        adminApi,
      );
    }
    return withSecurity(req, NextResponse.next(), adminApi);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, req);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const nonceReq = new NextRequest(req, { headers: requestHeaders });

  const adminPage = isAdminPage(pathname);
  if (adminPage && !isAdminLoginPage(pathname)) {
    const res = NextResponse.next();
    const session = await getIronSession<AdminSessionData>(req, res, sessionOptions);
    if (sessionSecretInsecure || !session.isLoggedIn) {
      const locale = pathname.startsWith("/ru") ? "ru" : "uz";
      const loginUrl = new URL(`/${locale}/admin/login`, req.url);
      loginUrl.searchParams.set("next", pathname);
      const redirect = withSecurity(req, NextResponse.redirect(loginUrl), true);
      redirect.headers.set("Content-Security-Policy", csp);
      return redirect;
    }
  }

  const response = intlMiddleware(nonceReq);
  response.headers.set("Content-Security-Policy", csp);
  if (adminPage) {
    response.headers.set("x-np-admin", "1");
  }
  return withSecurity(req, response, adminPage);
}

export const config = {
  matcher: [
    "/",
    "/api/:path*",
    "/(uz|ru)/:path*",
    "/((?!api|_next|_vercel|.*\\..*).*)",
  ],
};
