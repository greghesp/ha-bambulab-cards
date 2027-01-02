/*
 * AMS Graphic Card — find a device's tray entities
 *
 * Entity ids follow the Home Assistant language at the time the entity was created (a German
 * install names the trays "..._slot_1"), so the trays are identified by the integration's
 * translation_key and slot attribute rather than by the entity id.
 */

import { Slot, trayIsEmpty, TRANSLUCENT_COLOR } from "./geo";
import { readRemaining, remainingPercent } from "../shared-components/spool/remaining";

const ENTITY_ID_TRAY = /_tray_(\d+)$/;
const ENTITY_ID_NUMBER = /_(\d+)$/;
const TRANSLATION_KEY_TRAY = /^tray_(\d+)$/;

/** The 1-based tray number of a tray entity, or null when the entity is not a tray. */
export function traySlot(hass: any, entityId: string): number | null {
  const entry = hass?.entities?.[entityId];
  const state = hass?.states?.[entityId];
  if (entry?.platform === "bambu_lab") {
    const key: string = entry.translation_key || "";
    if (key === "tray") {
      const slot = Number(state?.attributes?.slot);
      if (Number.isInteger(slot) && slot > 0) return slot;
      // An unavailable tray has no attributes. The key already says it is a tray, so the
      // number at the end of its id ("_tray_2", "_slot_2", ...) is the tray number.
      const numMatch = entityId.match(ENTITY_ID_NUMBER);
      return numMatch ? Number(numMatch[1]) : null;
    }
    const keyMatch = key.match(TRANSLATION_KEY_TRAY);
    return keyMatch ? Number(keyMatch[1]) : null;
  }
  // Entities from other integrations (e.g. an MQTT bridge) only have their id to go by.
  const idMatch = entityId.match(ENTITY_ID_TRAY);
  return idMatch ? Number(idMatch[1]) : null;
}

/** The tray entities among `entityIds` that have a state, ordered by tray number. */
export function findTrayEntities(hass: any, entityIds: string[]): string[] {
  return entityIds
    .filter((id) => hass?.states?.[id])
    .map((id) => ({ id, slot: traySlot(hass, id) }))
    .filter((t): t is { id: string; slot: number } => t.slot !== null)
    .sort((a, b) => a.slot - b.slot)
    .map((t) => t.id);
}

/** Only override the displayed percentage. Keep the original tray for labels and actions. */
export function graphicRemaining(hass: any, config: any, slot: number, trayWeight: unknown) {
  const id = config?.[`custom_remaining_${slot}`];
  if (!id) return undefined;
  const sensor = hass.states[id];
  if (sensor?.attributes?.restored) return undefined;
  const pct = remainingPercent(readRemaining(sensor), trayWeight);
  if (pct === undefined || !Number.isFinite(pct) || pct < 0) return undefined;
  return Math.min(100, Math.round(pct));
}

/** What a tray entity says about its slot, for drawing it. */
export function readSlot(hass: any, entityId: string, config?: any): Slot {
  if (!entityId) {
    return { empty: true, type: "", color: "#000000", remain: -1, name: "", active: false };
  }
  const st = hass && hass.states[entityId];
  if (!st) {
    return {
      empty: true,
      type: "",
      color: "#000000",
      remain: -1,
      name: "",
      active: false,
      missing: true,
    };
  }
  const a = st.attributes || {};
  const cols = Array.isArray(a.cols)
    ? a.cols.filter((value) => /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value))
    : [];
  const rawColor = cols[0] || a.color || "";
  const empty = trayIsEmpty(st) || ["unknown", "unavailable"].includes(st.state);
  const color = empty
    ? "#000000"
    : /^#00000000$/i.test(rawColor)
      ? TRANSLUCENT_COLOR
      : /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(rawColor)
        ? rawColor.slice(0, 7)
        : "#888888";
  const remainNum = a.remain == null ? -1 : Number(a.remain);
  // A missing tray can leave gaps in the list of discovered entities.
  let custom: number | undefined;
  if (!empty && config) {
    const slot = traySlot(hass, entityId) ?? (config.trays?.indexOf(entityId) ?? -1) + 1;
    if (slot > 0) custom = graphicRemaining(hass, config, slot, a.tray_weight);
  }
  const label = empty
    ? ""
    : a.type && a.type !== "?"
      ? String(a.type)
      : a.name
        ? String(a.name)
        : "";
  return {
    empty,
    color,
    remain: custom ?? (Number.isNaN(remainNum) ? -1 : remainNum),
    hasCustomRemaining: custom !== undefined,
    type: label || "?",
    name: a.name || st.state || "",
    active: !!(a.active || a.in_use),
  };
}
