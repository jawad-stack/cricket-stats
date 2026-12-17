import { expect, test } from "@playwright/test";

test("Phase 5 GEO: llms.txt & SQL-backed data story pages work", async ({
  request,
}) => {
  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(llms.headers()["content-type"]).toContain("text/plain");
  const txt = await llms.text();
  expect(txt).toContain("Cricket Insights Studio");
  expect(txt).toContain("/methodology");
  expect(txt).toContain("Cricsheet");

  for (const slug of [
    "death-over-economy-ipl-leaders",
    "psl-left-arm-pace-scoring-rates",
    "ipl-powerplay-strike-rate-leaders",
  ]) {
    const res = await request.get(`/insights/${slug}`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain("Cricsheet");
  }
});
