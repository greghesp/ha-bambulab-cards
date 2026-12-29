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

async function openPrintStatusMainView(page: Page, theme: "light" | "dark", options = "") {
  await openFixture(page, `card=print-status&theme=${theme}&style=simple&width=400&printer=printer_h3c&connected_ams=on&ams_style=spool${options}`);
}

async function openPrintStatusVideo(page: Page, theme: "light" | "dark", picture = "1280x720") {
  await openPrintStatusMainView(page, theme, `&camera=${picture}`);
  await clickVideoButton(page, ".video-toggle-button");
  // The card picks up the picture's shape on the first update after it has loaded
  await expect(page.locator("a1-screen-card ha-camera-stream video")).not.toHaveJSProperty("videoWidth", 0);
  await page.evaluate(() => (window as any).updateHass());
}

async function clickVideoButton(page: Page, button: string) {
  await page.locator(`a1-screen-card ${button}`).click();
  // Keep hover styles out of the screenshots
  await page.mouse.move(0, 0);
}

async function openPrintStatusAmsView(page: Page, theme: "light" | "dark", amsStyle: "spool" | "gauge") {
  await openFixture(page, `card=print-status&theme=${theme}&style=simple&width=400&printer=printer_h3c&connected_ams=on&ams_style=${amsStyle}`);
  await page.locator("ha-bambulab-print_status-card a1-screen-card .ams").first().click();
  await page.waitForTimeout(300);
}

test("AMS Graphic card, light theme", async ({ page }) => {
  await openFixture(page, "card=ams-graphic&theme=light&width=720");
  await expect(page.locator("#card")).toHaveScreenshot("ams-graphic-light.png");
});

test("Print History popup at full width", async ({ page }) => {
  await openFixture(page, "card=ams-graphic&theme=light&width=720&print_history=on");
  const popup = page.locator(".print-history-popup");
  await expect(popup).toBeVisible();
  await expect(popup.locator(".print-history-card")).toHaveCount(2);
  await expect(page.locator("body")).toHaveScreenshot("print-history-popup-wide.png");
});

test("Print History popup at phone width", async ({ page }) => {
  await openFixture(page, "card=ams-graphic&theme=light&width=720&print_history=on");
  const popup = page.locator(".print-history-popup");
  await expect(popup).toBeVisible();

  // Phone width constrains the popup well below its 800px natural width
  const controls = popup.locator(".print-history-controls");
  await popup.evaluate((el) => (el.style.width = "360px"));
  await expect
    .poll(async () => controls.evaluate((el) => getComputedStyle(el).display))
    .toBe("grid");

  // Left column: combo box above search box, left aligned. Right column: size text above button, right aligned.
  const combo = (await popup.locator(".printer-filter").boundingBox())!;
  const search = (await popup.locator(".print-history-search").boundingBox())!;
  const size = (await popup.locator(".print-history-cache-size > span").boundingBox())!;
  const button = (await popup.locator(".print-history-clear-btn").boundingBox())!;
  expect(search.y).toBeGreaterThan(combo.y);
  const cacheSize = (await popup.locator(".print-history-cache-size").boundingBox())!;
  expect(Math.abs(button.x + button.width - (cacheSize.x + cacheSize.width))).toBeLessThanOrEqual(1);

  await expect(page.locator("body")).toHaveScreenshot("print-history-popup-narrow.png");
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
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_x1c&connected_ams=on");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-light.png");
});

test("Print Status card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_x1c&connected_ams=on");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x1c-narrow.png");
});

test("Print Status H3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_h3c&connected_ams=on");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-h3c-narrow.png");
});


test("Print Status P3C card in a narrow column", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_p3c&connected_ams=on");
  await expect(page.locator("#card")).toHaveScreenshot("print-status-p3c-narrow.png");
});

// Collects the entity of every more-info dialog the cards ask Home Assistant to open
async function recordMoreInfo(page: Page) {
  await page.evaluate(() => {
    (window as any).moreInfo = [];
    window.addEventListener("hass-more-info", (ev: any) => (window as any).moreInfo.push(ev.detail.entityId));
  });
  return async () => {
    const opened = await page.evaluate(() => (window as any).moreInfo.splice(0));
    return opened;
  };
}

