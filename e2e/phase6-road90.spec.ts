import { expect, test } from "@playwright/test";

test("cookie consent banner saves preference and reopens from footer", async ({
  page,
}) => {
  await page.goto("/");
  const acceptBtn = page.getByRole("button", { name: /Accept all/i });
  await expect(acceptBtn).toBeVisible();
  await acceptBtn.click();
  await expect(acceptBtn).toBeHidden();

  const stored = await page.evaluate(() =>
    window.localStorage.getItem("cricket-insights-consent")
  );
  expect(stored).toBe("all");

  // Reopen via footer button
  await page.getByRole("button", { name: /Cookie settings/i }).click();
  await expect(
    page.getByRole("button", { name: /Essential only/i })
  ).toBeVisible();
});

test("bespoke cricket mark svg renders in header and privacy policy has storage table", async ({
  page,
}) => {
  await page.goto("/privacy");
  await expect(page.locator("header svg").first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Privacy & Cookies Policy/i })
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "cricket-insights-consent", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "_ga / _ga_*", exact: true })
  ).toBeVisible();
});

const HOT_NEWS_SLUGS = [
  "mitchell-marsh-psl-switch-bcci-ban-t20-stats",
  "matheesha-pathirana-mumbai-indians-record-ipl-buy",
  "vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate",
  "harry-brook-psl-offer-ecb-noc-ban-breakdown",
  "travis-head-ipl-workload-exit-psl-interest-stats",
  "marco-jansen-ipl-withdrawal-psl-radar-allround-value",
];

for (const slug of HOT_NEWS_SLUGS) {
  test(`news story renders with verified SQL table: ${slug}`, async ({ page }) => {
    const resp = await page.goto(`/insights/${slug}`);
    expect(resp?.status()).toBe(200);
    await expect(page.getByText(/By Jawad Iqbal/i).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /SQL-Verified Cricsheet Table/i })
    ).toBeVisible();
    await expect(page.locator("table tbody tr").first()).toBeVisible();
  });
}

test("contact page prefills page path for data error report", async ({
  page,
}) => {
  await page.goto("/contact?page=/ipl/players/virat-kohli");
  await expect(
    page.getByRole("heading", { name: /Contact & Data Corrections/i })
  ).toBeVisible();
  const pageInput = page.getByLabel(/Page URL or path/i);
  await expect(pageInput).toHaveValue("/ipl/players/virat-kohli");
});
