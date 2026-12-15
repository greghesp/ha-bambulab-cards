import { describe, expect, it } from "vitest";
import {
  ams3h3pSlotCount,
  isBlankColor,
  remainPct,
  trayIsEmpty,
  variantFromModel,
} from "../../src/cards/ams-graphic-card/geo";

describe("AMS geometry helpers", () => {
  it("maps printer variants to AMS render variants", () => {
    expect(variantFromModel("AMS")).toBe("ams");
    expect(variantFromModel("AMS 2 Pro")).toBe("ams2pro");
    expect(variantFromModel("AMS HT")).toBe("ht");
    expect(variantFromModel("AMS 3H")).toBe("ams3h");
    expect(variantFromModel("AMS 3P")).toBe("ams3p");
  });

  it("reports the number of slots for 3H and 3P units", () => {
    expect(ams3h3pSlotCount("ams3h")).toBe(9);
    expect(ams3h3pSlotCount("ams3p")).toBe(7);
    expect(ams3h3pSlotCount("ams2pro")).toBe(0);
  });

  it("recognizes empty and blank tray values", () => {
    expect(trayIsEmpty({ state: "unknown", attributes: { type: "Empty" } })).toBe(true);
    expect(trayIsEmpty({ state: "online", attributes: { name: "Bambu PLA", type: "PLA" } })).toBe(false);
    expect(isBlankColor(undefined)).toBe(true);
    expect(isBlankColor("#00000000")).toBe(true);
    expect(isBlankColor("#22A041")).toBe(false);
  });

  it("calculates remaining band percentages", () => {
    expect(remainPct({ empty: false, remain: 42, color: "#22A041", type: "PLA", name: "Green", active: true })).toBeCloseTo(51.5);
    expect(remainPct({ empty: false, remain: -12, color: "#22A041", type: "PLA", name: "Green", active: true })).toBe(95);
    expect(remainPct({ empty: false, remain: 150, color: "#22A041", type: "PLA", name: "Green", active: true })).toBeCloseTo(132.5);
  });
});
