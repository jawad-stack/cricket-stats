import { expect, test } from "@playwright/test";

test("Phase 3 programmatic stats pages, 404 guardrails, sitemap & /api/analyze consistency", async ({
  request,
}) => {
  const matchupRes = await request.get("/ipl/matchups/virat-kohli-vs-jasprit-bumrah");
  expect(matchupRes.status()).toBe(200);
  const html = (await matchupRes.text()).replace(/<!--\s*-->/g, "");
  expect(html).toMatch(/<h1[^>]*>Virat Kohli vs Jasprit Bumrah in the IPL<\/h1>/);
  expect(html).toContain('rel="canonical"');
  expect(html).toContain("/ipl/matchups/virat-kohli-vs-jasprit-bumrah");

  // Single-direction + unknown slug guardrails -> real 404
  const reversed = await request.get("/ipl/matchups/jasprit-bumrah-vs-virat-kohli");
  expect(reversed.status()).toBe(404);
  const unknown = await request.get("/ipl/matchups/nobody-vs-someone");
  expect(unknown.status()).toBe(404);

  // Player profile, vs-type, leaderboard, league hub
  expect((await request.get("/ipl")).status()).toBe(200);
  expect((await request.get("/psl")).status()).toBe(200);
  expect((await request.get("/ipl/players")).status()).toBe(200);
  expect((await request.get("/ipl/players/virat-kohli")).status()).toBe(200);
  expect((await request.get("/ipl/players/virat-kohli/vs/left-arm-spin")).status()).toBe(200);
  expect((await request.get("/ipl/leaderboards/death-overs-economy")).status()).toBe(200);
  expect((await request.get("/psl/leaderboards/best-average")).status()).toBe(200);

  // Sitemap contains > 0 matchup URLs
  const sm = await request.get("/sitemaps/ipl-matchups-0.xml");
  expect(sm.status()).toBe(200);
  const smText = await sm.text();
  expect((smText.match(/<url>/g) ?? []).length).toBeGreaterThan(100);

  // Consistency check: /api/analyze numbers == matchup page HTML numbers
  const apiRes = await request.post("/api/analyze", {
    data: { query: "Virat Kohli vs Jasprit Bumrah in IPL" },
  });
  expect(apiRes.status()).toBe(200);
  const body = await apiRes.json();
  expect(body.ok).toBe(true);
  expect(body.canonicalPath).toBe("/ipl/matchups/virat-kohli-vs-jasprit-bumrah");
  expect(html).toContain(String(body.data.summary.runs));
  expect(html).toContain(String(body.data.summary.ballsFaced));
  expect(html).toContain(String(body.data.summary.dismissals));
});
