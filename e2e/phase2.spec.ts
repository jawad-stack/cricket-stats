import { expect, test } from "@playwright/test";

test("Phase 2 SEO foundation: robots, sitemaps, headers, OG, JSON-LD, noindex on ?q=", async ({
  request,
  page,
}) => {
  const robotsRes = await request.get("/robots.txt");
  expect(robotsRes.status()).toBe(200);
  const robotsTxt = await robotsRes.text();
  if (process.env.EXPECT_INDEXABLE === "true") {
    expect(robotsTxt).toContain("Sitemap:");
  } else {
    expect(robotsTxt).toContain("User-Agent: *");
  }

  const smRes = await request.get("/sitemap.xml");
  expect(smRes.status()).toBe(200);
  const smXml = await smRes.text();
  expect(smXml).toContain("<sitemapindex");
  expect(smXml).toContain("/sitemaps/static.xml");

  const staticSmRes = await request.get("/sitemaps/static.xml");
  expect(staticSmRes.status()).toBe(200);
  const staticSmXml = await staticSmRes.text();
  expect(staticSmXml).toContain("<urlset");

  const ogRes = await request.get("/opengraph-image");
  expect(ogRes.status()).toBe(200);
  expect(ogRes.headers()["content-type"]).toContain("image/png");

  const homeRes = await request.get("/");
  expect(homeRes.status()).toBe(200);
  const headers = homeRes.headers();
  expect(headers["content-security-policy"]).toBeTruthy();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");

  const homeHtml = await homeRes.text();
  expect((homeHtml.match(/application\/ld\+json/g) ?? []).length).toBeGreaterThanOrEqual(1);
  expect(homeHtml).toContain('property="og:image"');
  expect(homeHtml).toContain('rel="canonical"');
  expect(homeHtml).toContain("Cricsheet");
  expect(homeHtml.toLowerCase()).not.toContain("official");

  const qRes = await request.get("/?q=test");
  expect(qRes.status()).toBe(200);
  const qHtml = await qRes.text();
  expect(qHtml.toLowerCase()).toContain("noindex");

  await page.goto("/");
  await expect(page.getByRole("radiogroup", { name: "Theme" })).toBeVisible();
});
