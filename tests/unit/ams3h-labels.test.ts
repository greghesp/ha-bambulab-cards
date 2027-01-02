import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../../src/cards/ams-graphic-card/ams3h-graphic";

const AMS = "ams_3p";
// What the integration reports for a loaded spool nobody has set a filament for
const UNKNOWN = { unknown: true, empty: false, name: "?", type: "?", color: "#00000000", remain: -1 };
const PLA = { unknown: false, empty: false, name: "Bambu PLA", type: "PLA", color: "#22A041", remain: 80 };

async function slotTwo(
  attributes: object,
  config: object,
  gauge: boolean,
  sensors = {}
): Promise<Element> {
  const id = `sensor.${AMS}_tray_2`;
  const el = document.createElement("bambu-lab-ams3h-graphic") as any;
  el.slotCount = 7;
  el.gauge = gauge;
  el._config = { ams: AMS, ...config };
  el._hass = {
    language: "en",
    localize: () => "",
    devices: { [AMS]: { id: AMS, model: "AMS 3P" } },
    entities: {
      [id]: { entity_id: id, device_id: AMS, platform: "bambu_lab", translation_key: "tray" },
    },
    states: {
      ...sensors,
      [id]: { entity_id: id, state: "?", attributes: { slot: 2, ...attributes } },
    },
  };
  document.body.append(el);
  await el.updateComplete;
  return el.renderRoot.querySelector('[data-slot="2"]');
}

/* The texts drawn on the slot, without its tooltip */
const drawn = (slot: Element) =>
  [...slot.querySelectorAll("text")].map((text) => text.textContent?.trim());

describe("AMS 3H / 3P filament labels", () => {
  beforeAll(() => {
    // Layout APIs jsdom does not have
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as any;
    (SVGElement.prototype as any).getBBox ??= () => ({ x: 0, y: 0, width: 0, height: 0 });
  });
  afterEach(() => document.body.replaceChildren());

  it("shows a custom remaining percentage on the matching photo slot and tooltip", async () => {
    const slot = await slotTwo(PLA, { custom_remaining_2: "sensor.remaining" }, false, {
      "sensor.remaining": { state: "425", attributes: { unit_of_measurement: "g" } },
    });
    expect(drawn(slot)).toContain("43%");
    expect(slot.querySelector("title")?.textContent).toContain("43%");
  });

  for (const [style, gauge] of [["photo", false], ["gauge", true]] as const) {
    it(`labels an unknown filament with a question mark (${style})`, async () => {
      for (const label_mode of ["type", "name"]) {
        const slot = await slotTwo(UNKNOWN, { label_mode }, gauge);
        expect(slot.getAttribute("data-entity")).toBe(`sensor.${AMS}_tray_2`);
        expect(drawn(slot).filter((text) => /unkno|\?/i.test(text || ""))).toEqual(["?"]);
        // The tooltip still says what the question mark means
        expect(slot.querySelector("title")?.textContent).toContain("Unknown material");
        document.body.replaceChildren();
      }
    });

    it(`labels a known filament (${style})`, async () => {
      expect(drawn(await slotTwo(PLA, {}, gauge))).toContain("PLA");
    });

    it(`still labels an empty slot when asked to (${style})`, async () => {
      const empty = { empty: true, name: "Empty", type: "Empty", color: "#00000000" };
      const texts = drawn(await slotTwo(empty, { show_empty_label: true }, gauge));
      expect(texts).toContain("Empty");
      expect(texts).not.toContain("Empty slot");
    });
  }
});
