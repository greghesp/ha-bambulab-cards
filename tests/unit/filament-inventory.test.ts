import { describe, expect, it } from "vitest";
import { normalizeFilamentColor } from "../../src/cards/filament-inventory-card/inventory";

describe("filament inventory color normalization", () => {
  it("normalizes 8-digit hex colors with and without a leading hash", () => {
    expect(normalizeFilamentColor("#0086D6FF")).toEqual({ color: "#0086D6", label: "#0086D6" });
    expect(normalizeFilamentColor("FF9016FF")).toEqual({ color: "#FF9016", label: "#FF9016" });
  });

  it("supports 6-digit hex colors", () => {
    expect(normalizeFilamentColor("#00AE42")).toEqual({ color: "#00AE42", label: "#00AE42" });
    expect(normalizeFilamentColor("000000")).toEqual({ color: "#000000", label: "#000000" });
  });

  it("rejects invalid colors", () => {
    expect(normalizeFilamentColor("not-a-color")).toEqual({ color: "transparent", label: "not-a-color" });
    expect(normalizeFilamentColor(undefined)).toEqual({ color: "transparent", label: "" });
  });
});
