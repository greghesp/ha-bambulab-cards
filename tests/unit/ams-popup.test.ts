import { afterEach, expect, it, vi } from "vitest";
import { AMSPopup } from "../../src/cards/shared-components/ams-popup/ams-popup";

afterEach(() => document.body.replaceChildren());

async function openPopup(color: string, hideControls = false, empty = false) {
  const profile = {
    filament_type: "PETG",
    name: "Generic PETG",
    nozzle_temperature_range_low: 220,
    nozzle_temperature_range_high: 260,
  };
  const callService = vi
    .fn()
    .mockResolvedValue({ response: { A: profile, B: { ...profile, name: "Other PETG" } } });
  const popup = new AMSPopup();
  Object.assign(popup, {
    entity_id: "tray",
    hideControls,
    hass: {
      entities: { tray: { platform: "bambu_lab" } },
      states: {
        tray: {
          attributes: {
            color,
            empty,
            type: "PETG",
            filament_id: "A",
            nozzle_temp_min: 220,
            nozzle_temp_max: 260,
          },
        },
      },
      callService,
    },
  });
  document.body.append(popup);
  await popup.updateComplete;
  const root = popup.shadowRoot!;
  root.querySelector<HTMLElement>(".popup-action-container")!.click();
  await vi.waitFor(() => expect(root.querySelector("ha-dialog")).not.toBeNull());
  return { popup, root, callService };
}

it.each(["00000000", "12345680", "000000FF"])(
  "preserves %s when changing profiles",
  async (color) => {
    const { popup, root, callService } = await openPopup(`#${color}`);
    expect(root.querySelector("#confirm")).toBeNull();
    const select = root.querySelector<HTMLSelectElement>("select.filament-name")!;
    select.value = "B";
    select.dispatchEvent(new Event("change"));
    await popup.updateComplete;
    root.querySelector<HTMLElement>("#confirm")!.click();
    expect(callService).toHaveBeenCalledWith(
      "bambu_lab",
      "set_filament",
      expect.objectContaining({
        tray_info_idx: "B",
        tray_color: color,
      })
    );
  }
);

it("shows clear filament, resets the picker and allows explicit opaque black", async () => {
  const { popup, root, callService } = await openPopup("#00000000");
  const picker = root.querySelector<HTMLInputElement>('input[type="color"]')!;
  expect(picker.value).toBe("#dfe8ec");
  expect(picker.parentElement!.textContent).toContain("Clear");
  const pickBlack = async () => {
    picker.value = "#000000";
    picker.dispatchEvent(new Event("input"));
    await popup.updateComplete;
  };
  await pickBlack();
  root.querySelector<HTMLElement>("#reset")!.click();
  await popup.updateComplete;
  expect(picker.value).toBe("#dfe8ec");
  expect(root.querySelector("#confirm")).toBeNull();
  await pickBlack();
  root.querySelector<HTMLElement>("#confirm")!.click();
  expect(callService).toHaveBeenCalledWith(
    "bambu_lab",
    "set_filament",
    expect.objectContaining({ tray_color: "000000FF" })
  );
});

it("only labels loaded clear filament in read-only mode", async () => {
  const loaded = await openPopup("#00000000", true);
  expect(loaded.root.querySelector(".div4 span")!.textContent).toContain("Clear");
  const empty = await openPopup("#00000000", true, true);
  expect(empty.root.querySelector(".div4 span")!.textContent).not.toContain("Clear");
});
