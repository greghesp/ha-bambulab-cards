import { describe, expect, it } from "vitest";
import {
  formatMinutes,
  formatTimeRemaining,
  getContrastingTextColor,
  getFormattedEntityState,
  rgbaToInt,
} from "../../src/utils/helpers";

describe("time formatting", () => {
  it("formats remaining minutes", () => {
    expect(formatTimeRemaining(0)).toBe("0m");
    expect(formatTimeRemaining(45)).toBe("45m");
    expect(formatTimeRemaining(120)).toBe("2hr");
  });

  it("formats durations with days and hours", () => {
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(150)).toBe("2h 30m");
    expect(formatMinutes(1500)).toBe("1d 1h 0m");
  });
});

describe("color helpers", () => {
  it("selects readable text colors", () => {
    expect(getContrastingTextColor("#000000")).toBe("#FFFFFF");
    expect(getContrastingTextColor("#ffffff")).toBe("#000000");
  });

  it("packs RGBA values into the expected integer", () => {
    expect(rgbaToInt(1, 2, 3, 4)).toBe(0x04030201);
  });
});

describe("formatted entity state", () => {
  it("floors numeric states and appends the unit", () => {
    const hass = {
      states: {
        "sensor.temp": {
          state: "24.9",
          attributes: { unit_of_measurement: "°C" },
        },
      },
    };
    expect(getFormattedEntityState(hass, "sensor.temp")).toBe("24°C");
  });

  it("returns a placeholder for unavailable, unknown, blank, or non-finite states", () => {
    for (const state of ["unavailable", "unknown", "", "   ", "NaN", "Infinity"]) {
      const hass = {
        states: {
          "sensor.temp": { state, attributes: { unit_of_measurement: "°C" } },
        },
      };
      expect(getFormattedEntityState(hass, "sensor.temp")).toBe("--");
    }
    const nullState = {
      states: { "sensor.temp": { state: null, attributes: {} } },
    };
    expect(getFormattedEntityState(nullState, "sensor.temp")).toBe("--");
    expect(getFormattedEntityState({ states: {} }, "sensor.missing")).toBe("--");
    expect(getFormattedEntityState({}, "sensor.missing")).toBe("--");
  });

  it("does not append undefined when a state has no unit or attributes", () => {
    const hass = { states: { "sensor.count": { state: "7", attributes: {} } } };
    expect(getFormattedEntityState(hass, "sensor.count")).toBe("7");
    const noAttributes = { states: { "sensor.count": { state: "7" } } };
    expect(getFormattedEntityState(noAttributes, "sensor.count")).toBe("7");
  });
});
