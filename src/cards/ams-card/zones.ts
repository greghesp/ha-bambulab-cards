/*
 * AMS card — the zones of the AMS 3H and AMS 3P
 *
 * They have no cabinet-wide humidity or temperature. Each of their zones reports its
 * own, plus the AMS 3H's remaining drying time, and the sensors carry `zone` (1-based) and `slots` (the
 * 1-based tray numbers in the zone) attributes. They are found by the integration's
 * translation_key, never by entity id, which follows the Home Assistant language.
 */
import type { Entity } from "../../utils/helpers";
import { AMS_3P_MODEL } from "../../const";

const ZONE_SENSORS = {
  humidity: "zone_humidity",
  temperature: "zone_temperature",
  dryingTime: "remaining_drying_time",
} as const;

type ZoneSensor = keyof typeof ZONE_SENSORS;

export interface AmsZone {
  zone: number;
  slots: number[];
  humidity?: Entity;
  temperature?: Entity;
  dryingTime?: Entity;
}

function positiveInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Resolve a zone from live attributes first, then stable entity metadata. */
function zoneNumber(entity: Entity, attributes: any): number | null {
  const zone = positiveInt(attributes?.zone);
  if (zone !== null) return zone;
  const zoneId = Number(attributes?.zone_id);
  if (Number.isInteger(zoneId) && zoneId >= 0) return zoneId + 1;
  const placeholderZone = positiveInt(entity.translation_placeholders?.zone_number);
  if (placeholderZone !== null) return placeholderZone;
  const uniqueIdZone = String(entity.unique_id || "").match(/_zone_(\d+)_(?:temp|humidity_raw)$/);
  return uniqueIdZone ? positiveInt(uniqueIdZone[1]) : null;
}

/** The device's drying zones in zone order; empty for an AMS without zones. */
export function findAmsZones(hass: any, deviceId: string): AmsZone[] {
  if (!hass?.entities || !deviceId) return [];
  const sensorKeys = Object.keys(ZONE_SENSORS) as ZoneSensor[];
  const zones = new Map<number, AmsZone>();
  let dryingTime: Entity | undefined;

  for (const entity of Object.values(hass.entities) as Entity[]) {
    if (entity.device_id !== deviceId || entity.platform !== "bambu_lab") continue;
    const sensor = sensorKeys.find((k) => ZONE_SENSORS[k] === entity.translation_key);
    if (!sensor) continue;
    const attributes = hass.states?.[entity.entity_id]?.attributes;
    const zone = zoneNumber(entity, attributes);
    if (zone === null) {
      if (sensor === "dryingTime") dryingTime = entity;
      continue;
    }

    const current = zones.get(zone) || { zone, slots: [] };
    const slots = Array.isArray(attributes.slots)
      ? attributes.slots.map(Number).filter((s: number) => Number.isInteger(s))
      : [];
    zones.set(zone, {
      ...current,
      slots: current.slots.length ? current.slots : slots,
      [sensor]: entity,
    });
  }

  const result = [...zones.values()].sort((a, b) => a.zone - b.zone);
  if (dryingTime) {
    const dryBox = findDryBoxZone(result) || (result.length === 1 ? result[0] : undefined);
    if (dryBox) dryBox.dryingTime = dryingTime;
  }
  return result;
}

/*
 * The AMS 3H layout: a back row of two spools beside the dry box (which holds the trays of the
 * smaller drying zone), and a front row of five spools.
 */

/** The dry box: the zone holding the fewest trays, when it holds fewer than every other zone. */
export function findDryBoxZone(zones: AmsZone[]): AmsZone | undefined {
  if (zones.length < 2) return undefined;
  const [smallest, next] = [...zones].sort((a, b) => a.slots.length - b.slots.length);
  return smallest.slots.length > 0 && smallest.slots.length < next.slots.length
    ? smallest
    : undefined;
}

export interface Ams3h3pLayout<T> {
  back: T[];
  dryBox?: { zone: AmsZone; spools: T[] };
  front: T[];
}

/**
 * Splits trays into the AMS 3H rows. Tray numbers and zone slots are 1-based, so odd-numbered
 * trays (zero-based positions 0, 2, 4, 6, 8) go in front and even-numbered trays go in back.
 * Trays belonging to the dry box zone are removed from those rows and placed in the dry box.
 */
export function layoutAms3h<T>(
  trays: { tray: number; spool: T }[],
  dryBox: AmsZone
): Ams3h3pLayout<T> {
  const inBox = trays.filter((t) => dryBox.slots.includes(t.tray));
  const rest = trays.filter((t) => !dryBox.slots.includes(t.tray));
  return {
    back: rest.filter((t) => t.tray % 2 === 0).map((t) => t.spool),
    dryBox: { zone: dryBox, spools: inBox.map((t) => t.spool) },
    front: rest.filter((t) => t.tray % 2 === 1).map((t) => t.spool),
  };
}

/** The layout for an AMS 3H (needs its dry box zone) or AMS 3P; undefined if neither. */
export function layoutAms3h3p<T>(
  model: string | undefined,
  trays: { tray: number; spool: T }[],
  zones: AmsZone[]
): Ams3h3pLayout<T> | undefined {
  if (model === AMS_3P_MODEL) return layoutAms3p(trays);
  const dryBox = findDryBoxZone(zones);
  return dryBox ? layoutAms3h(trays, dryBox) : undefined;
}

/** Splits trays into the AMS 3P rows: trays 2, 4 and 6 in back and 1, 3, 5 and 7 in front. */
export function layoutAms3p<T>(trays: { tray: number; spool: T }[]): Ams3h3pLayout<T> {
  return {
    back: trays.filter((t) => t.tray % 2 === 0).map((t) => t.spool),
    front: trays.filter((t) => t.tray % 2 === 1).map((t) => t.spool),
  };
}
