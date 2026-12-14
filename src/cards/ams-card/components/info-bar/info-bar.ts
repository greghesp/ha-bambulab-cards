import * as helpers from "../../../../utils/helpers"
import { property, state } from "lit/decorators.js";
import { customElement } from "../../../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import styles from "./info-bar.styles";
import { consume } from "@lit/context";
import { showInfoBarContext, hassContext, entitiesContext } from "../../../../utils/context";
import "../../../shared-components/nozzle-badge/nozzle-badge";

@customElement("info-bar")
export class InfoBar extends LitElement {
  @consume({ context: showInfoBarContext, subscribe: true })
  private _infoBar;

  @consume({ context: hassContext, subscribe: true })
  private hass;

  @consume({ context: entitiesContext, subscribe: true })
  private _entities;

  static styles = styles;

  @state()
  private _showIcons = true;

  private _resizeObserver?: ResizeObserver;

  firstUpdated() {
    const infoSlots = this.renderRoot.querySelector(".info-slots");
    this._resizeObserver = new ResizeObserver(() => this._checkWidth());
    if (infoSlots) {
      this._resizeObserver.observe(infoSlots);
      this._checkWidth();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = undefined;
    }
  }

  private _checkWidth() {
    const infoSlots = this.renderRoot.querySelector(".info-slots");
    if (infoSlots) {
      const isAmsHtModel = this._entities?.spools?.length === 1;
      this._showIcons = infoSlots.clientWidth > (isAmsHtModel ? 160 : 108);
    }
  }

  getHumidityColor() {
    return "#2196f3";
  }

  getTemperatureColor() {
    return "#e53935";
  }

