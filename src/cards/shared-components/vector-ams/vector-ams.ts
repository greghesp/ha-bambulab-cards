import * as helpers from "../../../utils/helpers";
import { property } from "lit/decorators.js";
import { customElement } from "../../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import { consume } from "@lit/context";
import { hassContext } from "../../../utils/context";
import type { RackAmsLayout } from "../../ams-card/zones";
import styles from "./vector-ams.styles";
import "../spool/spool";

/* AMS 3H: the back row of two spools beside the dry box, then the front row of five.
   AMS 3P: three spools in back and four in front. */
@customElement("ha-bambulab-vector-ams")
export class VectorAms extends LitElement {
  @property({ attribute: false }) public layout!: RackAmsLayout<{ entity_id: string }>;
  @property() public showType;
  @property() public spoolAnimReflection;
  @property() public spoolAnimWiggle;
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
        .spool_anim_reflection=${this.spoolAnimReflection}
        .spool_anim_wiggle=${this.spoolAnimWiggle}
        .hideControls=${this.hideControls}
      ></ha-bambulab-spool>
    `;
  }

  /* One dry box reading; nothing while its sensor has no value */
  #renderDryBoxReading(entity: helpers.Entity | undefined, icon: string, label: string) {
    const stateObj = entity ? this.hass?.states?.[entity.entity_id] : undefined;
    if (!stateObj || ["unavailable", "unknown", ""].includes(stateObj.state)) return nothing;
    const value = this.hass.formatEntityState(stateObj);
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
      <ha-icon
        icon=${icon}
        aria-hidden="true"
        style="color: ${icon === "mdi:thermometer" ? "#e53935" : icon === "mdi:water" ? "#2196f3" : "inherit"}"
      ></ha-icon><span>${value}</span>
    </span>`;
  }

  /* The AMS 3H's dry box, whose drying time left, temperature and humidity sit above its two
     spools */
  #renderDryBox(dryBox: NonNullable<RackAmsLayout<{ entity_id: string }>["dryBox"]>, spoolClass: string) {
    const zone = dryBox.zone;
    const drying = Number(this.hass?.states?.[zone.dryingTime?.entity_id ?? ""]?.state) > 0;
    return html`
      <div class="dry-box ${drying ? "drying" : ""}" title="Dry box (zone ${zone.zone})">
        <div class="dry-box-head">
          ${drying
            ? this.#renderDryBoxReading(zone.dryingTime, "mdi:heat-wave", "Drying time left")
            : html`<span class="dry-box-name">Dry box</span>`}
          <span class="dry-box-readings">
            ${this.#renderDryBoxReading(zone.temperature, "mdi:thermometer", "Dry box temperature")}
            ${this.#renderDryBoxReading(zone.humidity, "mdi:water", "Dry box humidity")}
          </span>
        </div>
        <div class="dry-box-spools">
          ${dryBox.spools.map((spool) => this.#renderSpool(spool, spoolClass))}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.layout) return nothing;
    const spoolClass = `ha-bambulab-spool ${this.layout.dryBox ? "ams3h" : "ams3p"}`;
    return html`
      <div class="vector-ams-layout">
        <div class="vector-ams-row back">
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
