import { expect, test } from "@playwright/test";

const PRESETS = [
  "Best batter overall in IPL min 20 matches",
  "Virat Kohli vs Jasprit Bumrah in IPL",
  "How does Rohit Sharma perform against left-arm pace in IPL?",
  "Best average of batter in overall PSL who played at least 20 matches",
  "How does Babar Azam play against Shaheen Shah Afridi in last 3 years?",
  "Top 5 bowlers with lowest economy in death overs in IPL min 120 balls",
];

for (const text of PRESETS) {
  test(`preset works: ${text}`, async ({ page }) => {
    await page.goto("/");
    const respPromise = page.waitForResponse(
      (r) => r.url().includes("/api/analyze") && r.request().method() === "POST"
    );
    await page
      .getByRole("list", { name: /Sample scorecard queries:|Try asking:/i })
      .getByRole("button", {
        name: new RegExp(text.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      })
      .click();

    const resp = await respPromise;
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.ok).toBe(true);
    await expect(page.getByText("Invalid request payload")).toHaveCount(0);
    await expect(page.getByText(/Scouting & Matchup Summary/i)).toBeVisible();
  });
}

test("typed question + Enter works and updates URL", async ({ page }) => {
  await page.goto("/");
  const input = page.getByLabel("Your cricket question");
  await input.fill("Virat Kohli vs Jasprit Bumrah in IPL");
  const respPromise = page.waitForResponse(
    (r) => r.url().includes("/api/analyze") && r.request().method() === "POST"
  );
  await input.press("Enter");

  const resp = await respPromise;
  expect(resp.status()).toBe(200);
  const body = await resp.json();
  expect(body.ok).toBe(true);
  await expect(page).toHaveURL(/\?q=Virat/);
  await expect(page.getByText(/Scouting & Matchup Summary/i)).toBeVisible();
});

test("short query shows friendly client validation without server 400", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Your cricket question").fill("ab");
  await page.getByRole("button", { name: /Run query/i }).click();
  await expect(page.locator("#ask-error")).toContainText(
    "at least 3 characters"
  );
});