  #isOn(entity): boolean {
    return !!entity?.entity_id && this.hass.states[entity.entity_id]?.state === "on";
  }

  // External AMS heater/dryer (SUNLU, EIBOS) switched through a smart plug.
  #renderHeater() {
    const drying = this._entities?.heaterDrying;
    const power = this._entities?.heaterPower;
    const target = drying?.entity_id ? drying : power;
    if (!target?.entity_id) return nothing;

    const heating = this.#isOn(power);
    const auto = this.#isOn(drying);
    const lockout = !!(drying?.entity_id && this.hass.states[drying.entity_id]?.attributes?.runtime_lockout);
    const icon = lockout ? "mdi:timer-alert-outline" : heating ? "mdi:heating-coil" : "mdi:radiator-off";
    const label = lockout ? "Limit" : auto ? (heating ? "Drying" : "Auto") : heating ? "On" : "Off";
    const color = lockout ? "#ffb300" : heating ? "#ff7800" : "white";
    return html`<div
      class="info"
      title="AMS heater"
      @click="${() => helpers.showEntityMoreInfo(this, target)}"
    >
      ${this._showIcons
        ? html`<span><ha-icon icon="${icon}" style="color: ${color}"></ha-icon></span>`
        : nothing}
      <span>${label}</span>
    </div>`;
  }

  /* One reading of an AMS 3H zone; nothing while its sensor has no value */
  #renderZoneReading(entity: helpers.Entity | undefined, icon: string, label: string) {
    const stateObj = entity ? this.hass.states[entity.entity_id] : undefined;
    if (!stateObj || ["unavailable", "unknown", ""].includes(stateObj.state)) return nothing;
    const color = icon === "mdi:thermometer" ? "#e53935" : icon === "mdi:water" ? "#2196f3" : "inherit";
    const value = this.hass.formatEntityState(stateObj);
    const open = () => helpers.showEntityMoreInfo(this, entity!);
    return html`<span
      class="zone-reading"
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
      ${this._showIcons
        ? html`<ha-icon
            icon=${icon}
            aria-hidden="true"
            style="color: ${color}"
          />`
        : nothing}
      <span>${value}</span>
    </span>`;
  }

  /* The AMS 3H has no cabinet humidity or temperature, so each drying zone shows its own, plus
     the time left while it is drying. The tooltip says which trays the zone holds. */
  #renderZones() {
    return this.#infoBarZones().map((zone) => {
      const dryingState = zone.dryingTime ? this.hass.states[zone.dryingTime.entity_id]?.state : undefined;
      const name = `Zone ${zone.zone}`;
      const trays = zone.slots.length ? ` (trays ${zone.slots.join(", ")})` : "";
      return html`<div class="info zone" title="${name}${trays}">
        <span class="zone-name">Z${zone.zone}</span>
        ${this.#renderZoneReading(zone.humidity, "mdi:water", `${name} humidity`)}
        ${this.#renderZoneReading(zone.temperature, "mdi:thermometer", `${name} temperature`)}
        ${Number(dryingState) > 0
          ? this.#renderZoneReading(zone.dryingTime, "mdi:heat-wave", `${name} drying time left`)
          : nothing}
      </div>`;
    });
  }

  /* The zones shown here. The AMS 3H's dry box shows its own readings above its spools. */
  #infoBarZones() {
    const dryBoxZone = this._entities?.ams3h3pLayout?.dryBox?.zone?.zone;
    return (this._entities?.zones ?? []).filter((zone) => zone.zone !== dryBoxZone);
  }

  /* Which nozzle this AMS feeds, on printers with two */
  #renderNozzle() {
    if (!this._entities?.nozzle) return nothing;
    return html`<div class="info nozzle">
      <bambu-lab-nozzle-badge .hass=${this.hass} .entityId=${this._entities.nozzle}></bambu-lab-nozzle-badge>
    </div>`;
  }

  render() {
    if (this._entities?.type === "AMS 3P" || this._entities?.ams3h3pLayout?.dryBox) {
      const title = this._infoBar.title;
      if (typeof title !== "string" || !title.trim()) return nothing;
      return html`<div class="extra-info ams3h3p-title">
        <div class="title">${title}</div>
      </div>`;
    }

    if (!this._infoBar.active) return nothing;

    // The AMS HT's card is usually too narrow for the title beside the readings, so there it moves
    // to a line of its own above them
    const isAmsHtModel = this._entities?.spools?.length === 1;
    const showTitle = this._infoBar.showTitle !== false;
    const showTemperature = this._infoBar.temperature !== false && this._entities?.temperature;
    const showHumidity = this._infoBar.humidity !== false && this._entities?.humidity;
    const showNozzle = this._infoBar.nozzle !== false;
    if (isAmsHtModel && !(showTitle && this.#hasTitle()) && !showTemperature && !showHumidity && !(showNozzle && this._entities?.nozzle)) return nothing;

    if (this.#infoBarZones().length) {
      return html`
        <div class="extra-info">
          <div class="title zones-title">${showTitle ? this._infoBar.title : nothing}</div>
          <div class="info-slots zones">${showNozzle ? this.#renderNozzle() : nothing}${this.#renderZones()}</div>
        </div>
      `;
    }

    return html`
      <div class="extra-info ${isAmsHtModel ? "ht" : ""}">
        ${isAmsHtModel
          ? showTitle ? this.#renderHtTitle() : nothing
          : html`<div class="title">${showTitle ? this._infoBar.title : nothing}</div>`}
        ${isAmsHtModel && showNozzle ? this.#renderNozzle() : nothing}
        <div class="info-slots">
          ${!isAmsHtModel && showNozzle ? this.#renderNozzle() : nothing}
          ${showTemperature
            ? html`<div class="info" @click="${() => helpers.showEntityMoreInfo(this, this._entities.temperature)}">
                ${this._showIcons && !isAmsHtModel
                  ? html`<span>
                           <ha-icon icon="mdi:thermometer" style="color: ${this.getTemperatureColor()}" />
                         </span>`
                  : nothing}
                <span>
                  ${helpers.getFormattedEntityState(this.hass, this._entities.temperature.entity_id)}
                </span>
              </div>`
            : nothing}
          ${showHumidity
            ? html`<div class="info" @click="${() => helpers.showEntityMoreInfo(this, this._entities.humidity)}">
                ${this._showIcons && !isAmsHtModel
                  ? html`<span>
                           <ha-icon icon="mdi:water" style="color: ${this.getHumidityColor()}" />
                         </span>`
                  : nothing}
                <span>
                  ${this.hass.formatEntityState(this.hass.states[this._entities.humidity.entity_id])}
                </span>
              </div>`
            : nothing}
          ${!isAmsHtModel ? this.#renderDryingTime() : nothing}
          ${this.#renderHeater()}
        </div>
      </div>
    `;
  }

  #hasTitle() {
    return typeof this._infoBar.title === "string" && !!this._infoBar.title.trim();
  }

  /* The AMS HT's title. Left out when blank so it doesn't take a line from the readings. */
  #renderHtTitle() {
    const title = this._infoBar.title;
    if (typeof title !== "string" || !title.trim()) return nothing;
    return html`<div class="title" title=${title}>${title}</div>`;
  }

  /* The time left while the AMS dries; the AMS HT shows it on its spool instead */
  #renderDryingTime() {
    const entity = this._entities?.dryingTime;
    if (!entity || !(Number(this.hass.states[entity.entity_id]?.state) > 0)) return nothing;
    const value = helpers.getFormattedTime(this.hass, entity.entity_id);
    return html`<div
      class="info"
      title="Drying time left: ${value}"
      @click="${() => helpers.showEntityMoreInfo(this, entity)}"
    >
      ${this._showIcons
        ? html`<span><ha-icon icon="mdi:heat-wave" /></span>`
        : nothing}
      <span>${value}</span>
    </div>`;
  }
}
