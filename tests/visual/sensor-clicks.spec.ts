import { expect, test, type Page } from "@playwright/test";

/** Clicks a sensor tile on the second page and returns the entities whose details it asked Home Assistant to open. */
async function clickTile(page: Page, icons: string[], missing: string[] = []) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?card=print-status&theme=light&style=simple");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  const opened = await page.locator("a1-screen-card").evaluate(
    async (screen: any, { icons, missing }) => {
      for (const key of missing) delete screen._deviceEntities[key];
      screen.showExtraControls = true;
      await screen.updateComplete;
      const opened: string[] = [];
      window.addEventListener("hass-more-info", (ev: any) => opened.push(ev.detail.entityId));
      const tile = [...screen.shadowRoot.querySelectorAll(".sensor")].find((sensor: any) => {
        const found = [...sensor.querySelectorAll("ha-icon")].map((icon: any) =>
          icon.getAttribute("icon")
        );
        return found.length === icons.length && icons.every((icon) => found.includes(icon));
      }) as HTMLElement;
      tile.click();
      return opened;
    },
    { icons, missing }
  );
  expect(errors).toEqual([]);
  return opened;
}

const CHAMBER_TEMP = ["mdi:mirror-rectangle", "mdi:thermometer"];
const PART_FAN = ["mdi:printer-3d", "mdi:fan"];

test("Chamber temperature opens its sensor on a printer that can't set it", async ({ page }) => {
  expect(await clickTile(page, CHAMBER_TEMP, ["target_chamber_temp"])).toEqual([
    "sensor.panda_x1c_chamber_temperature",
  ]);
});

test("A fan tile opens the fan control", async ({ page }) => {
  expect(await clickTile(page, PART_FAN)).toEqual(["fan.panda_x1c_part_fan"]);
});

test("A fan tile opens the speed sensor when there is no fan control", async ({ page }) => {
  expect(await clickTile(page, PART_FAN, ["part_fan"])).toEqual(["sensor.panda_x1c_part_fan_speed"]);
});

test("A tile with neither a control nor a sensor does nothing", async ({ page }) => {
  expect(await clickTile(page, PART_FAN, ["part_fan", "part_fan_speed"])).toEqual([]);
});
