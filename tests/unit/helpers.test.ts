import { describe, expect, it } from "vitest";
import {
  formatMinutes,
  formatTimeRemaining,
  getContrastingTextColor,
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
