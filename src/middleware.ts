import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0];
  const canonicalHost = process.env.CANONICAL_HOST?.trim();
  const { pathname, search } = req.nextUrl;

  if (
    canonicalHost &&
    !canonicalHost.endsWith(".vercel.app") &&
    process.env.VERCEL_ENV === "production" &&
    host.endsWith(".vercel.app")
  ) {
    return NextResponse.redirect(
      `https://${canonicalHost}${pathname}${search}`,
      301
    );
  }

  const res = NextResponse.next();
  if (
    pathname.startsWith("/api") ||
    (canonicalHost && host && host !== canonicalHost)
  ) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon|icon.png|apple-icon|apple-icon.png|opengraph-image|robots.txt|sitemap.xml|sitemaps|llms.txt|googlee3158dbc6b81d8e3.html).*)",
  ],
};
