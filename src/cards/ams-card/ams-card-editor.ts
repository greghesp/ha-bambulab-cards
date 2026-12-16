import { AMS_CARD_EDITOR_NAME } from "./const";
import { MANUFACTURER, AMS_MODELS, AMS_3H_MODEL, AMS_LITE_MODEL, AMS_3H_3P_TRAYS } from "../../const";
import { state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { LitElement, html, nothing } from "lit";
import memoizeOne from "memoize-one";
import { resolveInfoOptions } from "../../utils/info-options";
import { findConnectedNozzleEntity } from "../shared-components/nozzle-badge/nozzle-badge";

// https://www.home-assistant.io/docs/blueprint/selectors/#select-selector
const filterCombinations = AMS_MODELS.map((model) => ({
  manufacturer: MANUFACTURER,
  model: model,
}));

@customElement(AMS_CARD_EDITOR_NAME)
export class AmsCardEditor extends LitElement {
  @state() private _config?;
  @state() private hass: any;

  public setConfig(config): void {
    this._config = config;
  }

  // The AMS 3H and AMS 3P have more than four trays
  private _schema = memoizeOne(
    (
      showHumidity: boolean,
      ams3h3pTrays: number | undefined,
      isAms3h: boolean,
      isAmsLite: boolean,
      dualNozzle: boolean
    ) => [
      {
        name: "ams",
        label: "AMS",
        selector: { device: { filter: filterCombinations } },
      },
      {
        name: "visual",
        type: "expandable",
        title: "Visual",
        expanded: true,
        flatten: true,
        schema: [
          {
            name: "info_bar_options",
            type: "grid",
            flatten: true,
            column_min_width: "100%",
            schema: [
              { name: "subtitle", label: "Title", selector: { text: {} } },
              ...(dualNozzle
                ? [{ name: "show_nozzle", label: "Show nozzle", selector: { boolean: true } }]
                : []),
              ...(ams3h3pTrays
                ? []
                : [
                    { name: "show_temperature", label: "Show temperature", selector: { boolean: true } },
                    { name: "show_humidity", label: "Show humidity", selector: { boolean: true } },
                  ]),
            ],
          },
          ...(showHumidity
            ? [
                // The AMS Lite has no humidity sensor, and the AMS 3H already shows percentages
                ...(isAms3h || isAmsLite
                  ? []
                  : [
                      {
                        name: "show_humidity_percentage",
                        label: "Show Humidity as Percentage",
                        selector: { boolean: {} },
                        default: true,
                      },
                    ]),
              ]
            : []),
          {
            name: "show_remaining",
            label: "Show remaining percentage",
            selector: { boolean: true },
          },
          {
            name: "show_empty_label",
            label: "Show label on empty slots",
            selector: { boolean: true },
            default: false,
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
          {
            name: "spool_anim_reflection",
            label: "Active spool animation: Light Reflection",
            selector: { boolean: true },
            default: true,
          },
          {
            name: "spool_anim_wiggle",
            label: "Active spool animation: Wiggle",
            selector: { boolean: true },
            default: false,
          },
        ],
      },
      {
        name: "custom_entities",
        type: "expandable",
        title: "Custom entities",
        expanded: false,
        flatten: true,
        schema: [
          {
            name: "custom_humidity",
            label: "Custom Humidity Sensor in Info Bar",
            selector: { entity: { domain: "sensor" } },
          },
          {
            name: "custom_temperature",
            label: "Custom Temperature Sensor in Info Bar",
            selector: { entity: { domain: "sensor" } },
          },
          ...Array.from({ length: ams3h3pTrays ?? 4 }, (_, i) => i + 1).map((n) => ({
            name: `custom_remaining_${n}`,
            label: `Custom Remaining Sensor (Tray ${n})`,
            selector: { entity: { domain: "sensor" } },
          })),
        ],
      },
    ]
  );


  render() {
    const model = this.hass?.devices?.[this._config?.ams]?.model;
    const ams3h3pTrays = AMS_3H_3P_TRAYS[model];
    const show = resolveInfoOptions(this._config, model === "AMS HT");
    const spoolLabel = this._config?.show_type
      ? this._config?.filament_label === "type"
        ? "type"
        : "name"
      : "none";
    const schema = this._schema(
      show.humidity,
      ams3h3pTrays,
      model === AMS_3H_MODEL,
      model === AMS_LITE_MODEL,
      !!findConnectedNozzleEntity(this.hass, this._config?.ams)
    );

    return html`
      <div>
        <ha-form
          style="--ha-space-6: 8px"
          .hass=${this.hass}
          .data=${{
            ...this._config,
            show_nozzle: show.nozzle,
            show_temperature: show.temperature,
            show_humidity: show.humidity,
            show_remaining: this._config?.show_remaining !== false,
            show_empty_label: this._config?.show_empty_label === true,
            spool_label: spoolLabel,
          }}
          .schema=${schema}
          .computeLabel=${(s) => s.label}
          @value-changed=${this._valueChange}
        ></ha-form>
      </div>
    `;
  }

  private _valueChange(ev: CustomEvent): void {
    const { spool_label, show_info_bar, ...config } = ev.detail.value;
    const nextConfig = {
      ...config,
      show_type: spool_label !== "none",
      ...(spool_label === "none" ? {} : { filament_label: spool_label }),
    };

    const event = new Event("config-changed", {
      bubbles: true,
      composed: true,
    });
    event["detail"] = { config: nextConfig };
    this.dispatchEvent(event);
  }
}
 