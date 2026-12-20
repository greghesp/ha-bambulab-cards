// The card's "Custom entities" options and the device entities each one replaces.
const CUSTOM_ENTITY_OPTIONS: { [option: string]: string } = {
  custom_temperature: "chamber_temp",
  custom_humidity: "humidity",
  custom_power: "power",
  custom_light: "chamber_light",
  custom_light_2: "second_light",
  custom_power_usage: "power_usage",
  custom_camera: "camera",
  custom_progress: "print_progress",
  custom_remaining_time: "remaining_time",
  custom_end_time: "end_time",
};

export function customEntitiesFromConfig(config: { [key: string]: any }): {
  [entity: string]: string | undefined;
} {
  const entities: { [entity: string]: string | undefined } = {};
  for (const [option, entity] of Object.entries(CUSTOM_ENTITY_OPTIONS)) {
    entities[entity] = config[option];
  }
  return entities;
}
