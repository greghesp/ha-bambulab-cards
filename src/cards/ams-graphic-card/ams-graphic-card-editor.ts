import { html, LitElement } from "lit";
import { state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { amsDeviceModel, variantFromModel, ams3h3pSlotCount } from "./geo";
import memoizeOne from "memoize-one";

import { AMS_LITE_MODEL, AMS_MODELS, MANUFACTURER } from "../../const";
import { AMS_GRAPHIC_CARD_EDITOR_NAME } from "./const";
import { resolveInfoOptions } from "../../utils/info-options";
import { findConnectedNozzleEntity } from "../shared-components/nozzle-badge/nozzle-badge";

/* The AMS 3H and AMS 3P use vector geometry; only AMS Lite lacks a supported view. */
const AMS_FILTER = AMS_MODELS.filter((m) => m !== AMS_LITE_MODEL).map((model) => ({
  manufacturer: MANUFACTURER,
  model,
}));

@customElement(AMS_GRAPHIC_CARD_EDITOR_NAME)
export class AmsGraphicCardEditor extends LitElement {
  @state() private _config?: any;
  @state() private hass: any;

  // The graphic card's AMS HT picture shows the readings itself
  protected _readingsOnArt = true;
  protected _supportsRemainingSensors = true;

  public setConfig(config: any): void {
    this._config = config;
  }

  private _spoolLabelValue(): string {
    if (this._config?.show_labels === false || this._config?.label_mode === "none") return "none";
    return this._config?.label_mode === "name" ? "name" : "type";
  }

  private _schema = memoizeOne(
    (
      showLabels: boolean,
      slotCount: number,
      isHt: boolean,
      dualNozzle: boolean,
    ): any[] => [
      {
        name: "ams",
        label: "AMS",
        selector: { device: { filter: AMS_FILTER } },
      },
      {
        name: "subtitle",
        label: "Title",
        selector: { text: {} },
      },
      ...(dualNozzle
        ? [
            {
              name: "show_nozzle",
              label: "Show nozzle",
              selector: { boolean: {} },
            },
          ]
        : []),
      ...(slotCount || (isHt && this._readingsOnArt)
        ? []
        : [
            {
              name: "show_temperature",
              label: "Show temperature",
              selector: { boolean: {} },
            },
            {
              name: "show_humidity",
              label: "Show humidity",
              selector: { boolean: {} },
            },
          ]),
      {
        name: "show_remaining",
        label: "Show remaining percentage",
        selector: { boolean: {} },
      },
      {
        name: "spool_label",
        label: "Spool label",
        selector: {
          select: {
            mode: "list",
            options: [
              { label: "Off", value: "none" },
              { label: "Filament type", value: "type" },
              { label: "Filament name", value: "name" },
            ],
          },
        },
      },
      ...(!slotCount && showLabels
        ? [
            {
              name: "show_empty_label",
              label: "Show label on empty slots",
              selector: { boolean: {} },
            },
          ]
        : []),
      ...(slotCount && showLabels
        ? [
            {
              name: "show_empty_label",
              label: "Show label on empty slots",
              selector: { boolean: {} },
            },
          ]
        : []),
      {
        name: "custom_entities",
        type: "expandable",
        title: "Custom entities",
        expanded: false,
        flatten: true,
        schema: [
          {
            name: "custom_temperature",
            label: "Custom temperature sensor",
            selector: { entity: { domain: "sensor" } },
          },
          {
            name: "custom_humidity",
            label: "Custom humidity sensor",
            selector: { entity: { domain: "sensor" } },
          },
          ...Array.from(
            { length: this._supportsRemainingSensors ? slotCount || (isHt ? 1 : 4) : 0 },
            (_, i) => ({
              name: `custom_remaining_${i + 1}`,
              label: `Custom remaining sensor (tray ${i + 1})`,
              selector: { entity: { domain: "sensor" } },
            })
          ),
          ...(slotCount
            ? [
                ...([] as any[]).concat(
                  ...[1, 2].map((zone) =>
                    ["temperature", "humidity"].map((key) => ({
                      name: `zone_${zone}_${key}_entity`,
                      label: `${slotCount === 7 ? `Zone ${zone}` : zone === 1 ? "Right drying zone" : "Left chamber"}: ${key}`,
                      selector: { entity: { domain: "sensor" } },
                    }))
                  )
                ),
              ]
            : []),
        ],
      },
    ]
  );

  protected render() {
    const variantKey = variantFromModel(amsDeviceModel(this.hass?.devices?.[this._config?.ams], this.hass));
    const slotCount = ams3h3pSlotCount(variantKey);
    const show = resolveInfoOptions(this._config, variantKey === "ht", true, this._readingsOnArt);
    const formData = {
      ...this._config,
      show_nozzle: show.nozzle,
      show_temperature: show.temperature,
      show_humidity: show.humidity,
      show_remaining: this._config?.show_remaining !== false,
    };
    const schema = this._schema(
      this._config?.show_labels !== false,
      slotCount,
      variantKey === "ht",
      !!findConnectedNozzleEntity(this.hass, this._config?.ams)
    );

    return html`
      <ha-form
        .hass=${this.hass}
        .data=${{ ...formData, spool_label: this._spoolLabelValue() }}
        .schema=${schema}
        .computeLabel=${(s: any) => s.label}
        @value-changed=${this._valueChange}
      ></ha-form>
    `;
  }

  private _valueChange(ev: CustomEvent): void {
    let config = (ev as any).detail.value;
    const { spool_label, show_info_bar, ...existingConfig } = config;
    config = {
      ...existingConfig,
      show_labels: spool_label !== "none",
      ...(spool_label === "none" ? {} : { label_mode: spool_label }),
    };
    const event = new Event("config-changed", {
      bubbles: true,
      composed: true,
    });
    (event as any).detail = { config };
    this.dispatchEvent(event);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    [AMS_GRAPHIC_CARD_EDITOR_NAME]: AmsGraphicCardEditor;
  }
}
