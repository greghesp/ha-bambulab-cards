import { AMS_CARD_EDITOR_NAME } from "./const";
import { MANUFACTURER, AMS_MODELS, AMS_3H_MODEL, AMS_LITE_MODEL, AMS_3H_3P_TRAYS } from "../../const";
import { state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { LitElement, html, nothing } from "lit";
import memoizeOne from "memoize-one";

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
      showInfoBar: boolean,
      ams3h3pTrays: number | undefined,
      isAms3h: boolean,
      isAmsLite: boolean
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
              ...(ams3h3pTrays
                ? []
                : [{ name: "show_info_bar", label: "Show Info Bar", selector: { boolean: true } }]),
              ...(showInfoBar
                ? [{ name: "subtitle", label: "Title", selector: { text: {} } }]
                : []),
            ],
          },
          ...(showInfoBar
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
    const showInfoBar = !!ams3h3pTrays || this._config?.show_info_bar !== false;
    const spoolLabel = this._config?.show_type
      ? this._config?.filament_label === "type"
        ? "type"
        : "name"
      : "none";
    const schema = this._schema(
      showInfoBar,
      ams3h3pTrays,
      model === AMS_3H_MODEL,
      model === AMS_LITE_MODEL
    );

    return html`
      <div>
        <ha-form
          style="--ha-space-6: 8px"
          .hass=${this.hass}
          .data=${{ ...this._config, show_info_bar: showInfoBar, spool_label: spoolLabel }}
          .schema=${schema}
          .computeLabel=${(s) => s.label}
          @value-changed=${this._valueChange}
        ></ha-form>
      </div>
    `;
  }

  private _valueChange(ev: CustomEvent): void {
    const { spool_label, ...config } = ev.detail.value;
    const nextConfig = {
      ...config,
      ...(config.show_info_bar === false ? { subtitle: "" } : {}),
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
 