test("Print Status X2D card shows and controls both aux fans", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&width=400&printer=printer_x2d&connected_ams=on");
  const card = page.locator("ha-bambulab-print_status-card");
  const leftFan = card.locator("#left_aux_fan_speed");
  const rightFan = card.locator("#right_aux_fan_speed");
  await expect(leftFan).toHaveText("30%");
  await expect(rightFan).toHaveText("70%");

  // The left fan sits on the left of the picture and the right fan mirrors it on the right
  const leftBox = (await leftFan.boundingBox())!;
  const rightBox = (await rightFan.boundingBox())!;
  expect(leftBox.x + leftBox.width).toBeLessThan(rightBox.x);
  expect(Math.abs(leftBox.y - rightBox.y)).toBeLessThan(2);

  const opened = await recordMoreInfo(page);
  await leftFan.click();
  expect(await opened()).toEqual(["fan.panda_x2d_left_aux_fan"]);
  await rightFan.click();
  expect(await opened()).toEqual(["fan.panda_x2d_right_aux_fan"]);

  await page.mouse.move(0, 0);
  await expect(page.locator("#card")).toHaveScreenshot("print-status-x2d-narrow.png");
});

test("Print Status simple X2D card controls each aux fan from its own side", async ({ page }) => {
  await openFixture(page, "card=print-status&theme=light&style=simple&width=400&printer=printer_x2d&connected_ams=on");
  const screen = page.locator("ha-bambulab-print_status-card a1-screen-card");
  const auxFan = screen.locator(".sensor").filter({ hasText: "30%/70%" });
  await expect(auxFan).toHaveCount(1);

  const opened = await recordMoreInfo(page);
  await auxFan.locator('ha-icon[icon="mdi:chevron-left"]').click();
  expect(await opened()).toEqual(["fan.panda_x2d_left_aux_fan"]);
  await auxFan.locator('ha-icon[icon="mdi:chevron-right"]').click();
  expect(await opened()).toEqual(["fan.panda_x2d_right_aux_fan"]);

  // The percentages are shown as Left%/Right% and each opens its own fan
  await expect(auxFan.locator(".sensor-value")).toHaveText("30%/70%");
  await auxFan.locator(".aux-fan-left").click();
  expect(await opened()).toEqual(["fan.panda_x2d_left_aux_fan"]);
  await auxFan.locator(".aux-fan-right").click();
  expect(await opened()).toEqual(["fan.panda_x2d_right_aux_fan"]);

  // Anywhere else on the tile opens a single fan, never both
  await auxFan.locator('ha-icon[icon="mdi:fan"]').click();
  expect(await opened()).toHaveLength(1);
});

