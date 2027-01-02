import { afterEach, expect, it, vi } from "vitest";
import { AMSPopup } from "../../src/cards/shared-components/ams-popup/ams-popup";

afterEach(() => document.body.replaceChildren());

async function openPopup() {
  const entity = (entity_id: string, translation_key: string, device_id = "printer") => ({
    entity_id,
    translation_key,
    device_id,
    platform: "bambu_lab",
  });
  const entities = {
    spool: entity("spool", "external_spool", "holder"),
    "button.again": entity("button.again", "retry_load_filament"),
    "button.finish": entity("button.finish", "done_load_filament"),
    "button.other": entity("button.other", "done_load_filament", "other"),
    encrypted: entity("encrypted", "mqtt_encryption"),
    developer: entity("developer", "developer_lan_mode"),
  };
  const states = {
    spool: {
      state: "PLA",
      attributes: { filament_id: "A", type: "PLA", color: "#123456FF", active: false },
    },
    "button.again": { state: "unknown" },
    "button.finish": { state: "unknown" },
    "button.other": { state: "unknown" },
    encrypted: { state: "off" },
    developer: { state: "off" },
  };
  const callService = vi
    .fn()
    .mockResolvedValue({ response: { A: { name: "PLA", filament_type: "PLA" } } });
  const popup = new AMSPopup();
  Object.assign(popup, {
    entity_id: "spool",
    hass: { entities, states, devices: { holder: { via_device_id: "printer" } }, callService },
  });
  document.body.append(popup);
  await popup.updateComplete;
  const root = popup.shadowRoot!;
  const button = (id: string) => root.querySelector<HTMLButtonElement>(`#${id}`);
  root.querySelector<HTMLElement>(".popup-action-container")!.click();
  await vi.waitFor(() => expect(root.querySelector("ha-dialog")).not.toBeNull());
  callService.mockClear();
  const update = async () => {
    popup.requestUpdate();
    await popup.updateComplete;
  };
  return { popup, root, button, entities, states, callService, update };
}

it("responds only to a click on the current printer's prompt during loading", async () => {
  const { button, states, callService, update } = await openPopup();
  states["button.again"].state = states["button.finish"].state = "unavailable";
  await update();
  expect(button("done-load")).toBeNull();
  button("load")!.click();
  states["button.again"].state = states["button.finish"].state = "unknown";
  await update();
  expect(button("load")).toBeNull();
  expect(callService).toHaveBeenCalledTimes(1);
  button("done-load")!.click();
  expect(callService).toHaveBeenLastCalledWith("button", "press", { entity_id: "button.finish" });
  states["button.again"].state = states["button.finish"].state = "unavailable";
  await update();
  expect(button("done-load")).toBeNull();
  expect(button("load")).not.toBeNull();
});

it("waits for the printer even after the service resolves, then allows a new prompt", async () => {
  const { button, states, callService, update } = await openPopup();
  button("done-load")!.click();
  await callService.mock.results[0].value;
  await update();
  button("retry-load")!.click();
  expect(callService).toHaveBeenCalledTimes(1);
  states["button.again"].state = states["button.finish"].state = "unavailable";
  await update();
  states["button.again"].state = states["button.finish"].state = "unknown";
  await update();
  expect(button("retry-load")!.disabled).toBe(false);
});

it("recovers if the printer never clears the prompt", async () => {
  const { button, callService, update } = await openPopup();
  vi.useFakeTimers();
  try {
    button("retry-load")!.click();
    await callService.mock.results[0].value;
    await update();
    expect(button("done-load")!.disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(10000);
    expect(button("done-load")!.disabled).toBe(false);
    expect(callService).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("ignores missing registry and state entries", async () => {
  const { button, states, entities, update } = await openPopup();
  Reflect.deleteProperty(entities, "button.finish");
  Reflect.deleteProperty(states, "button.again");
  await update();
  expect(button("done-load")).toBeNull();
  expect(button("retry-load")).toBeNull();
});

it("prevents duplicate answers and reports failed retries", async () => {
  const { button, root, callService } = await openPopup();
  callService.mockRejectedValueOnce(new Error("offline"));
  button("retry-load")!.click();
  button("done-load")!.click();
  expect(callService).toHaveBeenCalledTimes(1);
  expect(callService).toHaveBeenCalledWith("button", "press", { entity_id: "button.again" });
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
  expect(button("retry-load")!.disabled).toBe(false);
});

it("honours control restrictions, missing buttons and ordinary AMS trays", async () => {
  const { popup, button, states, entities, callService, update } = await openPopup();
  const done = button("done-load")!;
  expect(done).not.toBeNull();
  states["button.finish"].state = "unavailable";
  done.click();
  expect(callService).not.toHaveBeenCalled();
  await update();
  expect(button("done-load")).toBeNull();
  expect(button("retry-load")).not.toBeNull();
  popup.hideControls = true;
  await update();
  expect(button("retry-load")).toBeNull();
  popup.hideControls = false;
  states.encrypted.state = "on";
  await update();
  expect(button("retry-load")).toBeNull();
  states.encrypted.state = "off";
  entities.spool.translation_key = "tray";
  await update();
  expect(button("retry-load")).toBeNull();
});
