import { describe, expect, it } from "vitest";
import { customEntitiesFromConfig } from "../../src/cards/print-status-card/custom-entities";

describe("print status card custom entities", () => {
  it("maps the progress, remaining time and end time options to the printer's entities", () => {
    const entities = customEntitiesFromConfig({
      custom_progress: "sensor.my_print_progress",
      custom_remaining_time: "sensor.my_print_remaining",
      custom_end_time: "sensor.my_print_end",
    });
    expect(entities.print_progress).toBe("sensor.my_print_progress");
    expect(entities.remaining_time).toBe("sensor.my_print_remaining");
    expect(entities.end_time).toBe("sensor.my_print_end");
  });

  it("keeps the existing custom entity options", () => {
    const entities = customEntitiesFromConfig({
      custom_temperature: "sensor.chamber",
      custom_humidity: "sensor.humidity",
      custom_power: "switch.plug",
      custom_light: "light.printer",
      custom_light_2: "light.room",
      custom_power_usage: "sensor.plug_power",
      custom_camera: "camera.printer",
    });
    expect(entities).toMatchObject({
      chamber_temp: "sensor.chamber",
      humidity: "sensor.humidity",
      power: "switch.plug",
      chamber_light: "light.printer",
      second_light: "light.room",
      power_usage: "sensor.plug_power",
      camera: "camera.printer",
    });
  });

  it("leaves an entity unset when its option isn't configured", () => {
    const entities = customEntitiesFromConfig({});
    expect(entities.print_progress).toBeUndefined();
    expect(entities.remaining_time).toBeUndefined();
  });
});
