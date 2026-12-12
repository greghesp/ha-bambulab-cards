import { css, html, nothing, TemplateResult } from "lit";
import { customElement } from "../../utils/custom-element";
import { registerCustomCard } from "../../utils/custom-cards";
import { getEmptyTrayLabel } from "../../utils/helpers";
import { resolveInfoOptions } from "../../utils/info-options";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { renderSpoolGauge } from "../shared-components/spool/spool-gauge";
import { ams3h3pSlotCount } from "../ams-graphic-card/geo";
import graphicStyles from "../ams-graphic-card/card.styles";
import { AmsGraphicCard } from "../ams-graphic-card/ams-graphic-card";
import { AMS_GAUGE_CARD_EDITOR_NAME, AMS_GAUGE_CARD_NAME } from "./const";
import gaugeStyles from "./card.styles";

registerCustomCard({
  type: AMS_GAUGE_CARD_NAME,
  name: "Bambu Lab AMS Gauge Card",
  description: "Circular spool gauges for AMS, AMS 2, AMS HT, AMS 3H, and AMS 3P",
});

@customElement(AMS_GAUGE_CARD_NAME)
export class AmsGaugeCard extends AmsGraphicCard {
  static styles = css`${graphicStyles}${gaugeStyles}`;

  protected _readingsOnArt = false;

  #hasTitle(): boolean {
    return resolveInfoOptions(this._config, false).title;
  }

  public getCardSize(): number {
    const variantKey = this._resolve().variantKey;
    return ams3h3pSlotCount(variantKey)
      ? 5
      : 3 + (resolveInfoOptions(this._config, variantKey === "ht", true, false).any ? 1 : 0);
  }

  public getGridOptions() {
    if (ams3h3pSlotCount(this._resolve().variantKey)) {
      return { columns: "full", min_columns: 6, rows: "auto" };
    }
    const columns = this._resolve().variantKey === "ht" ? 3 : 12;
    return {
      columns,
      min_columns: columns,
      rows: "auto",
    };
  }

  public getLayoutOptions() {
    if (ams3h3pSlotCount(this._resolve().variantKey)) {
      return { grid_rows: 4, grid_columns: 6, grid_min_rows: 4, grid_min_columns: 6 };
    }
    const rows = this.getCardSize();
    const columns = this._resolve().variantKey === "ht" ? 1 : 4;
    return { grid_rows: rows, grid_columns: columns, grid_min_rows: rows, grid_min_columns: columns };
  }

  public static async getConfigElement() {
    await import("./ams-gauge-card-editor");
    return document.createElement(AMS_GAUGE_CARD_EDITOR_NAME);
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this._config || !this._hass) return nothing;
    const resolved = this._resolve();
    const specialSlotCount = ams3h3pSlotCount(resolved.variantKey);

    if (specialSlotCount) {
      return html`<bambu-lab-ams3h-graphic
        ._hass=${this._hass}
        ._config=${{
          ...this._config,
          show_nozzle: resolveInfoOptions(this._config, false).nozzle,
          show_title: this.#hasTitle(),
        }}
        .slotCount=${specialSlotCount}
        .gauge=${true}
        @ams3h-filament=${(event: CustomEvent) => this._openFilamentPopup(event.detail.entityId)}
      ></bambu-lab-ams3h-graphic>`;
    }

    if (resolved.geo.unsupported) {
      return html`<ha-card>
        <div class="gauge-card-notice">${resolved.geo.name} is not supported yet.</div>
      </ha-card>`;
    }
    if (!resolved.trays.length) {
      return html`<ha-card><div class="gauge-card-notice">Select an AMS in the card editor.</div></ha-card>`;
    }

    const trayCount = resolved.variantKey === "ht" ? 1 : 4;
    const trayEntities = Array.from({ length: trayCount }, (_, index) => resolved.trays[index] || "");
    return html`<ha-card>
      ${this._head(resolved)}
      <div class="gauges ${resolved.variantKey === "ht" ? "single" : ""}">
        ${trayEntities.map((entityId, index) => this.#renderGauge(entityId, index + 1))}
      </div>
    </ha-card>`;
  }

  #renderGauge(entityId: string, number: number) {
    const slot = this._slot(entityId);
    const amount = slot.empty
      ? 0
      : slot.remain < 0
        ? 95
        : 20 + (Math.max(0, Math.min(100, slot.remain)) / 100) * 75;
    const labelMode =
      this._config.show_labels === false ? "none" : this._config.label_mode || "type";
    const label = slot.empty
      ? getEmptyTrayLabel(this._hass, entityId)
      : labelMode === "name"
        ? slot.name || slot.type
        : slot.type;
    const percent = slot.empty ? (slot.missing ? "—" : "/") : slot.remain < 0 ? "?" : `${Math.round(slot.remain)}%`;

    return html`<button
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
              colors: [slot.color],
              amount,
              empty: slot.empty,
              offline: slot.missing,
              percentage: this._config.show_remaining === false ? "" : percent,
              percentageY: 38,
              active: slot.active,
            })}</g>`
          )}
        </svg>
      </span>
      ${labelMode !== "none" && (!slot.empty || this._config.show_empty_label)
        ? html`<span class="gauge-label">${label}</span>`
        : nothing}
    </button>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    [AMS_GAUGE_CARD_NAME]: AmsGaugeCard;
  }
}