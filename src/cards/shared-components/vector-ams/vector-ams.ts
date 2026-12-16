import * as helpers from "../../../utils/helpers";
import { property } from "lit/decorators.js";
import { customElement } from "../../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import { consume } from "@lit/context";
import { hassContext } from "../../../utils/context";
import type { Ams3h3pLayout, AmsZone } from "../../ams-card/zones";
import styles from "./vector-ams.styles";
import "../spool/spool";

/* AMS 3H: the back row of two spools beside the dry box, then the front row of five.
   AMS 3P: three spools in back and four in front. */
@customElement("ha-bambulab-vector-ams")
export class VectorAms extends LitElement {
  @property({ attribute: false }) public layout!: Ams3h3pLayout<{ entity_id: string }>;
  @property({ attribute: false }) public zones: AmsZone[] = [];
  @property() public showType;
  @property({ type: Boolean }) public showEmptyLabel = true;
  @property() public filamentLabel: "name" | "type" = "name";
  @property() public spoolAnimReflection;
  @property() public spoolAnimWiggle;
  @property() public showRemaining = true;
  @property() public hideControls: boolean = false;
  @property() public customRemaining: { [entity_id: string]: string } = {};

  @consume({ context: hassContext, subscribe: true })
  private hass;

  static styles = styles;

  #renderSpool(spool: { entity_id: string }, classType: string) {
    return html`
      <ha-bambulab-spool
        class="${classType}"
        .key="${spool.entity_id}"
        .entity_id="${spool.entity_id}"
        .remaining_entity=${this.customRemaining?.[spool.entity_id]}
        .show_type=${this.showType}
        .show_empty_label=${this.showEmptyLabel}
        .type_display_mode=${this.filamentLabel}
        .spool_anim_reflection=${this.spoolAnimReflection}
        .spool_anim_wiggle=${this.spoolAnimWiggle}
        .show_remaining=${this.showRemaining}
        .hideControls=${this.hideControls}
      ></ha-bambulab-spool>
    `;
  }

  #renderZoneReadings(zones: AmsZone[]) {
    return html`<div class="ams3p-zone-readings">
      ${zones.map((zone) => {
        const temperature = zone.temperature && this.hass?.states?.[zone.temperature.entity_id];
        const humidity = zone.humidity && this.hass?.states?.[zone.humidity.entity_id];
        const hasTemperature = temperature && !["unavailable", "unknown", ""].includes(temperature.state);
        const hasHumidity = humidity && !["unavailable", "unknown", ""].includes(humidity.state);
        if (!hasTemperature && !hasHumidity) return nothing;
        return html`<div class="ams3p-zone-readings-group">
          ${zones.length > 1 ? html`<span class="ams3p-zone-name">Z${zone.zone}</span>` : nothing}
          ${hasTemperature
            ? html`<span
                class="ams3p-zone-reading"
                title="Zone ${zone.zone} temperature"
                @click=${() => helpers.showEntityMoreInfo(this, zone.temperature!)}
              ><span>${this.hass.formatEntityState(temperature).replace(/\s/g, "")}</span></span>`
            : nothing}
          ${hasHumidity
            ? html`<span
                class="ams3p-zone-reading"
                title="Zone ${zone.zone} humidity"
                @click=${() => helpers.showEntityMoreInfo(this, zone.humidity!)}
              ><span>${this.hass.formatEntityState(humidity)}</span></span>`
            : nothing}
        </div>`;
      })}
    </div>`;
  }

  /* One dry box reading; nothing while its sensor has no value */
  #renderDryBoxReading(entity: helpers.Entity | undefined, label: string, stripWhitespace = false) {
    const stateObj = entity ? this.hass?.states?.[entity.entity_id] : undefined;
    if (!stateObj || ["unavailable", "unknown", ""].includes(stateObj.state)) return nothing;
    const formattedValue = this.hass.formatEntityState(stateObj);
    const value = stripWhitespace ? formattedValue.replace(/\s/g, "") : formattedValue;
    const open = () => helpers.showEntityMoreInfo(this, entity!);
    return html`<span
      class="dry-box-reading"
      role="button"
      tabindex="0"
      title="${label}: ${value}"
      aria-label="${label}: ${value}"
      @click=${open}
      @keydown=${(ev: KeyboardEvent) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          open();
        }
      }}
    >
      <span>${value}</span>
    </span>`;
  }

  /* The AMS 3H's dry box, whose drying time left, temperature and humidity sit above its two
     spools */
  #renderDryBox(dryBox: NonNullable<Ams3h3pLayout<{ entity_id: string }>["dryBox"]>, spoolClass: string) {
    const zone = dryBox.zone;
    const drying = Number(this.hass?.states?.[zone.dryingTime?.entity_id ?? ""]?.state) > 0;
    return html`
      <div class="dry-box ${drying ? "drying" : ""}">
        <div class="dry-box-spools">
          ${dryBox.spools.map((spool) => this.#renderSpool(spool, spoolClass))}
        </div>
      </div>
      <div class="dry-box-readings">
        ${drying
          ? html`<span class="drying-label">Drying</span>${this.#renderDryBoxReading(zone.dryingTime, "Drying time left")}`
          : nothing}
        ${this.#renderDryBoxReading(zone.temperature, "Dry box temperature", true)}
        ${this.#renderDryBoxReading(zone.humidity, "Dry box humidity")}
      </div>
    `;
  }

  render() {
    if (!this.layout) return nothing;
    const spoolClass = `ha-bambulab-spool ${this.layout.dryBox ? "ams3h" : "ams3p"}`;
    const sideZones = this.layout.dryBox
      ? this.zones.filter((zone) => zone.zone !== this.layout.dryBox?.zone.zone)
      : this.zones;
    return html`
      <div class="vector-ams-layout">
        <div class="vector-ams-row back ${this.showType ? "has-spool-labels" : ""}">
          ${sideZones.length ? this.#renderZoneReadings(sideZones) : nothing}
          ${this.layout.back.map((spool) => this.#renderSpool(spool, spoolClass))}
          ${this.layout.dryBox ? this.#renderDryBox(this.layout.dryBox, spoolClass) : nothing}
        </div>
        <div class="vector-ams-row front">
          ${this.layout.front.map((spool) => this.#renderSpool(spool, spoolClass))}
        </div>
      </div>
    `;
  }
}
