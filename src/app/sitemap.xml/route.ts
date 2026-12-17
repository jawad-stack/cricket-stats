import { getSitemapManifest } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const revalidate = 86400;

export async function GET() {
  const files = await getSitemapManifest();

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${files
  .map((f) => `  <sitemap><loc>${site.url}/sitemaps/${f}.xml</loc></sitemap>`)
  .join("\n")}
</sitemapindex>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
