import { expect, test } from "@playwright/test";

const MOBILE_PAGES = [
  "/",
  "/ipl",
  "/ipl/players",
  "/ipl/leaderboards/death-overs-economy",
  "/insights/mitchell-marsh-psl-switch-bcci-ban-t20-stats",
  "/contact",
];

test.describe("Mobile (375x812) and Web UI/UX & Accessibility", () => {
  test("no horizontal overflow and accessible mobile drawer navigation across core routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const route of MOBILE_PAGES) {
      await page.goto(route);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflow.scrollWidth,
        `${route} overflowed horizontally (${overflow.scrollWidth} > ${overflow.clientWidth})`
      ).toBeLessThanOrEqual(overflow.clientWidth);
    }

    // Check mobile Menu drawer opens, exposes links, and closes on Escape
    await page.goto("/");
    const menuBtn = page.getByRole("button", { name: /Open navigation menu/i });
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    const drawer = page.locator("#mobile-nav-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: /IPL Players A–Z/i })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("mobile interactive search works smoothly without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const respPromise = page.waitForResponse(
      (r) => r.url().includes("/api/analyze") && r.request().method() === "POST"
    );
    await page.getByLabel("Your cricket question").fill("Virat Kohli vs Jasprit Bumrah in IPL");
    await page.getByRole("button", { name: /Run query/i }).click();

    const resp = await respPromise;
    expect(resp.status()).toBe(200);
    await expect(page.getByText(/Scouting & Matchup Summary/i)).toBeVisible();
    await expect(page.getByText(/Total Runs/i)).toBeVisible();

    const overflowAfter = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflowAfter.scrollWidth).toBeLessThanOrEqual(overflowAfter.clientWidth);
  });

  test("instant player directory filter narrows A-Z list cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/ipl/players");

    const filterInput = page.getByLabel(/Filter IPL players by name/i);
    await expect(filterInput).toBeVisible();
    await filterInput.fill("Virat Kohli");

    await expect(
      page.getByRole("link", { name: /Virat Kohli/i }).first()
    ).toBeVisible();
    await expect(page.getByText(/Showing 1 of /i)).toBeVisible();

    await page.getByRole("button", { name: /Clear player filter/i }).click();
    await expect(filterInput).toHaveValue("");
  });

  test("desktop skip link and slash shortcut work cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const skipLink = page.getByRole("link", { name: /Skip to main content/i });
    await expect(skipLink).toHaveAttribute("href", "#main-content");

    // Press '/' outside an input to focus the cricket question search box
    await page.locator("h1").click();
    await page.keyboard.press("/");
    await expect(page.getByLabel("Your cricket question")).toBeFocused();
  });
});
