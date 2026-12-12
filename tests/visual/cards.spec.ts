import { expect, test, type Page } from "@playwright/test";

async function openFixture(page: Page, query: string) {
  await page.clock.setFixedTime(new Date("2026-12-12T12:00:00Z"));
  await page.goto(`/?${query}`);
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(100);
}

test("AMS Graphic card, light theme", async ({ page }) => {
  await openFixture(page, "card=ams-graphic&theme=light&width=720");
  await expect(page.locator("#card")).toHaveScreenshot("ams-graphic-light.png");
});

test("AMS Graphic card, dark theme", async ({ page }) => {
  await openFixture(page, "card=ams-graphic&theme=dark&width=720");
  await expect(page.locator("body")).toHaveClass("dark");
  const theme = await page.evaluate(() => ({
    cardBackground: getComputedStyle(document.body).getPropertyValue("--card-background-color").trim(),
    primaryText: getComputedStyle(document.body).getPropertyValue("--primary-text-color").trim(),
  }));
  expect(theme).toEqual({ cardBackground: "#1c1c1c", primaryText: "#e1e1e1" });
  await expect(page.locator("#card")).toHaveScreenshot("ams-graphic-dark.png");
});

test("Print Status card, light theme", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=720");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-light.png");
});

test("Print Status card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=360&printer=printer_x1c");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-narrow.png");
});

test("Print Status H3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=360&printer=printer_h3c");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-h3c-narrow.png");
});

test("Print Status P3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=360&printer=printer_p3c");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-p3c-narrow.png");
});

const amsCards = [
  { card: "ams", label: "AMS" },
  { card: "ams-graphic", label: "AMS Graphic" },
  { card: "ams-gauge", label: "AMS Gauge" },
];

const amsModels = [
  { spools: 1, model: "AMS HT" },
  { spools: 4, model: "AMS 2 Pro" },
  { spools: 7, model: "AMS 3P" },
  { spools: 9, model: "AMS 3H" },
];

const amsOptions = [
  { title: "on", info: "on", labels: "on" },
  { title: "on", info: "on", labels: "off" },
  { title: "on", info: "off", labels: "on" },
  { title: "on", info: "off", labels: "off" },
  { title: "off", info: "on", labels: "on" },
  { title: "off", info: "on", labels: "off" },
  { title: "off", info: "off", labels: "on" },
  { title: "off", info: "off", labels: "off" },
];

for (const amsCard of amsCards) {
  test.describe(amsCard.label, () => {
    for (const amsModel of amsModels) {
      for (const options of amsOptions) {
        const optionLabel = `title-${options.title}-info-${options.info}-labels-${options.labels}`;
        test(`${amsModel.model}, ${amsModel.spools} spools, ${optionLabel}`, async ({ page }) => {
          await openFixture(
            page,
            `card=${amsCard.card}&theme=light&width=720&spools=${amsModel.spools}&title=${options.title}&info=${options.info}&labels=${options.labels}`,
          );
          await expect(page.locator("#card")).toHaveScreenshot(
            `${amsCard.card}-${amsModel.spools}-spools-${optionLabel}.png`,
          );
        });
      }
    }
  });
}
