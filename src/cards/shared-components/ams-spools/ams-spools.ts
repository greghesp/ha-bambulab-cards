import { html, LitElement } from "lit";
import { property } from "lit/decorators.js";
import { customElement } from "../../../utils/custom-element";
import "../spool/spool";
import styles from "./ams-spools.styles";

/* The row of spools of an AMS, shared by the AMS card and the print status card */
@customElement("ha-bambulab-ams-spools")
export class AmsSpools extends LitElement {
  // Tray entity ids in slot order
  @property({ attribute: false }) public spools: string[] = [];
  @property({ attribute: false }) public customRemaining: { [entity_id: string]: string } = {};
  @property({ attribute: false }) public dryingEntity?: string;
  @property({ type: Boolean }) public showType = false;
  @property({ type: Boolean }) public showEmptyLabel = true;
  @property() public filamentLabel: "name" | "type" = "name";
  @property({ type: Boolean }) public spoolAnimReflection = true;
  @property({ type: Boolean }) public spoolAnimWiggle = true;
  @property({ type: Boolean }) public showRemaining = true;
  @property({ type: Boolean }) public hideControls = false;
  // A lone spool (AMS HT) fills the width, as in its own card; otherwise it takes a slot's width
  @property({ type: Boolean }) public fullWidthSingle = true;

  static styles = styles;

  render() {
    // More than four spools (the AMS 3H's nine) are laid out in two rows
    const twoRows = this.spools.length > 4;
    const isHt = this.spools.length === 1 && this.fullWidthSingle;
    const classType = isHt ? "ha-bambulab-spool ht"
      : twoRows ? "ha-bambulab-spool two-rows"
      : "ha-bambulab-spool";

    return html`
      <div class="v-spools-wrapper ${twoRows ? "two-rows" : ""} ${this.fullWidthSingle ? "" : "start"}">
        ${this.spools.map(
          (entityId) => html`
            <ha-bambulab-spool
              class="${classType}"
              .key="${entityId}"
              .entity_id="${entityId}"
              .remaining_entity=${this.customRemaining?.[entityId]}
              .drying_entity=${this.dryingEntity}
              .show_type=${this.showType}
              .show_empty_label=${this.showEmptyLabel}
              .type_display_mode=${this.filamentLabel}
              .spool_anim_reflection=${this.spoolAnimReflection}
              .spool_anim_wiggle=${this.spoolAnimWiggle}
              .show_remaining=${this.showRemaining}
              .hideControls=${this.hideControls}
            ></ha-bambulab-spool>
          `
        )}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-bambulab-ams-spools": AmsSpools;
  }
}
