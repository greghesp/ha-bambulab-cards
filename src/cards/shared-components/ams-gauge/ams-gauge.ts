import { html, LitElement, nothing } from "lit";
import { property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement } from "../../../utils/custom-element";
import { getEmptyTrayLabel } from "../../../utils/helpers";
import { readSlot } from "../../ams-graphic-card/trays";
import { renderSpoolGauge } from "../spool/spool-gauge";
import "../ams-popup/ams-popup";
import styles from "./ams-gauge.styles";

/* The circular gauges of an AMS's trays, shared by the gauge card and the print status card */
@customElement("ha-bambulab-ams-gauges")
export class AmsGauges extends LitElement {
  @property({ attribute: false }) public hass: any;
  // Tray entity ids in slot order; "" leaves a slot empty
  @property({ attribute: false }) public trays: string[] = [];
  @property({ type: Boolean }) public single = false;
  @property() public labelMode: "type" | "name" | "none" = "type";
  @property({ type: Boolean }) public showRemaining = true;
  @property({ type: Boolean }) public showEmptyLabel = false;
  @property({ type: Boolean }) public hideControls = false;
  // Size the gauges to the height available, rather than letting the card grow
  @property({ type: Boolean, reflect: true }) public fit = false;

  static styles = styles;

  #popup(entityId: string, content: unknown) {
    return html`<ams-popup .hass=${this.hass} .entity_id=${entityId} .hideControls=${this.hideControls}>${content}</ams-popup>`;
  }

  render() {
    // With a single spool the whole visual opens the popup, not just the gauge
    const wholeVisual = this.single && this.trays.length === 1 && !!this.trays[0];
    const gauges = html`<div class="gauges ${this.single ? "single" : ""}">
      ${this.trays.map((entityId, index) => this.#renderGauge(entityId, index + 1, !wholeVisual))}
    </div>`;
    return wholeVisual ? this.#popup(this.trays[0], gauges) : gauges;
  }

  #renderGauge(entityId: string, number: number, withPopup: boolean) {
    const slot = readSlot(this.hass, entityId);
    const amount = slot.empty
      ? 0
      : slot.remain < 0
        ? 95
        : 20 + (Math.max(0, Math.min(100, slot.remain)) / 100) * 75;
    const label = slot.empty
      ? getEmptyTrayLabel(this.hass, entityId)
      : this.labelMode === "name"
        ? slot.name || slot.type
        : slot.type;
    const percent = slot.empty ? (slot.missing ? "—" : "/") : slot.remain < 0 ? "?" : `${Math.round(slot.remain)}%`;

    const gauge = html`<button
      class="gauge ${slot.active ? "active" : ""}"
      type="button"
      data-tray-entity=${entityId || nothing}
      aria-label=${`Tray ${number}: ${label || percent}`}
      ?disabled=${!entityId}
    >
      <span class="gauge-visual">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          ${unsafeSVG(
            `<g transform="translate(60 60)">${renderSpoolGauge({
              slot: number,
              colors: [slot.color],
              amount,
              empty: slot.empty,
              offline: slot.missing,
              percentage: this.showRemaining ? percent : "",
              percentageY: 38,
              active: slot.active,
            })}</g>`
          )}
        </svg>
      </span>
      ${this.labelMode !== "none" && (!slot.empty || this.showEmptyLabel)
        ? html`<span class="gauge-label">${label}</span>`
        : nothing}
    </button>`;

    return withPopup && entityId ? this.#popup(entityId, gauge) : gauge;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-bambulab-ams-gauges": AmsGauges;
  }
}
