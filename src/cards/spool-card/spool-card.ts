import * as helpers from "../../utils/helpers"
import { property, state } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { registerCustomCard } from "../../utils/custom-cards";
import { SPOOL_CARD_EDITOR_NAME, SPOOL_CARD_NAME } from "./const";
import { css, html, LitElement, nothing } from "lit";
import { provide } from "@lit/context";
import "../shared-components/spool/spool";
import { styles } from "./spool-card.styles";
import { hassContext } from "../../utils/context";
import { showInfoBarContext } from "../../utils/context";

registerCustomCard({
  type: SPOOL_CARD_NAME,
  name: "Bambu Lab Spool Card",
  description: "Card for Spool",
});

@customElement(SPOOL_CARD_NAME)
export class SpoolCard extends LitElement {

  @provide({ context: showInfoBarContext })
  @state()
  private _showInfoBar: { [key: string]: any } = {};

  @state() private _config?;
  @property() public _spool;
  @property() public states;
  @property() public _spoolEntityId;
  @property() public _labelMode: "type" | "name" | "none" = "none";
  @property() public _spoolAnimReflection;
  @property() public _spoolAnimWiggle;

  @provide({ context: hassContext })
  @state()
  private _hass?;
  private _tray: Number = 1;

  public getLayoutOptions() {
    var rows = this._labelMode !== "none" ? 3 : 2;
    if (this._showInfoBar.active) {
      rows++;
    }
    return {
      grid_rows: rows,
      grid_columns: 1,
      grid_min_rows: rows,
      grid_min_columns: 1,
    };
  }

  public static async getConfigElement() {
    await import("./spool-card-editor");
    return document.createElement(SPOOL_CARD_EDITOR_NAME);
  }

  static getStubConfig() {
    return { header: "Header Text", subtitle: "Subtitle Text", show_header: true };
  }

  static styles = styles;

  setConfig(config) {
    if (this._hass) {
      this.hass = this._hass;
    }
    this._spool = config.spool;
    this._tray = config.tray ?? 1;
    this._labelMode = ["type", "name", "none"].includes(config.label_mode)
      ? config.label_mode
      : config.show_type
        ? "name"
        : "none";
    this._spoolAnimReflection = (config.spool_anim_reflection == undefined) ? true : config.spool_anim_reflection;
    this._spoolAnimWiggle = (config.spool_anim_wiggle == undefined) ? true : config.spool_anim_wiggle;

    this._showInfoBar["title"] = config.subtitle === "" ? nothing : config.subtitle;
    this._showInfoBar["active"] = config.show_info_bar ? true : false;
  }

  set hass(hass) {
    this._hass = hass;
    this.states = hass.states;
    this.getSpool();
  }

  render() {
    return html`
      <ha-card class="card">
        <div class="v-wrapper">
          <info-bar></info-bar>
          <div class="v-ams-container">
            <div class="v-spools-wrapper">
              <ha-bambulab-spool
                .key="${this._spoolEntityId}"
                .entity_id="${this._spoolEntityId}"
                .show_type=${this._labelMode !== "none"}
                .type_display_mode=${this._labelMode === "type" ? "type" : "name"}
                .spool_anim_reflection=${this._spoolAnimReflection}
                .spool_anim_wiggle=${this._spoolAnimWiggle}
              ></ha-bambulab-spool>
            </div>
          </div>
        </div>
      </ha-card>
    `;
  }

  private getSpool() {
    const entities = helpers.getBambuDeviceEntities(
      this._hass,
      this._spool,
      [
        'external_spool',
        // Trays 5-9 only exist on the AMS 3H, and 5-7 on the AMS 3P
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `tray_${n}`),
      ]);
    if (entities['external_spool']?.entity_id) {
      this._spoolEntityId = entities['external_spool'].entity_id;
    } else {
      const tray_id = `tray_${this._tray}`;
      if (entities[tray_id]?.entity_id) {
        this._spoolEntityId = entities[tray_id].entity_id;
      } else if (entities['tray_1']?.entity_id) {
        this._spoolEntityId = entities['tray_1'].entity_id;
      }
    }
  }
}
