/* An external AMS heater or dryer (SUNLU AMS Heater, EIBOS Series X) switched through a smart
   plug and linked to the AMS by ha-bambulab: its power switch and its drying-mode switch. */

export const AMS_HEATER_ENTITIES = ["ams_heater_power", "ams_heater_drying"];

export interface AmsHeaterStatus {
  /* The entity a tap opens: the drying-mode switch, or the plug when there is none */
  entityId: string;
  icon: string;
  label: string;
  color: string;
}

const LOCKOUT_COLOR = "#ffb300";
const HEATING_COLOR = "#ff7800";

function isOn(hass, entityId?: string): boolean {
  return !!entityId && hass?.states?.[entityId]?.state === "on";
}

/* What the heater is doing, or undefined when the AMS has no heater:
   Drying (drying mode on and heating), Auto (drying mode on, waiting for the turn-on humidity),
   On / Off (the plug under manual control), Limit (the maximum runtime locked it out). */
export function amsHeaterStatus(
  hass,
  powerEntityId?: string,
  dryingEntityId?: string,
  idleColor = "white"
): AmsHeaterStatus | undefined {
  const entityId = dryingEntityId || powerEntityId;
  if (!entityId) return undefined;

  const heating = isOn(hass, powerEntityId);
  const auto = isOn(hass, dryingEntityId);
  const lockout = !!(dryingEntityId && hass?.states?.[dryingEntityId]?.attributes?.runtime_lockout);
  return {
    entityId,
    icon: lockout ? "mdi:timer-alert-outline" : heating ? "mdi:heating-coil" : "mdi:radiator-off",
    label: lockout ? "Limit" : auto ? (heating ? "Drying" : "Auto") : heating ? "On" : "Off",
    color: lockout ? LOCKOUT_COLOR : heating ? HEATING_COLOR : idleColor,
  };
}
