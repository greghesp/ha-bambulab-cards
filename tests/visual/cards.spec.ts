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

async function openPrintStatusAmsView(page: Page, theme: "light" | "dark", amsStyle: "spool" | "gauge") {
  await openFixture(page, `card=print-status&theme=${theme}&style=simple&width=400&printer=printer_h3c&connected_ams=on&ams_style=${amsStyle}`);
  await page.locator("ha-bambulab-print_status-card").evaluate(async (card: any) => {
    const screen = card.shadowRoot?.querySelector("a1-screen-card") as any;
    if (screen) {
      card.style.cssText = "display:block;width:400px;height:300px";
      screen.style.cssText = "display:block;width:400px;height:300px";
      screen._hass = card._hass;
      screen._deviceEntities = card._deviceEntities;
      screen._device_id = card._device_id;
      screen.hideControls = false;
      screen.showExtraControls = false;
      screen.requestUpdate();
      await screen.updateComplete;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
  });
  await page.locator("ha-bambulab-print_status-card a1-screen-card .ams").first().click();
  await page.waitForTimeout(300);
  if (amsStyle === "gauge") {
    await page.locator("ha-bambulab-print_status-card").evaluate((card: any) => {
      const screen = card.shadowRoot?.querySelector("a1-screen-card") as any;
      const shadow = screen?.shadowRoot;
      const container = shadow?.querySelector(".ams3h3p-container.gauge") as HTMLElement | null;
      const graphic = shadow?.querySelector("bambu-lab-ams3h-graphic") as HTMLElement | null;
      if (container) {
        container.style.width = "400px";
        container.style.height = "220px";
        container.style.minHeight = "220px";
      }
      if (graphic) {
        graphic.style.width = "400px";
        graphic.style.height = "220px";
      }
    });
    await page.waitForTimeout(300);
  }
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
  await openFixture(page, "card=print-status&theme=light&width=400");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-light.png");
});

test("Print Status card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_x1c");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-narrow.png");
});

test("Print Status H3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_h3c");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-h3c-narrow.png");
});

test("Print Status P3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_p3c");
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
          const structure = await page.evaluate(() => {
            const card = document.querySelector("#card > *") as any;
            return {
              subtitle: card?._config?.subtitle,
              showTitle: card?._config?.show_title,
              showInfoBar: card?._config?.show_info_bar,
              showTemperature: card?._config?.show_temperature,
              showHumidity: card?._config?.show_humidity,
              showLabels: card?._config?.show_labels,
              showType: card?._config?.show_type,
              labelMode: card?._config?.label_mode,
            };
          });
          expect(structure.showInfoBar).toBe(options.info === "on");
          expect(Boolean(structure.showLabels ?? structure.showType)).toBe(options.labels === "on");
          expect(Boolean(structure.subtitle)).toBe(options.title === "on");
          const mountedTag = await page.evaluate(() => (document.querySelector("#card > *") as HTMLElement)?.tagName?.toLowerCase());
          const expectedTag = amsCard.card === "ams-gauge"
            ? "ha-bambulab-ams-gauge-card"
            : amsCard.card === "ams-graphic"
              ? "ha-bambulab-ams-graphic-card"
              : "ha-bambulab-ams-card";
          expect(mountedTag).toBe(expectedTag);
          await expect(page.locator("#card")).toHaveScreenshot(
            `${amsCard.card}-${amsModel.spools}-spools-${optionLabel}.png`,
          );
        });
      }
    }
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`Print Status main view, ${theme} theme`, async ({ page }) => {
    await openFixture(page, `card=print-status&theme=${theme}&style=simple&width=400&printer=printer_h3c&connected_ams=on&ams_style=spool`);
    await page.locator("ha-bambulab-print_status-card").evaluate(async (card: any) => {
      const screen = card.shadowRoot?.querySelector("a1-screen-card") as any;
      if (screen) {
        card.style.cssText = "display:block;width:400px;height:300px";
        screen.style.cssText = "display:block;width:400px;height:300px";
        screen._hass = card._hass;
        screen._deviceEntities = card._deviceEntities;
        screen._device_id = card._device_id;
        screen.hideControls = false;
        screen.showExtraControls = false;
        screen.requestUpdate();
        await screen.updateComplete;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
    });
    const structure = await page.evaluate(() => {
      const card = document.querySelector("ha-bambulab-print_status-card") as any;
      const screen = card?.shadowRoot?.querySelector("a1-screen-card") as any;
      const shadow = screen?.shadowRoot;
      const controls = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-control-button") ?? []) as HTMLElement[];
      const controlIcons = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-control-button ha-icon") ?? [])
        .filter((icon: any) => Boolean(icon.shadowRoot?.querySelector("svg"))).length;
      const sensorIcons = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-sensors ha-icon") ?? [])
        .filter((icon: any) => icon.shadowRoot?.querySelector("svg") !== null).length;
      const screenRect = screen?.getBoundingClientRect();
      return {
        width: Math.round(screenRect?.width ?? 0),
        height: Math.round(screenRect?.height ?? 0),
        controls: controls.length,
        controlIcons,
        sensorIcons,
        controlsVisible: controls.length === 5 && controls.every((control) => {
          const rect = control.getBoundingClientRect();
          const style = getComputedStyle(control);
          return rect.width > 0 && rect.height === 48 && style.display !== "none" && style.visibility !== "hidden";
        }),
        sensors: shadow?.querySelectorAll(".sensor").length ?? 0,
        ams: shadow?.querySelectorAll(".ams").length ?? 0,
      };
    });
    expect(structure).toEqual({
      width: 400,
      height: 300,
      controls: 5,
      controlIcons: 5,
      sensorIcons: 5,
      controlsVisible: true,
      sensors: 4,
      ams: 1,
    });
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-main-${theme}.png`);
  });

  test(`Print Status H3C AMS view with spools, ${theme} theme`, async ({ page }) => {
    await openPrintStatusAmsView(page, theme, "spool");
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-h3c-ams-spools-${theme}.png`);
  });

  test(`Print Status H3C AMS view with gauges, ${theme} theme`, async ({ page }) => {
    await openPrintStatusAmsView(page, theme, "gauge");
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-h3c-ams-gauges-${theme}.png`);
  });
}
