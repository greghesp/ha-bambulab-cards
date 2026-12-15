import { describe, expect, it } from "vitest";
import { amsHeaterStatus } from "../../src/utils/ams-heater";

const POWER = "switch.ams_1_heater";
const DRYING = "switch.ams_1_heater_drying_mode";

function hass(power?: string, drying?: string, lockout = false) {
  const states: Record<string, any> = {};
  if (power) states[POWER] = { state: power, attributes: {} };
  if (drying) states[DRYING] = { state: drying, attributes: { runtime_lockout: lockout } };
  return { states };
}

describe("amsHeaterStatus", () => {
  it("returns nothing when the AMS has no heater", () => {
    expect(amsHeaterStatus(hass(), undefined, undefined)).toBeUndefined();
  });

  it("shows Drying while drying mode is on and the heater runs", () => {
    const status = amsHeaterStatus(hass("on", "on"), POWER, DRYING);
    expect(status).toMatchObject({ label: "Drying", icon: "mdi:heating-coil", color: "#ff7800", entityId: DRYING });
  });

  it("shows Auto while drying mode waits for the turn-on humidity", () => {
    expect(amsHeaterStatus(hass("off", "on"), POWER, DRYING)?.label).toBe("Auto");
  });

  it("shows On and Off under manual control", () => {
    expect(amsHeaterStatus(hass("on", "off"), POWER, DRYING)?.label).toBe("On");
    expect(amsHeaterStatus(hass("off", "off"), POWER, DRYING)).toMatchObject({
      label: "Off",
      icon: "mdi:radiator-off",
      color: "white",
    });
  });

  it("shows Limit when the maximum runtime locked the heater out", () => {
    const status = amsHeaterStatus(hass("off", "on", true), POWER, DRYING);
    expect(status).toMatchObject({ label: "Limit", icon: "mdi:timer-alert-outline", color: "#ffb300" });
  });

  it("opens the plug when there is no drying-mode switch", () => {
    expect(amsHeaterStatus(hass("on"), POWER, undefined)).toMatchObject({ label: "On", entityId: POWER });
  });

  it("uses the given idle colour", () => {
    expect(amsHeaterStatus(hass("off"), POWER, undefined, "currentColor")?.color).toBe("currentColor");
  });
});