test("Print Status simple card with one aux fan still opens that fan", async ({ page }) => {
  // The X1C fixture has only a left aux fan, so the tile shows a single percentage
  await openFixture(page, "card=print-status&theme=light&style=simple&width=400&printer=printer_x1c&connected_ams=on");
  const auxFan = page.locator("ha-bambulab-print_status-card a1-screen-card .sensor").filter({ hasText: /^\s*30%\s*$/ });
  const opened = await recordMoreInfo(page);
  await auxFan.click();
  expect(await opened()).toEqual(["fan.panda_x1c_left_aux_fan"]);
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

for (const { spools, model } of amsModels) {
  test(`AMS Gauge, ${model} keeps unchanged gauges across hass updates`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openFixture(page, `card=ams-gauge&spools=${spools}`);
    const gauges = page.locator(".spool-gauge");
    await expect(gauges).toHaveCount(spools);
    const ids = await gauges.locator("[id]").evaluateAll((defs) => defs.map((def) => def.id));
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    await expect(gauges.locator("animateTransform")).toHaveCount(0);
    await expect(gauges.locator("mask")).toHaveCount(0);
    if (spools === 1 || spools === 4) {
      const spin = gauges.locator(".spool-gauge-spin");
      await expect(spin).toHaveCount(1);
      const running = await spin.evaluate((el) =>
        el.getAnimations().some((animation) => animation.playState === "running")
      );
      expect(running).toBe(true);
    }
    const retained = await gauges.evaluateAll(async (nodes) => {
      await (window as any).updateHass();
      await new Promise(requestAnimationFrame);
      return nodes.every((node) => node.isConnected);
    });
    expect(retained).toBe(true);

    // A real change must still reach the SVG, including the shared 3H/3P drawing.
    await page.locator("#card > *").evaluate((card: any) => {
      const hass = card._hass;
      const id = "sensor.ams_fixture_tray_1";
      const tray = hass.states[id];
      const updated = { ...tray, attributes: { ...tray.attributes, remain: 51 } };
      card.hass = { ...hass, states: { ...hass.states, [id]: updated } };
    });
    await expect(gauges.first()).toContainText("51%");
  });
}

test("AMS Gauge stops and hides the active spin under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFixture(page, "card=ams-gauge&spools=4");
  const active = page.locator(".spool-gauge-active");
  await expect(active).toHaveCount(1);
  await expect(active).toBeHidden();
  const running = await page
    .locator(".spool-gauge-spin")
    .evaluate((el) => el.getAnimations().some((animation) => animation.playState === "running"));
  expect(running).toBe(false);
});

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
  for (const amsModel of amsModels.filter((model) => model.spools > 1)) {
      test(`${amsCard.label}, ${amsModel.spools} spools, empty labels`, async ({ page }) => {
        await openFixture(
          page,
          `card=${amsCard.card}&theme=light&width=720&spools=${amsModel.spools}&title=on&info=on&labels=on&empty_labels=on`,
        );
        const emptyLabels = await page.locator("#card").evaluate((card) => {
          const host = card.firstElementChild as any;
          const root = host?.shadowRoot;
          if (host?.tagName.toLowerCase() === "ha-bambulab-ams-card") {
            const vectorCard = root?.querySelector("vector-ams-card");
            return [...(vectorCard?.shadowRoot?.querySelectorAll("ha-bambulab-ams-spools, ha-bambulab-vector-ams") ?? [])]
              .flatMap((component: any) => [...(component.shadowRoot?.querySelectorAll("ha-bambulab-spool") ?? [])])
              .map((spool: any) => spool.shadowRoot?.querySelector(".ha-bambulab-spool-info")?.textContent?.trim())
              .filter((label) => label === "Empty");
          }
          const gauges = root?.querySelector("ha-bambulab-ams-gauges");
          if (gauges) {
            return [...(gauges.shadowRoot?.querySelectorAll(".gauge-label") ?? [])]
              .map((label) => label.textContent?.trim())
              .filter((label) => label === "Empty");
          }
          const graphic = root?.querySelector("bambu-lab-ams3h-graphic");
          const graphicRoot = graphic?.shadowRoot ?? root;
          return [...(graphicRoot?.querySelectorAll(".slot-label, .chip-text, .spool-label, text") ?? [])]
            .map((label) => label.textContent?.trim())
            .filter((label) => label === "Empty");
        });
        expect(emptyLabels).toEqual(["Empty"]);
        await expect(page.locator("#card")).toHaveScreenshot(
          `${amsCard.card}-${amsModel.spools}-spools-empty-labels.png`,
        );
      });
    }

  for (const trayState of ["empty", "unknown"] as const) {
    test(`${amsCard.label}, 1 spool, ${trayState}`, async ({ page }) => {
      await openFixture(
        page,
        `card=${amsCard.card}&theme=light&width=720&spools=1&tray_state=${trayState}&title=on&info=on&labels=on`,
      );
      await expect(page.locator("#card")).toHaveScreenshot(
        `${amsCard.card}-1-spool-${trayState}.png`,
      );
    });
  }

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
            const states = card?._hass?.states ?? {};
            const zoneStates = Object.values(states)
              .filter((state: any) => state.entity_id.startsWith("sensor.ams_fixture_zone_"));
            const trays = Object.values(states)
              .filter((state: any) => state.entity_id.startsWith("sensor.ams_fixture_tray_"))
              .map((state: any) => ({
                slot: state.attributes.slot,
                empty: state.attributes.empty,
                unknown: state.attributes.unknown,
                color: state.attributes.color,
                name: state.attributes.name,
                type: state.attributes.type,
              }));
            const vectorCard = card?.shadowRoot?.querySelector("vector-ams-card");
            const spoolHosts = [...(vectorCard?.shadowRoot?.querySelectorAll("ha-bambulab-ams-spools, ha-bambulab-vector-ams") ?? [])]
              .flatMap((host: any) => [...(host.shadowRoot?.querySelectorAll("ha-bambulab-spool") ?? [])]);
            const spoolLabels = spoolHosts.map((spool: any) => {
              const label = spool.shadowRoot?.querySelector(".ha-bambulab-spool-info");
              return {
                slot: states[spool.entity_id]?.attributes?.slot,
                label: label?.textContent?.trim(),
                labelHidden: label?.classList.contains("hidden") ?? false,
                height: spool.getBoundingClientRect().height,
              };
            });
            return {
              subtitle: card?._config?.subtitle,
              showTitle: card?._config?.show_title,
              showInfoBar: card?._config?.show_info_bar,
              showTemperature: card?._config?.show_temperature,
              showHumidity: card?._config?.show_humidity,
              showLabels: card?._config?.show_labels,
              showType: card?._config?.show_type,
              labelMode: card?._config?.label_mode,
              trays,
              spoolLabels,
              zones: zoneStates.map((state: any) => ({
                zone: state.attributes.zone,
                slots: state.attributes.slots,
              })),
            };
          });
          expect(structure.showInfoBar).toBe(options.info === "on");
          expect(Boolean(structure.showLabels ?? structure.showType)).toBe(options.labels === "on");
          expect(Boolean(structure.subtitle)).toBe(options.title === "on");
          if (amsCard.card === "ams") {
            if (options.labels === "on" && amsModel.spools > 1) {
              const emptySpool = structure.spoolLabels.find((spool) => spool.slot === (amsModel.spools === 9 ? 6 : 2));
              expect(emptySpool?.label).toBe("");
              expect(emptySpool?.labelHidden).toBe(true);
              expect(emptySpool?.height).toBeGreaterThan(0);
              expect(emptySpool?.height).toBe(structure.spoolLabels.find((spool) => spool.slot === 1)?.height);
              expect(structure.spoolLabels.find((spool) => spool.slot === 3)?.label).toBe("?");
            } else if (options.labels === "off") {
              expect(structure.spoolLabels.every((spool) => spool.label === undefined)).toBe(true);
            }
          }
          if (amsModel.spools === 7) {
            expect(structure.zones).toEqual([
              { zone: 1, slots: [1, 2, 3, 4, 5, 6, 7] },
              { zone: 1, slots: [1, 2, 3, 4, 5, 6, 7] },
            ]);
          }
          if (amsModel.spools > 1) {
            const emptySlot = amsModel.spools === 9 ? 6 : 2;
            expect(structure.trays.find((tray) => tray.empty)).toMatchObject({ slot: emptySlot, name: "Empty", type: "Empty" });
            expect(structure.trays.find((tray) => tray.unknown)).toMatchObject({ slot: 3, name: "?", type: "?" });
            expect(structure.trays.filter((tray) => tray.empty)).toHaveLength(1);
            expect(structure.trays.filter((tray) => tray.unknown)).toHaveLength(1);
            expect(structure.trays.filter((tray) => !tray.empty && !tray.unknown).every((tray) => tray.color)).toBe(true);
          }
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
    await openPrintStatusMainView(page, theme);
    const structure = await page.evaluate(() => {
      const card = document.querySelector("ha-bambulab-print_status-card") as any;
      const screen = card?.shadowRoot?.querySelector("a1-screen-card") as any;
      const shadow = screen?.shadowRoot;
      const controls = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-control-button") ?? []) as HTMLElement[];
      const auxFan = [...(shadow?.querySelectorAll(".ha-bambulab-ssc-sensors .sensor") ?? [])]
        .find((sensor) => sensor.textContent?.trim() === "30%/70%") as HTMLElement | undefined;
      const screenElement = shadow?.querySelector(".ha-bambulab-ssc") as HTMLElement | null;
      const sensorValue = shadow?.querySelector(".sensor-value") as HTMLElement | null;
      const sensorTarget = shadow?.querySelector(".sensor-target-value") as HTMLElement | null;
      const controlIcon = shadow?.querySelector(".ha-bambulab-ssc-control-button ha-icon") as HTMLElement | null;
      const coverFallback = shadow?.querySelector(".cover-image-fallback") as HTMLElement | null;
      const controlIcons = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-control-button ha-icon") ?? [])
        .filter((icon: any) => Boolean(icon.shadowRoot?.querySelector("svg"))).length;
      const sensorIcons = Array.from(shadow?.querySelectorAll(".ha-bambulab-ssc-sensors ha-icon") ?? [])
        .filter((icon: any) => icon.shadowRoot?.querySelector("svg") !== null).length;
      const screenRect = screen?.getBoundingClientRect();
      const miniSvg = shadow?.querySelector(".ams svg");
      const swatches = [...(miniSvg?.querySelectorAll('rect[stroke="#808080"]') || [])]
        .map((rect: SVGRectElement) => ({
          fill: rect.getAttribute("fill"),
          emptyMark: [...(miniSvg?.querySelectorAll("line") || [])].filter((line) =>
            line.getAttribute("x1") === String(Number(rect.getAttribute("x")) + 1)
          ).length === 2,
        }));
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
        auxFanIcons: [...(auxFan?.querySelectorAll("ha-icon") ?? [])]
          .map((icon) => icon.getAttribute("icon")),
        backgroundColor: screenElement ? getComputedStyle(screenElement).backgroundColor : "",
        textColor: sensorValue ? getComputedStyle(sensorValue).color : "",
        sensorTargetColor: sensorTarget ? getComputedStyle(sensorTarget).color : "",
        controlIconColor: controlIcon ? getComputedStyle(controlIcon).color : "",
        coverFallbackColor: coverFallback ? getComputedStyle(coverFallback).backgroundColor : "",
        swatches,
      };
    });
    expect(structure).toEqual({
      width: 400,
      height: 300,
      controls: 5,
      controlIcons: 5,
      sensorIcons: 6,
      controlsVisible: true,
      sensors: 4,
      ams: 1,
      auxFanIcons: ["mdi:chevron-left", "mdi:fan", "mdi:chevron-right"],
      backgroundColor: theme === "light" ? "rgb(255, 255, 255)" : "rgb(28, 28, 28)",
      textColor: theme === "light" ? "rgb(33, 33, 33)" : "rgb(225, 225, 225)",
      sensorTargetColor: theme === "light" ? "rgb(114, 114, 114)" : "rgb(155, 155, 155)",
      controlIconColor: theme === "light" ? "rgb(33, 33, 33)" : "rgb(225, 225, 225)",
      coverFallbackColor: "rgba(0, 0, 0, 0)",
      swatches: [
        { fill: "#F0F0F0", emptyMark: false },
        { fill: "#1976D2", emptyMark: false },
        { fill: "none", emptyMark: true },
        { fill: "#795548", emptyMark: false },
        { fill: "#22A041", emptyMark: false },
        { fill: "#00000000", emptyMark: false },
        { fill: "#FF9800", emptyMark: false },
        { fill: "#00BCD4", emptyMark: false },
        { fill: "#607D8B", emptyMark: false },
      ],
    });
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-main-${theme}.png`);
  });

  test(`Print Status video controls stay visible, ${theme} theme`, async ({ page }) => {
    await openPrintStatusVideo(page, theme);
    const expectWhiteIcon = (button: string) =>
      expect(page.locator(`a1-screen-card ${button} ha-icon`)).toHaveCSS("color", "rgb(255, 255, 255)");

    // The buttons sit on the video, so they must not follow the theme's text color
    await expectWhiteIcon(".video-toggle-button");
    await expectWhiteIcon(".video-maximize-btn");
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-video-${theme}.png`);

    await clickVideoButton(page, ".video-maximize-btn");
    await expectWhiteIcon(".video-minimize-btn");
    await expectWhiteIcon(".video-maximizefull-btn");
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-video-expanded-${theme}.png`);

    await clickVideoButton(page, ".video-maximizefull-btn");
    await expect(page.locator("a1-screen-card .fullscreen")).toBeVisible();
    await expectWhiteIcon(".video-minimize-btn");
    await expectWhiteIcon(".video-maximizefull-btn");
    await expect(page).toHaveScreenshot(`print-status-video-fullscreen-${theme}.png`);

    await clickVideoButton(page, ".video-minimize-btn");
    await expect(page.locator("a1-screen-card .video-maximize-btn")).toBeVisible();
  });

  test(`Print Status video narrower than the preview, ${theme} theme`, async ({ page }) => {
    await openPrintStatusVideo(page, theme, "960x720");
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-video-narrow-${theme}.png`);
  });

  test(`Print Status main view AMS swatches, ${theme} theme`, async ({ page }) => {
    await openPrintStatusMainView(page, theme);
    await expect(page.locator("ha-bambulab-print_status-card a1-screen-card .ams svg"))
      .toHaveScreenshot(`print-status-main-ams-swatches-${theme}.png`);
  });

  test(`Print Status H3C AMS view with spools, ${theme} theme`, async ({ page }) => {
    await openPrintStatusAmsView(page, theme, "spool");
    const consistency = await page.locator("ha-bambulab-print_status-card").evaluate((card: any) => {
      const screen = card.shadowRoot?.querySelector("a1-screen-card");
      const shadow = screen?.shadowRoot;
      const selected = shadow?.querySelector(".ams-selector-item.selected svg");
      const swatches = [...(selected?.querySelectorAll('rect[stroke="#808080"]') || [])]
        .map((rect: SVGRectElement) => ({
          fill: rect.getAttribute("fill"),
          emptyMark: [...(selected?.querySelectorAll("line") || [])].filter((line) =>
            line.getAttribute("x1") === String(Number(rect.getAttribute("x")) + 1)
          ).length === 2,
        }));
      const states = card._hass?.states || {};
      const vector = shadow?.querySelector("ha-bambulab-vector-ams");
      const bodySpools = [...(vector?.shadowRoot?.querySelectorAll("ha-bambulab-spool") || [])] as any[];
      const zoneReadings = [...(vector?.shadowRoot?.querySelectorAll(".ams3p-zone-reading") || [])]
        .map((el: Element) => (el.textContent || "").trim());
      return {
        swatches,
        bodySlots: bodySpools.map((spool) => states[spool.entity_id]?.attributes?.slot),
        zoneReadings,
      };
    });
    expect(consistency).toEqual({
      swatches: [
        { fill: "#F0F0F0", emptyMark: false },
        { fill: "#1976D2", emptyMark: false },
        { fill: "none", emptyMark: true },
        { fill: "#795548", emptyMark: false },
        { fill: "#22A041", emptyMark: false },
        { fill: "#00000000", emptyMark: false },
        { fill: "#FF9800", emptyMark: false },
        { fill: "#00BCD4", emptyMark: false },
        { fill: "#607D8B", emptyMark: false },
      ],
      bodySlots: [2, 4, 6, 8, 1, 3, 5, 7, 9],
      zoneReadings: ["28°C", "38%"],
    });
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-h3c-ams-spools-${theme}.png`);
  });

  test(`Print Status H3C AMS selector swatches, ${theme} theme`, async ({ page }) => {
    await openPrintStatusAmsView(page, theme, "spool");
    await expect(page.locator("ha-bambulab-print_status-card a1-screen-card .ams-selector-item.selected svg"))
      .toHaveScreenshot(`print-status-h3c-ams-selector-swatches-${theme}.png`);
  });

  test(`Print Status H3C AMS view with gauges, ${theme} theme`, async ({ page }) => {
    await openPrintStatusAmsView(page, theme, "gauge");
    const consistency = await page.locator("ha-bambulab-print_status-card").evaluate((card: any) => {
      const screen = card.shadowRoot?.querySelector("a1-screen-card");
      const shadow = screen?.shadowRoot;
      const selected = shadow?.querySelector(".ams-selector-item.selected svg");
      const swatches = [...(selected?.querySelectorAll('rect[stroke="#808080"]') || [])]
        .map((rect: SVGRectElement) => ({
          fill: rect.getAttribute("fill"),
          emptyMark: [...(selected?.querySelectorAll("line") || [])].filter((line) =>
            line.getAttribute("x1") === String(Number(rect.getAttribute("x")) + 1)
          ).length === 2,
        }));
      const graphic = shadow?.querySelector("bambu-lab-ams3h-graphic");
      const bodySlots = [...(graphic?.shadowRoot?.querySelectorAll(".slot[data-slot]") || [])]
        .map((slot: SVGElement) => ({
          number: Number(slot.getAttribute("data-slot")),
          empty: slot.classList.contains("empty"),
          offline: slot.classList.contains("offline"),
        }));
      return { swatches, bodySlots };
    });
    expect(consistency.swatches).toEqual([
      { fill: "#F0F0F0", emptyMark: false },
      { fill: "#1976D2", emptyMark: false },
      { fill: "none", emptyMark: true },
      { fill: "#795548", emptyMark: false },
      { fill: "#22A041", emptyMark: false },
      { fill: "#00000000", emptyMark: false },
      { fill: "#FF9800", emptyMark: false },
      { fill: "#00BCD4", emptyMark: false },
      { fill: "#607D8B", emptyMark: false },
    ]);
    expect(consistency.bodySlots).toEqual([
      { number: 1, empty: false, offline: false },
      { number: 2, empty: false, offline: false },
      { number: 3, empty: false, offline: false },
      { number: 4, empty: false, offline: false },
      { number: 5, empty: false, offline: false },
      { number: 6, empty: true, offline: false },
      { number: 7, empty: false, offline: false },
      { number: 8, empty: false, offline: false },
      { number: 9, empty: false, offline: false },
    ]);
    await expect(page.locator("#card")).toHaveScreenshot(`print-status-h3c-ams-gauges-${theme}.png`);
  });
}
