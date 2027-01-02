/* AMS-3H geometry and rendering ported from spikekai/ha-ams-graphic-card
 * reference commit 7a3eb8559507cce99c596074b0fce68ac1301fdb.
 * Keep design coordinates, theme fallbacks and responsive humidity sizing in sync.
 * This is an isolated Lit view; no reference runtime is loaded.
 */
import { html, LitElement, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { customElement } from "../../utils/custom-element";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { esc, trayIsEmpty } from "./geo";
import { graphicRemaining } from "./trays";
import * as helpers from "../../utils/helpers";
import { findAmsZones, findDryBoxZone } from "../ams-card/zones";
import { renderSpoolGauge, SPOOL_GAUGE_SPIN_CSS } from "../shared-components/spool/spool-gauge";
import "../shared-components/ams-popup/ams-popup";
import {
  PHOTO_STYLES,
  PhotoReading,
  PhotoTool,
  AMS3H3P_PHOTO,
  renderAms3h3pPhoto,
  thermometerIcon,
} from "./ams3h3p-photo";
import {
  connectedNozzleLabel,
  findConnectedNozzleEntity,
} from "../shared-components/nozzle-badge/nozzle-badge";
const A2P_MESSAGES = {
  dryingZone: {
    zh: "干燥区",
    en: "Drying",
  },
  emptySlot: {
    zh: "空槽",
    en: "Empty",
  },
  offline: {
    zh: "离线",
    en: "Offline",
  },
  unknownMaterial: {
    zh: "未知材料",
    en: "Unknown material",
  },
  unknownRemaining: {
    zh: "余量未知",
    en: "Remaining unknown",
  },
  inUse: {
    zh: " · 正在使用",
    en: " · In use",
  },
  spoolStatus: {
    zh: " 料盘状态",
    en: " spool status",
  },
  dryingStatus: {
    zh: "烘干中",
    en: "Drying",
  },
  chamber: {
    zh: "料仓",
    en: "Chamber",
  },
  dryBox: {
    zh: "干燥箱",
    en: "Dry box",
  },
  slots: {
    zh: "槽位",
    en: "slots",
  },
  tool: {
    zh: "工具头",
    en: "Tool",
  },
  noFilament: {
    zh: "无耗材",
    en: "no filament",
  },
  noTool: {
    zh: "无工具头",
    en: "no tool",
  },
  mounted: {
    zh: "已装载",
    en: "on the toolhead",
  },
  docked: {
    zh: "已停靠",
    en: "docked",
  },
};
function a2pLanguage(hass) {
  const language =
    hass?.locale?.language || hass?.language || globalThis.navigator?.language || "en";
  return /^zh/i.test(language) ? "zh" : "en";
}
function a2pText(hass, key) {
  return A2P_MESSAGES[key][a2pLanguage(hass)] || A2P_MESSAGES[key].en;
}

const ams3hAvailable = (s) =>
  !!s && !["unknown", "unavailable"].includes(s.state) && !s.attributes?.restored;
const ams3hValidColor = (c) => typeof c === "string" && /^#[\da-f]{6}([\da-f]{2})?$/i.test(c);
// What the integration reports as the type of a filament it does not know, and its label on the card
const UNKNOWN_FILAMENT = "?";
const ams3hTrue = (v) => v === true || v === "true";
// Studio alternates front/back trays along a common tool axis.
function ams3h3pSlotX(number, count) {
  return 284 + ((number - 1) * 832) / (count - 1);
}
function visibleFilamentColor(color) {
  return /^#00000000$/i.test(color) ? "#dfe8ec" : ams3hValidColor(color) ? color : "#888888";
}
function ams3hSlotData(state, entity, number, hass, config) {
  const a = state?.attributes || {};
  const offline = !ams3hAvailable(state);
  const empty = !offline && trayIsEmpty(state);
  // A loaded spool whose filament nobody has set: "?" on the spool, spelled out in the tooltip
  const unknown =
    !offline && !empty && (ams3hTrue(a.unknown) || !a.type || a.type === UNKNOWN_FILAMENT);
  const material = offline
    ? a2pText(hass, "offline")
    : empty
      ? a2pText(hass, "emptySlot")
      : unknown
        ? a2pText(hass, "unknownMaterial")
        : a.type;
  const custom = offline || empty ? undefined : graphicRemaining(hass, config, number, a.tray_weight);
  const remain = custom ?? (a.remain == null ? -1 : Number(a.remain));
  const pct = Number.isFinite(remain) && remain >= 0 ? `${Math.min(100, remain)}%` : "";
  const amount =
    !Number.isFinite(remain) || remain < 0 ? 95 : 20 + Math.max(0, Math.min(100, remain)) * 0.75;
  return {
    entity,
    number,
    offline,
    empty,
    amount,
    pct,
    name: a.name || a.type || "",
    material,
    label: unknown ? UNKNOWN_FILAMENT : material,
    color: visibleFilamentColor(a.color),
    colors: Array.isArray(a.cols)
      ? a.cols.filter(ams3hValidColor).map(visibleFilamentColor).slice(0, 8)
      : [],
    remainKnown: Number.isFinite(remain) && remain >= 0,
    remaining:
      Number.isFinite(remain) && remain >= 0
        ? `${Math.min(100, remain)}%`
        : a2pText(hass, "unknownRemaining"),
  };
}
// The integration's active_tray sensor reports a 0-based tray_index within the active AMS.
// It carries no AMS identity the card can resolve, so only trust it when this AMS's tray at
// that index also reports active=true (the integration sets that flag on exactly one tray,
// and only on the active AMS). Works for non-RFID spools, whose tray_uuid is all zeros.
function ams3hActiveFromTrayIndex(state, cfg) {
  const raw = state.attributes?.tray_index;
  if (raw == null || raw === "") return 0;
  const index = Number(raw);
  if (!Number.isInteger(index) || index < 0 || index >= cfg.trays.length) return 0;
  const tray = cfg.states?.[cfg.trays[index]];
  return ams3hAvailable(tray) && ams3hTrue(tray.attributes?.active) ? index + 1 : 0;
}
// 按 tray_index（需该槽 active 确认）、实体 ID、一基槽号、tray_N、slot 或唯一且非零的 tray_uuid 匹配。
// 不按颜色/耗材名匹配，不单独借用各槽 active 标记，避免多个工具同时高亮。
function ams3hActiveNumber(state, cfg) {
  if (!ams3hAvailable(state)) return 0;
  const fromTrayIndex = ams3hActiveFromTrayIndex(state, cfg);
  if (fromTrayIndex) return fromTrayIndex;
  if (["none", "", "?"].includes(String(state.state).toLowerCase())) return 0;
  const value = String(state.state);
  const entityIndex = cfg.trays.indexOf(value);
  if (entityIndex >= 0) return entityIndex + 1;
  const match = value.match(/^(?:tray_)?([1-9])$/);
  if (match) return Number(match[1]);
  const slot = Number(state.attributes?.slot);
  if (Number.isInteger(slot) && slot >= 1 && slot <= cfg.trays.length) return slot;
  // HA 的 active_tray.state 可能是材料名；用料卷身份匹配，不能按颜色/名字猜。
  const uuid = String(state.attributes?.tray_uuid || "")
    .replace(/-/g, "")
    .toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(uuid) || /^0+$/.test(uuid)) return 0;
  const matches = cfg.trays
    .map((id, i) => ({ i, state: cfg.states?.[id] }))
    .filter(
      (t) =>
        ams3hAvailable(t.state) &&
        String(t.state.attributes?.tray_uuid || "")
          .replace(/-/g, "")
          .toLowerCase() === uuid
    );
  return matches.length === 1 ? matches[0].i + 1 : 0;
}
const ams3hText = (x, y, value, size = 24, attrs = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${esc(value)}</text>`;

@customElement("bambu-lab-ams3h-graphic")
export class Ams3hGraphic extends LitElement {
  @property({ attribute: false }) slotCount = 9;
  @property({ attribute: false }) gauge = false;
  @property({ attribute: false }) _hass: any;
  @property({ attribute: false }) _config: any;
  @property({ type: Boolean }) hideControls = false;
  // The tray whose filament popup is open; the popup reads its tray when first rendered
  @state() private _popupEntity = "";
  private _zoneResizeObserver?: ResizeObserver;
  connectedCallback() {
    super.connectedCallback();
    this._zoneResizeObserver = new ResizeObserver(() => this._fitAms3hZones());
    this._zoneResizeObserver.observe(this);
  }
  disconnectedCallback() {
    this._zoneResizeObserver?.disconnect();
    super.disconnectedCallback();
  }
  protected updated() {
    this._fitAms3hZones();
  }
  protected render() {
    if (!this._hass || !this._config) return nothing;
    const r: any = { count: this.slotCount };
    this._resolveAms3h(r, this._hass.devices?.[this._config.ams]);
    const states = this._hass.states;
    const slots = r.trays.map((id, i) => ({
      ...ams3hSlotData(states[id], id, i + 1, this._hass, this.gauge ? undefined : this._config),
      count: r.count,
    }));
    const printing = states[r.printStatusEntity];
    let active = 0;
    if (ams3hAvailable(printing) && ["prepare", "running", "pause"].includes(printing.state)) {
      const mounted = r.tools.findIndex(
        (id) => ams3hAvailable(states[id]) && states[id].state === "mounted"
      );
      const tray = ams3hActiveNumber(states[r.activeEntity], { trays: r.trays, states });
      active =
        mounted >= 0
          ? mounted + 1
          : tray ||
            slots.find((slot) => ams3hTrue(states[slot.entity]?.attributes?.active))?.number ||
            0;
    }
    if (!slots[active - 1] || slots[active - 1].offline || slots[active - 1].empty) active = 0;
    const body = this.gauge
      ? this._renderAms3h(r, slots, active)
      : this._renderAms3hPhoto(r, slots, active);
    const title =
      this._config.show_title !== false &&
      typeof this._config.subtitle === "string" &&
      this._config.subtitle.trim();
    const titleMarkup = title
      ? `<div class="ams3h-title">${esc(this._config.subtitle.trim())}</div>`
      : "";
    const titleStyle =
      ".ams3h-title{display:flex;flex:none;box-sizing:border-box;align-items:center;width:100%;height:32px;padding:0 16px;overflow:hidden;color:var(--primary-text-color,#fff);font:500 15px/20px var(--ha-font-family-body,Arial,sans-serif);text-align:left;text-overflow:ellipsis;white-space:nowrap}";
    const titledBody = body
      .replace("</style>", `${titleStyle}</style>`)
      .replace("<ha-card>", `<ha-card>${titleMarkup}`);
    return html`${unsafeHTML(titledBody)}${this._config.show_nozzle !== false ? this._renderNozzleBadge() : nothing}${this._popupEntity
      ? keyed(this._popupEntity, html`<ams-popup
          id="filament-popup"
          style="position:fixed;left:-200vw;width:1px;height:1px"
          .hass=${this._hass}
          .entity_id=${this._popupEntity}
          .hideControls=${this.hideControls}
        ></ams-popup>`)
      : nothing}`;
  }

  /* Which nozzle this AMS feeds, on printers with two: top right, above the zone reading */
  private _renderNozzleBadge() {
    const entityId = findConnectedNozzleEntity(this._hass, this._config.ams);
    if (!connectedNozzleLabel(this._hass, entityId)) return nothing;
    return html`<bambu-lab-nozzle-badge
      class="nozzle-badge"
      .hass=${this._hass}
      .entityId=${entityId}
    ></bambu-lab-nozzle-badge>`;
  }
  constructor() {
    super();
    this.addEventListener("click", this._openSlot);
    this.addEventListener("keydown", this._openSlot);
  }
  private _openSlot = (event: Event) => {
    if (event instanceof KeyboardEvent && !["Enter", " "].includes(event.key)) return;
    const slot = event
      .composedPath()
      .find((el) => el instanceof Element && el.hasAttribute("data-entity")) as Element | undefined;
    const entityId = slot?.getAttribute("data-entity");
    if (!entityId) {
      // Print tools open the tool's own more-info dialog
      const tool = event
        .composedPath()
        .find((el) => el instanceof Element && el.hasAttribute("data-more-info")) as
        | Element
        | undefined;
      const toolEntity = tool?.getAttribute("data-more-info");
      if (!toolEntity) return;
      event.preventDefault();
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          detail: { entityId: toolEntity },
          bubbles: true,
          composed: true,
        })
      );
      return;
    }
    event.preventDefault();
    this._openPopup(entityId);
  };
  private async _openPopup(entityId: string) {
    this._popupEntity = entityId;
    await this.updateComplete;
    const popup = this.renderRoot.querySelector<any>("#filament-popup");
    await popup?.updateComplete;
    popup?.shadowRoot
      ?.querySelector(".popup-action-container")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
  }
  _deviceEntities(deviceId) {
    if (!deviceId || !this._hass || !this._hass.entities) return [];
    const out: string[] = [];
    for (const [eid, ent] of Object.entries<any>(this._hass.entities)) {
      if (ent.device_id === deviceId && !ent.disabled_by) out.push(eid);
    }
    return out.sort();
  }

  _resolveAms3h(r, dev) {
    const cfg = this._config,
      states = this._hass.states;
    const zones = findAmsZones(this._hass, cfg.ams);
    const trayEntities = helpers.getBambuDeviceEntities(
      this._hass,
      cfg.ams,
      Array.from({ length: r.count }, (_, i) => `tray_${i + 1}`)
    );
    // 空槽/缺实体必须保留原槽号，不因数组 filter 发生错位。
    r.trays = Array.from(
      { length: r.count },
      (_, i) => trayEntities[`tray_${i + 1}`]?.entity_id || ""
    );
    const ambient = helpers.getBambuDeviceEntities(this._hass, cfg.ams, ["ams_temp", "humidity"]);
    r.ambient = {
      temperature: cfg.custom_temperature || ambient.ams_temp?.entity_id || "",
      humidity: cfg.custom_humidity || ambient.humidity?.entity_id || "",
    };
    const dryBoxZone = r.count === 9 ? findDryBoxZone(zones) || zones[0] : undefined;
    r.zones = [1, 2].map((z) =>
      ["temperature", "humidity"].reduce(
        (zone, key) => {
          const translatedZone = zones.find((candidate) => candidate.zone === z);
          const usesDryBoxOverride = r.count === 9 && dryBoxZone?.zone === z;
          const configured =
            cfg["zone_" + z + "_" + key + "_entity"] ||
            (usesDryBoxOverride && key === "temperature"
              ? cfg.custom_temperature
              : usesDryBoxOverride && key === "humidity"
                ? cfg.custom_humidity
                : "");
          const translatedEntity = translatedZone?.[key as "temperature" | "humidity"];
          const fallback = usesDryBoxOverride && key === "humidity" ? r.ambient.humidity : "";
          zone[key] = configured || translatedEntity?.entity_id || fallback;
          return zone;
        },
        { zone: z, slots: zones.find((candidate) => candidate.zone === z)?.slots ?? [] } as Record<string, any>
      )
    );
    const remainingEntity = helpers.getBambuDeviceEntities(this._hass, cfg.ams, [
      "remaining_drying_time",
    ]).remaining_drying_time;
    r.remaining = remainingEntity?.entity_id || "";
    const parent = dev?.via_device_id;
    const parentEntities = parent
      ? helpers.getBambuDeviceEntities(this._hass, parent, ["active_tray", "print_status"])
      : {};
    r.activeEntity = parentEntities.active_tray?.entity_id || "";
    r.printStatusEntity = parentEntities.print_status?.entity_id || "";
    const toolDeviceIds = parent
      ? [
          parent,
          ...Object.values<any>(this._hass.devices || {})
            .filter((device) => device.via_device_id === parent)
            .map((device) => device.id),
        ]
      : [];
    const toolKeys = Array.from({ length: r.count }, (_, i) => `hotend_rack_printtool_${i + 1}`);
    const toolMatches = new Map<number, string[]>();
    for (const deviceId of toolDeviceIds) {
      const entities = helpers.getBambuDeviceEntities(this._hass, deviceId, toolKeys, "tool");
      toolKeys.forEach((key, i) => {
        const entityId = entities[key]?.entity_id;
        if (entityId) toolMatches.set(i + 1, [...(toolMatches.get(i + 1) || []), entityId]);
      });
    }
    r.tools = Array.from({ length: r.count }, (_, i) => {
      const matches = toolMatches.get(i + 1) || [];
      return matches.length === 1 ? matches[0] : "";
    });
  }

  static humidityIcon(state, attrs = "", size = 19) {
    const solid = state !== "" && Number.isFinite(Number(state)) && Number(state) > 20;
    return (
      '<svg class="ic humidity-icon" viewBox="0 0 24 24" width="' +
      size +
      '" height="' +
      size +
      '" aria-hidden="true" ' +
      attrs +
      ">" +
      '<path d="M12 3.3c3.3 4.4 6.2 7.6 6.2 10.8a6.2 6.2 0 1 1-12.4 0C5.8 10.9 8.7 7.7 12 3.3Z" fill="' +
      (solid ? "#2196f3" : "none") +
      '" stroke="#2196f3" stroke-width="1.5" stroke-linejoin="round"/>' +
      "</svg>"
    );
  }

  static temperatureIcon(x, y, size = 28) {
    return thermometerIcon(x, y, size, "#e53935");
  }

  _ams3hDrying(z, fallbackSlots = [6, 8]) {
    const entities = ["temperature", "humidity", "remaining_drying_time"]
      .map((key) => this._hass.states[z[key]])
      .filter(ams3hAvailable);
    const duration = entities
      .map((e) => e.attributes?.dry_setting?.dry_duration)
      .find((v) => v != null);
    const slotEntity = entities.find((e) => e.attributes?.slots !== undefined);
    const slots = slotEntity ? slotEntity.attributes.slots : fallbackSlots;
    return {
      active: Number(duration) > 0,
      slots: new Set(
        (Array.isArray(slots) ? slots : []).filter((v) => Number.isInteger(v) && v >= 1 && v <= 9)
      ),
    };
  }
  _ams3hZoneValue(z, key, unit) {
    const states = this._hass.states;
    const entity = states[z[key]];
    if (!ams3hAvailable(entity)) return "—";
    const sensorUnit = entity.attributes?.unit_of_measurement || unit;
    if (key === "temperature") {
      return helpers.getFormattedEntityState(this._hass, z[key]);
    }
    if (key !== "remaining_drying_time") {
      return this._hass.formatEntityState(entity).replace(/\s/g, "");
    }
    const amount = Number(entity.state);
    if (!Number.isFinite(amount)) return entity.state + sensorUnit;
    if (
      amount >= 0 &&
      amount < 1 &&
      ["h", "hr", "hrs", "hour", "hours"].includes(String(sensorUnit).toLowerCase())
    ) {
      return `${Math.round(amount * 60)}m`;
    }
    return `${Number(amount.toFixed(1))}${sensorUnit}`;
  }

  /* Photo style: the AMS cut from a photo of its printer, see ams3h3p-photo.ts */
  _renderAms3hPhoto(r, slots, active) {
    const hass = this._hass,
      cfg = this._config;
    const geo = AMS3H3P_PHOTO[r.count === 7 ? "ams3p" : "ams3h"];
    const panels = this._ams3h3pPanels(r);
    const dryerPanel = panels.find((p) => p?.dryer);
    const drying = this._ams3hDrying(dryerPanel?.zone || {}, r.count === 9 ? [6, 8] : []);
    const reading = (panel): PhotoReading | null => {
      if (!panel) return null;
      const z = panel.zone;
      if (!panel.dryer) {
        return {
          title: a2pText(hass, "chamber"),
          temperature: this._ams3hZoneValue(z, "temperature", "°C"),
          humidity: this._ams3hZoneValue(z, "humidity", "%"),
        };
      }
      const remaining = hass.states[z.remaining_drying_time];
      const countdown =
        drying.active && ams3hAvailable(remaining) && Number(remaining.state) > 0
          ? this._ams3hZoneValue(z, "remaining_drying_time", "")
          : "";
      const dryList = [...drying.slots].sort((a, b) => a - b).join(", ");
      return {
        // While drying, the countdown replaces the slot list (the slots are framed instead)
        title: `${a2pText(hass, "dryBox")}${dryList && !countdown ? ` · ${a2pText(hass, "slots")} ${dryList}` : ""}`,
        temperature: this._ams3hZoneValue(z, "temperature", "°C"),
        humidity: this._ams3hZoneValue(z, "humidity", "%"),
        extra: countdown ? `${a2pText(hass, "dryingStatus")} ${countdown}` : undefined,
        drying: drying.active,
        dryer: true,
      };
    };
    const tools: PhotoTool[] = r.tools.map((id, i) => {
      const st = hass.states[id];
      const a = st?.attributes || {};
      const available = ams3hAvailable(st);
      const diameter = Number(a.nozzle_diameter);
      const loaded =
        available &&
        st.state !== "empty" &&
        a.ams_slot != null &&
        ams3hValidColor(a.color) &&
        !/^#00000000$/i.test(a.color);
      const stateText =
        st?.state === "mounted"
          ? a2pText(hass, "mounted")
          : st?.state === "docked"
            ? a2pText(hass, "docked")
            : st?.state === "empty"
              ? a2pText(hass, "noTool")
              : a2pText(hass, "offline");
      const nozzle = Number.isFinite(diameter) && diameter > 0 ? `${diameter} mm` : "";
      const filament = loaded
        ? `${a.filament_name || a.filament_type || ""}${a.ams_slot != null ? ` (${a.ams_slot})` : ""}`
        : a2pText(hass, "noFilament");
      return {
        entity: id,
        number: i + 1,
        state: available ? st.state : "unavailable",
        diameter:
          available && st.state !== "empty" && Number.isFinite(diameter) && diameter > 0
            ? String(diameter)
            : "",
        loaded,
        color: loaded ? a.color : "",
        title: [`${a2pText(hass, "tool")} ${i + 1}`, nozzle, filament, stateText]
          .filter(Boolean)
          .join(" · "),
      };
    });
    const svg = renderAms3h3pPhoto(
      geo,
      {
        slots,
        active,
        dryingSlots: drying.active ? drying.slots : new Set<number>(),
        showLabels: cfg.show_labels !== false,
        showRemaining: cfg.show_remaining !== false,
        showEmptyLabel: !!cfg.show_empty_label,
        readings: [reading(panels[0]), reading(panels[1])],
        tools,
        ariaLabel: `${r.count === 7 ? "AMS-3P" : "AMS-3H"}${a2pText(hass, "spoolStatus")}`,
      },
      a2pText(hass, "inUse")
    );
    return `<style>
      :host{display:block;position:relative}
      ha-card{display:block;padding:12px;box-sizing:border-box;overflow:hidden}
      .nozzle-badge{position:absolute;top:10px;right:14px;z-index:2}
      ${PHOTO_STYLES}
      </style><ha-card>${svg}</ha-card>`;
  }

  _ams3h3pPanels(r) {
    if (r.count === 9) {
      const dryBoxZone = findDryBoxZone(r.zones) || r.zones[0];
      const chamberZone = r.zones.find((zone) => zone !== dryBoxZone) || r.zones[1];
      const dryer = {
        ...dryBoxZone,
        remaining_drying_time: dryBoxZone?.remaining_drying_time || r.remaining,
      };
      return [
        { zone: chamberZone, dryer: false },
        { zone: dryer, dryer: true },
      ];
    }
    // The optional 3P dryer covers two reported slots. Without that evidence
    // show only ambient telemetry; absent sensors must not imply a dryer.
    const dryer = r.zones.find((z) => {
      const slots = [...this._ams3hDrying(z, []).slots];
      return slots.length === 2 && slots.every((n) => n <= r.count && n % 2 === 0);
    });
    const chamber = r.zones.find((z) => z !== dryer && (z.temperature || z.humidity));
    const ambient = chamber || r.ambient;
    const air = ambient.temperature || ambient.humidity ? { zone: ambient, dryer: false } : null;
    if (!dryer) return [air, null];
    const panel = {
      zone: { ...dryer, remaining_drying_time: dryer.remaining_drying_time || r.remaining },
      dryer: true,
    };
    const left = Math.min(...this._ams3hDrying(dryer, []).slots) === 2;
    return left ? [panel, air] : [air, panel];
  }
  _ams3hZone(z, number, x, isDryingZone) {
    const states = this._hass.states;
    const value = (key, unit) => {
      const entity = states[z[key]];
      if (!ams3hAvailable(entity)) return "—";
      const sensorUnit = entity.attributes?.unit_of_measurement || unit;
      if (key === "temperature") return this._hass.formatEntityState(entity).replace(/\s/g, "");
      if (key !== "remaining_drying_time") return entity.state + sensorUnit;
      const amount = Number(entity.state);
      if (!Number.isFinite(amount)) return entity.state + sensorUnit;
      if (
        amount >= 0 &&
        amount < 1 &&
        ["h", "hr", "hrs", "hour", "hours"].includes(String(sensorUnit).toLowerCase())
      ) {
        return `${Math.round(amount * 60)}m`;
      }
      return `${Number(amount.toFixed(1))}${sensorUnit}`;
    };
    const heating = isDryingZone && this._ams3hDrying(z).active;
    const remaining = states[z.remaining_drying_time];
    const drying =
      heating && ams3hAvailable(remaining) && Number(remaining.state) > 0
        ? value("remaining_drying_time", "")
        : "";
    // v1.14：以 y=86 为缩放基点，整块放大 40%；九槽几何保持不变。
    const zoneScale = 1.4,
      zoneX = number === 1 ? 182 : 1117;
    return (
      '<g class="zone" transform="translate(' +
      zoneX +
      " 86) scale(" +
      zoneScale +
      ") translate(" +
      -x +
      ' -86)">' +
      (isDryingZone
        ? ams3hText(
            x + 8 / zoneScale,
            106,
            a2pText(this?._hass, "dryingZone"),
            16,
            'class="zone-title"'
          )
        : "") +
      '<g class="zone-humidity"' +
      (isDryingZone ? ' data-center="' + (x + 109.08 / zoneScale / 2) + '"' : "") +
      ">" +
      Ams3hGraphic.humidityIcon(states[z.humidity]?.state, 'x="' + (x + 1) + '" y="130"', 24) +
      ams3hText(x + 30, 150, value("humidity", "%"), 23) +
      "</g>" +
      Ams3hGraphic.temperatureIcon(x + 1, 166, 24) +
      ams3hText(
        x + 30,
        188,
        value("temperature", "°C"),
        23,
        'text-anchor="start" class="zone-temperature"' + (heating ? ' style="fill:var(--a2p-drying-temperature)"' : "")
      ) +
      (drying ? ams3hText(x, 222, drying, 17, 'class="zone-time"') : "") +
      "</g>"
    );
  }
  _renderAms3h(r, slots, active) {
    const panels = this._ams3h3pPanels(r);
    const dryer = panels.find((p) => p?.dryer);
    const drying = this._ams3hDrying(dryer?.zone || {}, r.count === 9 ? [6, 8] : []);
    return `<style>
      :host{display:block;position:relative;
        --a2p-panel:var(--ha-card-background,var(--card-background-color,#242424));
        --a2p-slot-outline:color-mix(in srgb,var(--secondary-text-color,#888) 72%,var(--a2p-panel));
        --a2p-text:var(--primary-text-color,#ddd);
        --a2p-secondary:var(--secondary-text-color,#888);
        --a2p-accent:var(--primary-color,#bbf747);
        --a2p-warm:var(--ams3h-drying-color,var(--warning-color,#ffa340));
        --a2p-drying-temperature:var(--ams3h-drying-temperature-color,var(--error-color,#ff4d4f));
      }ha-card{display:flex;flex-direction:column;justify-content:flex-start;min-height:0;padding:0;box-sizing:border-box;overflow:hidden;background:var(--a2p-panel);border:0;border-radius:16px}
      .art{display:block;flex:none;width:100%;height:auto;aspect-ratio:1096/532;color:var(--a2p-text);font-family:var(--ha-font-family-body,"Segoe UI","Microsoft YaHei",sans-serif)}
      text{fill:currentColor;pointer-events:none}.slot{color:#ddd;cursor:pointer}.slot-frame{fill:#131313;stroke:var(--a2p-slot-outline);stroke-width:1;vector-effect:non-scaling-stroke}
      .slot-number{fill:#404040;stroke:#777;stroke-width:.6;vector-effect:non-scaling-stroke}
      .dimmed > .slot-frame,.dimmed > .slot-number{opacity:1}
      .slot.active .slot-frame{stroke:var(--a2p-text)}.dimmed{opacity:1}.dimmed > :not(text):not(.slot-frame):not(.slot-number):not(.drying-indicator):not(.drying-frame):not(.spool),.dimmed.empty > .spool,.dimmed.offline > .spool{opacity:.32}.offline{color:#888}
      .tube{fill:none;stroke:var(--a2p-secondary);stroke-width:4;stroke-dasharray:8 8}.feed.active .tube{stroke:var(--feed-color);stroke-width:6;stroke-dasharray:none}
      .tool-frame{fill:none;stroke:transparent}.feed.active .tool-frame{stroke:var(--a2p-text);stroke-width:2;vector-effect:non-scaling-stroke}
      .feed.active .tool > path:not(:last-child){stroke:var(--a2p-text);stroke-width:1.5}.tool-filament{fill:none;stroke:var(--feed-color);stroke-width:6;stroke-linecap:round}
      .tool > path:not(:last-child){stroke:var(--a2p-text);stroke-width:1;stroke-linejoin:round}.zone{color:var(--a2p-text)}
      .nozzle-sizes{display:block;flex:none;width:100%;height:auto;margin:10px 0 4px;aspect-ratio:1096/44;color:var(--a2p-text);font-family:var(--ha-font-family-body,"Segoe UI","Microsoft YaHei",sans-serif)}
      .nozzle-size rect{fill:var(--a2p-panel);stroke:var(--a2p-slot-outline);stroke-width:1;vector-effect:non-scaling-stroke}
      .drying-frame{fill:none;stroke:var(--a2p-warm);stroke-width:2;pointer-events:none;stroke-opacity:.7;animation:a2pDrying 2.8s linear infinite}
      .drying-indicator{pointer-events:visiblePainted}
      @keyframes a2pDrying{0%,100%{stroke-opacity:.7;animation-timing-function:ease-out}25%{stroke-opacity:1;animation-timing-function:ease-in}50%{stroke-opacity:.7;animation-timing-function:ease-out}75%{stroke-opacity:.4;animation-timing-function:ease-in}}
      @media(prefers-reduced-motion:reduce){.drying-frame{animation:none}}
      .slot:focus-visible{outline:3px solid var(--a2p-accent)}
      .nozzle-badge{position:absolute;top:10px;right:14px;z-index:2}
      ${SPOOL_GAUGE_SPIN_CSS}
      </style><ha-card><svg class="art ams3h-art" viewBox="152 64 1096 532" xmlns="http://www.w3.org/2000/svg" aria-label="AMS-3${r.count === 7 ? "P" : "H"}${a2pText(this?._hass, "spoolStatus")}">
      <rect x="152" y="64" width="1096" height="532" rx="18" fill="var(--a2p-panel)"/>
      <path d="M152 496H1248V578Q1248 596 1230 596H170Q152 596 152 578Z" fill="none"/>
      ${panels.map((p, i) => (p ? this._ams3hZone(p.zone, i + 1, i ? 1120 : 177, p.dryer) : "")).join("")}
      ${slots.map((s) => this._ams3hPath(s, s.number === active)).join("")}
      ${slots.map((s) => this._ams3hSlot(s, s.number === active, !!active, drying.active && drying.slots.has(s.number))).join("")}
      </svg><svg class="nozzle-sizes" viewBox="152 0 1096 44" xmlns="http://www.w3.org/2000/svg">
      ${r.tools
        .map((id, i) => {
          const tool = this._hass.states[id],
            diameter = Number(tool?.attributes?.nozzle_diameter);
          const value =
            ams3hAvailable(tool) &&
            tool.state !== "empty" &&
            Number.isFinite(diameter) &&
            diameter > 0
              ? String(diameter)
              : "";
          const x = ams3h3pSlotX(i + 1, r.count);
          return (
            '<g class="nozzle-size" data-tool="' +
            (i + 1) +
            '"><rect x="' +
            (x - 29) +
            '" y="3" width="58" height="34" rx="6"/>' +
            ams3hText(x, 21, value, 23, 'text-anchor="middle" dominant-baseline="middle"') +
            "</g>"
          );
        })
        .join("")}
      </svg></ha-card>`;
  }

  _fitAms3hZones() {
    const width = 109.08 / 1.4; // 区块在缩放坐标系里的可用宽度
    const iconWidth = 24,
      gap = 5;
    const squeeze = (el, available) => {
      el.removeAttribute("textLength");
      el.removeAttribute("lengthAdjust");
      if (el.getBBox().width > available) {
        el.setAttribute("textLength", available);
        el.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    };
    this.renderRoot.querySelectorAll<SVGTextElement>(".slot-label").forEach((el) => squeeze(el, 154));
    this.renderRoot.querySelectorAll<SVGGraphicsElement>(".zone-humidity").forEach((el) => {
      el.removeAttribute("transform");
      const text = el.querySelector("text");
      if (text) squeeze(text, Math.max(1, width - iconWidth - gap));
      const center = el.getAttribute("data-center");
      if (center) {
        const box = el.getBBox();
        // An unrendered element measures as empty; centring on that throws the reading off the card
        if (!box.width) return;
        el.setAttribute(
          "transform",
          "translate(" + (Number(center) - (box.x + box.width / 2)) + " 0)"
        );
      }
    });
    this.renderRoot
      .querySelectorAll<SVGGraphicsElement>(".zone-temperature,.zone-time")
      .forEach((el) => squeeze(el, width));
  }

  _ams3hSlot(s, active, hasActive, drying) {
    const x = ams3h3pSlotX(s.number, s.count),
      y = s.number % 2 === 0 ? 80 : 292;
    const backRow = s.number % 2 === 0;
    const percentageY = backRow ? 40 : 38;
    const materialY = y + (backRow ? 184 : 174);
    const cls = `slot${drying ? " drying" : ""}${active ? " active" : hasActive ? " dimmed" : ""}${s.empty ? " empty" : ""}${s.offline ? " offline" : ""}`;
    const label = s.external ? `${s.number}-EXT` : s.number;
    const labelMode =
      this._config.show_labels === false ? "none" : this._config.label_mode || "type";
    const spoolLabel = labelMode === "name" ? s.name || s.label : s.label;
    const title = `${label} · ${s.material} · ${s.name} · ${s.remaining}${active ? a2pText(this?._hass, "inUse") : ""}`;
    const dryingMark = drying
      ? `<g class="drying-indicator" role="img" aria-label="${a2pText(this._hass, "dryingStatus")}"><title>${a2pText(this._hass, "dryingStatus")}</title><g transform="translate(${x + 49} ${y + 13})" fill="none" stroke="var(--a2p-warm)" stroke-width="2.5" stroke-linecap="round"><path d="M3 23C-2 18 8 13 3 8M11 23C6 18 16 13 11 3M19 23C14 18 24 13 19 8"/></g></g><path class="drying-frame" d="M${x - 72} ${y + 3}H${x + 72}A12 12 0 0 1 ${x + 84} ${y + 15}V${y + 180}A12 12 0 0 1 ${x + 72} ${y + 192}H${x - 72}A12 12 0 0 1 ${x - 84} ${y + 180}V${y + 15}A12 12 0 0 1 ${x - 72} ${y + 3}Z"/>`
      : "";
    const gauge = renderSpoolGauge({
      slot: s.number,
      colors: s.colors.length ? s.colors : [s.color],
      amount: s.amount,
      empty: s.empty,
      offline: s.offline,
      percentage: this._config.show_remaining === false ? "" : s.pct,
      percentageY,
      active,
    });
    return `<g class="${cls}" data-slot="${s.number}" data-entity="${esc(s.entity)}" role="button" tabindex="0" aria-label="${esc(title)}"><title>${esc(title)}</title>
        <rect class="slot-frame" x="${x - 87}" y="${y}" width="174" height="195" rx="15"/>${dryingMark}
        <rect class="slot-number" x="${x - 77}" y="${y + 10}" width="${s.external ? 82 : 29}" height="29" rx="14" fill="#343434"/>
        ${ams3hText(x - 63, y + 34, label, 25, s.external ? "" : 'text-anchor="middle"')}
        <g transform="translate(${x} ${y + 93})" class="spool">${gauge}</g>${labelMode !== "none" && (!s.empty || this._config.show_empty_label) ? ams3hText(x, materialY, spoolLabel.length > 13 ? spoolLabel.slice(0, 12) + "…" : spoolLabel, 25, 'class="slot-label" text-anchor="middle"') : ""}</g>`;
  }
  _ams3hPath(s, active) {
    const x = ams3h3pSlotX(s.number, s.count),
      y = s.number % 2 === 0 ? 275 : 487;
    return `<g class="feed${active ? " active" : ""}" data-tool="${s.number}" style="--feed-color:${esc(s.color)}">
        <path class="tube" d="M${x} ${y}V545"/>
        <g class="tool" transform="translate(${x} 508)"><rect class="tool-frame" x="-21" width="42" height="64" rx="4"/>
          <path d="M-5-10H5V1h9v54H-14V1h9Z" fill="#383838"/>
          <path d="M-11 31H11v17H-11Z" fill="#686868"/><path d="M-10 34H10m-20 4H10m-20 4H10" stroke="#222"/>
          <path d="M-4 26H4V67L0 77-4 67Z" fill="#adadad"/>
          <path${active ? ' class="tool-filament"' : ""} d="M0 ${active ? -10 : 28}V73" stroke="${esc(s.empty || s.offline ? "#777" : s.color)}" stroke-width="3"/>
        </g></g>`;
  }
}
