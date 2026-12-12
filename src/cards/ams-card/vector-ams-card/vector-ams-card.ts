import { property } from "lit/decorators.js";
import { customElement } from "../../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import styles from "./vector-ams-card.styles";
import "../components/info-bar/info-bar";
import "../../shared-components/nozzle-badge/nozzle-badge";
import "../../shared-components/vector-ams/vector-ams";
import { entitiesContext, hassContext, showInfoBarContext } from "../../../utils/context";
import { consume } from "@lit/context";

@customElement("vector-ams-card")
export class VectorAmsCard extends LitElement {
  @property() public showType;
  @property() public filamentLabel: "name" | "type" = "name";
  @property() public spoolAnimReflection;
  @property() public spoolAnimWiggle;
  @property() public customRemaining: { [entity_id: string]: string } = {};

  @consume({ context: entitiesContext, subscribe: true })
  private _entities;

  @consume({ context: hassContext, subscribe: true })
  private hass;

  @consume({ context: showInfoBarContext, subscribe: true })
  private _infoBar;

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
      ></ha-bambulab-spool>
    `;
  }

  #renderNozzleBadge() {
    if (!this._infoBar?.active || !this._entities?.nozzle) return nothing;
    if (this._entities.spools?.length !== 1) return nothing;
    return html`<div class="nozzle-row">
      <bambu-lab-nozzle-badge
        .hass=${this.hass}
        .entityId=${this._entities.nozzle}
      ></bambu-lab-nozzle-badge>
    </div>`;
  }

  render() {
    if (this._entities?.ams3h3pLayout) {
      return html`
        <ha-card class="ha-bambulab-vector-ams-card">
          <div class="v-wrapper">
            <info-bar></info-bar>
            ${this.#renderNozzleBadge()}
            <div class="v-ams-container">
              <ha-bambulab-vector-ams
                class="card-layout"
                .layout=${this._entities.ams3h3pLayout}
                .zones=${this._entities.zones}
                .customRemaining=${this.customRemaining}
                .showType=${this.showType}
                .filamentLabel=${this.filamentLabel}
                .spoolAnimReflection=${this.spoolAnimReflection}
                .spoolAnimWiggle=${this.spoolAnimWiggle}
              ></ha-bambulab-vector-ams>
            </div>
          </div>
        </ha-card>
      `;
    }

    const spoolCount = this._entities?.spools?.length ?? 4;
    // More than four spools (the AMS 3H's nine) are laid out in two rows
    const twoRows = spoolCount > 4;
    const isHt = spoolCount === 1;
    // The AMS HT's card has no room for the drying time in the info bar, so its spool shows it
    const dryingEntity = isHt ? this._entities?.dryingTime?.entity_id : undefined;
    const classType = isHt ? "ha-bambulab-spool ht"
      : twoRows ? "ha-bambulab-spool two-rows"
      : "ha-bambulab-spool";

    return html`
      <ha-card class="ha-bambulab-vector-ams-card">
        <div class="v-wrapper">
          <info-bar class=${spoolCount === 4 ? "four-spool" : ""}></info-bar>
          ${this.#renderNozzleBadge()}
          <div class="v-ams-container">
            <div class="v-spools-wrapper ${twoRows ? "two-rows" : ""}">
              ${this._entities?.spools?.map(
                (spool: { entity_id: string }) => html`
                  <ha-bambulab-spool
                    class="${classType}"
                    .key="${spool.entity_id}"
                    .entity_id="${spool.entity_id}"
                    .remaining_entity=${this.customRemaining?.[spool.entity_id]}
                    .drying_entity=${dryingEntity}
                    .show_type=${this.showType}
                    .type_display_mode=${this.filamentLabel}
                    .spool_anim_reflection=${this.spoolAnimReflection}
                    .spool_anim_wiggle=${this.spoolAnimWiggle}
                  ></ha-bambulab-spool>
                `
              )}
            </div>
          </div>
        </div>
      </ha-card>
    `;
  }
}
