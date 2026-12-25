/** A custom remaining sensor can report either a percentage or a filament weight. */
export function readRemaining(sensor: any): { value: number; unit?: string } | undefined {
  const raw = sensor?.state;
  if (raw == null || String(raw).trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) return undefined;
  return { value, unit: sensor.attributes?.unit_of_measurement };
}

export function remainingPercent(
  custom: ReturnType<typeof readRemaining>,
  trayWeight: unknown
): number | undefined {
  if (!custom) return undefined;
  if (custom.unit === "%") return custom.value;
  if (custom.unit !== "g" && custom.unit !== "kg") return undefined;

  // Only RFID spools report a capacity in grams. Assume a 1 kg spool otherwise.
  const weight = Number(trayWeight);
  const capacity = Number.isFinite(weight) && weight > 0 ? weight : 1000;
  const grams = custom.unit === "kg" ? custom.value * 1000 : custom.value;
  return (grams / capacity) * 100;
}
