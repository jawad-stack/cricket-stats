import { expect, test } from "@playwright/test";

test("Phase 4 trust pages & contact API work", async ({ request }) => {
  for (const path of ["/methodology", "/about", "/contact", "/privacy", "/insights"]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('rel="canonical"');
  }

  const methHtml = await (await request.get("/methodology")).text();
  expect(methHtml).toContain('"@type":"Dataset"');
  expect(methHtml).toContain("Cricsheet");

  const badContact = await request.post("/api/public/contact", {
    data: { name: "J", email: "bad", message: "short" },
  });
  expect(badContact.status()).toBe(400);
});
