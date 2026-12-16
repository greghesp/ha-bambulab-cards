import * as helpers from "../../utils/helpers";
import { state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import { provide } from "@lit/context";

import { registerCustomCard } from "../../utils/custom-cards";
import { INTEGRATION_DOMAIN, MANUFACTURER, AMS_MODELS, AMS_3H_3P_TRAYS } from "../../const";
import { AMS_CARD_EDITOR_NAME, AMS_CARD_NAME } from "./const";
import styles from "./card.styles";
import "./vector-ams-card/vector-ams-card";
import { AmsZone, findAmsZones, layoutAms3h3p } from "./zones";
import { findConnectedNozzleEntity } from "../shared-components/nozzle-badge/nozzle-badge";
import { entitiesContext, hassContext, showInfoBarContext } from "../../utils/context";
import { resolveInfoOptions } from "../../utils/info-options";

registerCustomCard({
  type: AMS_CARD_NAME,
  name: "Bambu Lab AMS Spool Card",
  description: "Card for AMS entity",
});

const ENTITYLIST: string[] = [
  "ams_temp",
  "custom_humidity",
  "humidity",         // Percentage; not every printer firmware reports it
  "humidity_index",
  "tray_1",
  "tray_2",
  "tray_3",
  "tray_4",
  "tray_5",           // AMS 3H and AMS 3P only, as are trays 6-9
  "tray_6",
  "tray_7",
  "tray_8",
  "tray_9",
  "remaining_drying_time", // AMS 2 Pro and AMS HT; the AMS 3H's are per zone
  "ams_heater_power",   // External AMS heater/dryer on a smart plug
  "ams_heater_drying",
];

// The most trays any AMS has (the AMS 3H)
const MAX_TRAYS = 9;
const TRAY_NUMBERS = Array.from({ length: MAX_TRAYS }, (_, i) => i + 1);

@customElement(AMS_CARD_NAME)
export class AMS_CARD extends LitElement {
  // private property
  @state() private _subtitle;
  @state() private _deviceId: any;
  @state() private _states;
  @state() private _showType;
  @state() private _showEmptyLabel = false;
  @state() private _filamentLabel: "name" | "type" = "name";
  @state() private _spoolAnimReflection;
  @state() private _spoolAnimWiggle;
  @state() private _showRemaining = true;
  private _entityList: { [key: string]: helpers.Entity } = {};
  private _trays: { tray: number; spool: helpers.Entity }[] = [];
  private _zonesKey?: string;
  // The AMS device the entity list was built for. Cleared when the device disappears (e.g. the
  // AMS is disconnected and removed from the registry) so it's rebuilt when the device returns.
  private _builtForDeviceId?: string;

  @provide({ context: hassContext })
  @state()
  private _hass?;

  @provide({ context: entitiesContext })
  private _entities;

  @provide({ context: showInfoBarContext })
  @state()
  private _showInfoBar: { [key: string]: any } = {};

  private _showHumidityPercentage = true;
  private _config;
  private _customHumidity;
  private _customTemperature;
  @state() private _customRemaining: (string | undefined)[] = [];

  static styles = styles;

  private _device() {
    return this._hass?.devices?.[this._deviceId];
  }

  private _pickMockAmsDevice(hass): string | undefined {
    let selectedId: string | undefined;
    let selectedTrayCount = -1;
    const enabledEntities: { [entityId: string]: any } = {};
    for (const [entityId, entity] of Object.entries<any>(hass.entities || {})) {
      if (!entity.disabled_by) enabledEntities[entityId] = entity;
    }
    const enabledHass = { ...hass, entities: enabledEntities };

    for (const [deviceId, device] of Object.entries<any>(hass.devices || {})) {
      if (
        device.disabled_by ||
        device.manufacturer !== MANUFACTURER ||
        !AMS_MODELS.includes(device.model)
      ) {
        continue;
      }

      const entities = helpers.getBambuDeviceEntities(enabledHass, deviceId, ENTITYLIST);
      const trayCount = TRAY_NUMBERS.filter((number) => entities[`tray_${number}`]?.entity_id).length;
      if (trayCount > selectedTrayCount) {
        selectedId = deviceId;
        selectedTrayCount = trayCount;
      }
    }

    return selectedId;
  }

  /* The AMS 3H or AMS 3P, which are laid out like the unit */
  private _isAms3h3p(): boolean {
    return this._device()?.model in AMS_3H_3P_TRAYS;
  }

  public getLayoutOptions() {
    // The AMS 3H and AMS 3P show their spools in two rows (taller with the filament names under
    // them), plus the AMS 3H's dry box readings.
    const isAms3h3p = this._isAms3h3p();
    const hasTitle = typeof this._showInfoBar.title === "string" && !!this._showInfoBar.title.trim();
    var rows = isAms3h3p ? (this._showType ? 5 : 4) : 3;
    if (isAms3h3p ? hasTitle : this._showInfoBar.active) {
      rows++;
    }

    var columns = 4;
    if (this._device()?.model === "AMS HT") {
      columns = 1;
    }

    return {
      grid_rows: rows,
      grid_columns: columns,
      grid_min_rows: rows,
      grid_min_columns: columns,
    };
  }

  /* The AMS HT's options depend on the model, which is only known once the device is */
  #updateInfoOptions() {
    const show = resolveInfoOptions(this._config, this._device()?.model === "AMS HT");
    Object.assign(this._showInfoBar, {
      showTitle: show.title,
      temperature: show.temperature,
      humidity: show.humidity,
      nozzle: show.nozzle,
      active: show.any,
    });
  }

  setConfig(config) {
    if (!config.ams) {
      throw new Error("You need to select an AMS");
    }

    this._deviceId = config.ams;
    this._config = config;
    this._showInfoBar["title"] = config.subtitle === "" ? nothing : config.subtitle;
    this.#updateInfoOptions();
    this._showType = config.show_type ? true : false;
    this._showEmptyLabel = config.show_empty_label === true;
    this._filamentLabel = config.filament_label === "type" ? "type" : "name";
    this._spoolAnimReflection = (config.spool_anim_reflection == undefined) ? true : config.spool_anim_reflection;
    this._spoolAnimWiggle = config.spool_anim_wiggle == undefined ? false : config.spool_anim_wiggle;
    this._showRemaining = config.show_remaining !== false;
    this._showHumidityPercentage = (config.show_humidity_percentage == undefined) ? true : config.show_humidity_percentage;
    this._customHumidity = config.custom_humidity === "" ? nothing : config.custom_humidity;
    this._customTemperature =
      config.custom_temperature === "" ? nothing : config.custom_temperature;
    this._customRemaining = TRAY_NUMBERS.map((n) => config[`custom_remaining_${n}`] || undefined);

    // The entity list depends on the config, so rebuild it to show a change made in the editor.
    this._builtForDeviceId = undefined;
    if (this._hass) {
      this.hass = this._hass;
    }
  }

  set hass(hass) {
    if (!hass) return;

    this._hass = hass;
    this._states = hass.states;

    if (this._deviceId === "MOCK") {
      this._deviceId = this._pickMockAmsDevice(hass) || "MOCK";
    }

    // The configured AMS may not exist (yet), e.g. after it was disconnected from the printer.
    // Don't throw: an error here makes Home Assistant drop the whole dashboard section.
    const device = this._device();
    if (!device) {
      this._builtForDeviceId = undefined;
      return;
    }
    if (this._builtForDeviceId !== this._deviceId) {
      this._builtForDeviceId = this._deviceId;
      this._zonesKey = undefined;
      this._entityList = helpers.getBambuDeviceEntities(hass, this._deviceId, ENTITYLIST);
      // The AMS Lite has no humidity or temperature sensor, so any reading reported for it is not
      // real. Leave them out; a custom sensor set in the card config is still shown.
      const model = this._hass.devices[this._deviceId].model.toUpperCase();
      if (model === "AMS LITE") {
        const { humidity, humidity_index, ams_temp, ...rest } = this._entityList;
        this._entityList = rest;
      }

      // Set custom entities
      for (const key in hass.entities) {
        const value = hass.entities[key];
        if (value.entity_id === this._customTemperature) {
          this._entityList["ams_temp"] = value; // Replace normal temp sensor, if present.
        }
        if (value.entity_id === this._customHumidity) {
          // Replace both normal humidity sensors.
          this._entityList["humidity_index"] = value;
          this._entityList["humidity"] = value;
        }
      }

      // Trays that don't exist on this AMS are left out
      this._trays = TRAY_NUMBERS
        .map((n) => ({ tray: n, spool: this._entityList[`tray_${n}`] }))
        .filter((t) => t.spool?.entity_id);

      // Convert data to form rest of the cards are expecting.
      this._entities = {
        humidity:
          (this._showHumidityPercentage && this._entityList["humidity"]) ||
          this._entityList["humidity_index"],
        // Sets the humidity icon's colour, also while the percentage is shown.
        humidityIndex: this._entityList["humidity_index"],
        temperature: this._entityList["ams_temp"],
        heaterPower: this._entityList["ams_heater_power"],
        heaterDrying: this._entityList["ams_heater_drying"],
        spools: this._trays.map((t) => t.spool),
        zones: [],
        dryingTime: this._isAms3h3p() ? undefined : this._entityList["remaining_drying_time"],
        type: device.model?.toUpperCase() ?? "",
        // Which nozzle this AMS feeds, on printers with two
        nozzle: findConnectedNozzleEntity(hass, this._deviceId),
      };
      this.#updateInfoOptions();
    }

    if (this._isAms3h3p()) {
      this.#updateAms3h3pZones(hass);
    }
  }

  /* The zones stand in for the cabinet humidity and temperature, and the AMS 3H's dry box
     (the smaller zone) is drawn with its spools. The zones' trays come from the printer and can
     change, or be missing while it's offline, so they're re-read on every update and the layout
     is rebuilt only when they change. */
  #updateAms3h3pZones(hass) {
    const zones = findAmsZones(hass, this._deviceId);
    const key = JSON.stringify(zones.map((z) => [z.zone, z.slots, z.humidity?.entity_id, z.temperature?.entity_id, z.dryingTime?.entity_id]));
    if (key === this._zonesKey) return;
    this._zonesKey = key;
    this._entities = { ...this._entities, zones, ams3h3pLayout: this.#ams3h3pLayout(zones) };
  }

  /* The back row, the AMS 3H's dry box and the front row, laid out like the unit */
  #ams3h3pLayout(zones: AmsZone[]) {
    return layoutAms3h3p(this._device()?.model, this._trays, zones);
  }

  render() {
    if (!this._device()) {
      return html`
        <ha-card class="ha-bambulab-ams-card-unavailable">
          <div class="unavailable">AMS not available</div>
        </ha-card>
      `;
    }

    // Custom remaining sensors are configured per tray; key them by the tray's entity.
    const customRemaining = {};
    TRAY_NUMBERS.forEach((n) => {
      const tray = this._entityList[`tray_${n}`]?.entity_id;
      if (tray && this._customRemaining[n - 1]) {
        customRemaining[tray] = this._customRemaining[n - 1];
      }
    });
    return html`
      <vector-ams-card
        .customRemaining=${customRemaining}
        .showType=${this._showType}
        .showEmptyLabel=${this._showEmptyLabel}
        .filamentLabel=${this._filamentLabel}
        .spoolAnimReflection=${this._spoolAnimReflection}
        .spoolAnimWiggle=${this._spoolAnimWiggle}
        .showRemaining=${this._showRemaining}
      />
    `;
  }

  public static async getConfigElement() {
    await import("./ams-card-editor");
    return document.createElement(AMS_CARD_EDITOR_NAME);
  }

  static getStubConfig() {
    return {
      entity: "",
      header: "",
      subtitle: "",
      ams: "MOCK",
    };
  }
}