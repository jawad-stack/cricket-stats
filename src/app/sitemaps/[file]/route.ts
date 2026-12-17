import { site } from "@/lib/site";

export const revalidate = 86400;

const STATIC_PATHS = [
  "",
  "/ipl",
  "/psl",
  "/ipl/players",
  "/psl/players",
  "/ipl/leaderboards",
  "/psl/leaderboards",
  "/methodology",
  "/about",
  "/contact",
  "/privacy",
  "/insights",
];

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  const name = file.replace(/\.xml$/, "");

  if (name !== "static") {
    return new Response("Not found", { status: 404 });
  }

  const urls = STATIC_PATHS.map((path) => ({
    loc: `${site.url}${path}`,
    lastmod: site.dataThrough,
  }));

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
