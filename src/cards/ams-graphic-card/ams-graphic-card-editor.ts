import { html, LitElement } from "lit";
import { state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { amsDeviceModel, variantFromModel, ams3h3pSlotCount } from "./geo";
import memoizeOne from "memoize-one";

import { AMS_LITE_MODEL, AMS_MODELS, MANUFACTURER } from "../../const";
import { AMS_GRAPHIC_CARD_EDITOR_NAME } from "./const";

/* The AMS 3H and AMS 3P use vector geometry; only AMS Lite lacks a supported view. */
const AMS_FILTER = AMS_MODELS.filter((m) => m !== AMS_LITE_MODEL).map((model) => ({
  manufacturer: MANUFACTURER,
  model,
}));

@customElement(AMS_GRAPHIC_CARD_EDITOR_NAME)
export class AmsGraphicCardEditor extends LitElement {
  @state() private _config?: any;
  @state() private hass: any;

  public setConfig(config: any): void {
    this._config = config;
  }

  private _spoolLabelValue(): string {
    if (this._config?.show_labels === false || this._config?.label_mode === "none") return "none";
    return this._config?.label_mode === "name" ? "name" : "type";
  }

  private _schema = memoizeOne(
    (
      showInfoBar: boolean,
      showLabels: boolean,
      slotCount: number,
    ): any[] => [
      {
        name: "ams",
        label: "AMS",
        selector: { device: { filter: AMS_FILTER } },
      },
      ...(slotCount
        ? []
        : [
            {
              name: "show_info_bar",
              label: "Show info bar",
              selector: { boolean: {} },
            },
          ]),
      ...(showInfoBar
        ? [
            {
              name: "subtitle",
              label: "Show title",
              selector: { text: {} },
            },
          ]
        : []),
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
    const slotCount = ams3h3pSlotCount(
      variantFromModel(amsDeviceModel(this.hass?.devices?.[this._config?.ams], this.hass))
    );
    const showInfoBar = slotCount > 0 || this._config?.show_info_bar !== false;
    const formData = { ...this._config, show_info_bar: showInfoBar };
    const schema = this._schema(
      showInfoBar,
      this._config?.show_labels !== false,
      slotCount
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
    if (config.subtitle !== this._config?.subtitle) {
      config = { ...config, show_title: !!config.subtitle };
    }
    const { spool_label, ...existingConfig } = config;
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
