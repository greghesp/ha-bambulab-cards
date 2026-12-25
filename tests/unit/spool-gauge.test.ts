import { describe, expect, it } from "vitest";
import { renderSpoolGauge } from "../../src/cards/shared-components/spool/spool-gauge";

function renderGauge(color: string, amount = 75): string {
  return renderSpoolGauge({
    slot: 1,
    colors: [color],
    amount,
    empty: false,
    percentage: "50%",
  });
}

describe("spool gauge", () => {
  it("uses dark percentage text on a light spool", () => {
    expect(renderGauge("#F0F0F0")).toContain('style="fill:#000000">50%</text>');
  });

  it("uses dark percentage text on a yellow spool", () => {
    expect(renderGauge("#FFEB3B")).toContain('style="fill:#000000">50%</text>');
  });

  it("uses light percentage text on a dark spool", () => {
    expect(renderGauge("#1976D2")).toContain('style="fill:#FFFFFF">50%</text>');
  });

  it("chooses contrast from the spool color regardless of fill amount", () => {
    expect(renderGauge("#F0F0F0", 25)).toContain('style="fill:#000000">50%</text>');
  });

  it("animates an active spool with CSS instead of SVG SMIL or masks", () => {
    const svg = renderSpoolGauge({
      slot: 1,
      colors: ["#1976D2"],
      amount: 75,
      empty: false,
      active: true,
    });
    expect(svg).toContain('class="spool-gauge-spin"');
    expect(svg).not.toContain("animateTransform");
    expect(svg).not.toContain("<mask");
    expect(svg).toContain('stroke="#282828"');
  });

  it("omits the spin highlight when inactive and skips the backing cover at 100%", () => {
    expect(renderGauge("#1976D2", 75)).not.toContain("spool-gauge-spin");
    const fullActive = renderSpoolGauge({
      slot: 1,
      colors: ["#1976D2"],
      amount: 100,
      empty: false,
      active: true,
    });
    expect(fullActive).toContain('class="spool-gauge-spin"');
    expect(fullActive).not.toContain('stroke="#282828"');
  });
});
