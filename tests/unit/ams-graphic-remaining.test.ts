import { describe, expect, it } from "vitest";
import { VARIANTS, type Slot } from "../../src/cards/ams-graphic-card/geo";
import { renderSvg } from "../../src/cards/ams-graphic-card/render";
import { readSlot } from "../../src/cards/ams-graphic-card/trays";

// A renamed tray with no tray 1 in the registry.
const tray = "sensor.green_pla";
const sensor = "sensor.spool_remaining";
const config = { custom_remaining_2: sensor };

function fixture(value: string, unit: string, attributes = {}) {
  return {
    entities: { [tray]: { platform: "bambu_lab", translation_key: "tray" } },
    states: {
      [tray]: {
        state: "PLA",
        attributes: { slot: 2, type: "PLA", color: "#22A041", remain: 81, ...attributes },
      },
      [sensor]: { state: value, attributes: { unit_of_measurement: unit } },
    },
  };
}

function draw(slot: Slot, showRemaining = true) {
  return renderSvg({
    geo: VARIANTS.ams2pro,
    slots: [slot],
    trayEntities: [tray],
    showLabels: true,
    labelMode: "type",
    showEmptyLabel: false,
    showRemaining,
    emptyLabels: [],
    hum: "",
    temp: "",
  });
}

describe("AMS Graphic custom remaining sensors", () => {
  it.each([
    ["42.6", "%", 500, 43],
    ["125", "g", 500, 25],
    ["0.375", "kg", 750, 50],
    ["600", "g", 0, 60],
    ["0.5", "kg", undefined, 50],
    ["1100", "g", 1000, 100],
  ] as const)("converts %s %s for a %s g spool", (value, unit, tray_weight, expected) => {
    const hass = fixture(value, unit, { tray_weight, remain: -1 });
    expect(readSlot(hass, tray, config).remain).toBe(expected);
  });

  it("updates the fill and chip without changing the tray or its click target", () => {
    const hass = fixture("250", "g");
    const slot = () => readSlot(hass, tray, config);
    const native = readSlot(hass, tray);
    expect(draw(slot())).toContain(">25%</text>");
    expect(draw(slot())).toContain(`data-tray-entity="${tray}"`);
    expect(draw(slot(), false)).toEqual(draw({ ...native, remain: 25 }, false));
    expect(draw(slot(), false)).not.toEqual(draw(native, false));
    hass.states[sensor].state = "0";
    expect(draw(slot())).toContain(">0%</text>");
    expect(draw(slot(), false)).not.toContain(">0%</text>");
    hass.states[sensor].state = "unavailable";
    expect(draw(slot())).toEqual(draw(native));
    expect(hass.states[tray].attributes.remain).toBe(81);
  });

  it.each(["unknown", "unavailable", "", " ", "NaN", "Infinity", "-1", "12g"])(
    "falls back to the tray for an invalid reading (%s)",
    (value) => expect(readSlot(fixture(value, "g"), tray, config).remain).toBe(81)
  );

  it("ignores missing sensors, unsupported units and overrides for other trays", () => {
    const hass = fixture("40", "%");
    expect(readSlot(hass, tray, { custom_remaining_2: "sensor.missing" }).remain).toBe(81);
    expect(readSlot(fixture("40", "m"), tray, config).remain).toBe(81);
    expect(readSlot(hass, tray, { custom_remaining_1: sensor }).remain).toBe(81);
  });

  it("uses the configured position for manually assigned entities without a tray number", () => {
    const hass = fixture("32", "%");
    const manual = { ...hass, entities: {} };
    expect(readSlot(manual, tray, { ...config, trays: ["", tray] }).remain).toBe(32);
  });

  it("does not put a spool in an empty or offline tray", () => {
    const hass = fixture("50", "%", { empty: true });
    expect(readSlot(hass, tray, config)).toMatchObject({ empty: true, remain: 81 });
    const offline = fixture("50", "%");
    offline.states[tray].state = "unavailable";
    expect(readSlot(offline, tray, config)).toMatchObject({ empty: true, remain: 81 });
  });
});
