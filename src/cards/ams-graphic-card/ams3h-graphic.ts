/* AMS-3H geometry and rendering ported from spikekai/ha-ams-graphic-card
 * reference commit 7a3eb8559507cce99c596074b0fce68ac1301fdb.
 * Keep design coordinates, theme fallbacks and responsive humidity sizing in sync.
 * This is an isolated Lit view; no reference runtime is loaded.
 */
import { html, LitElement, nothing } from "lit";
import { property } from "lit/decorators.js";
import { customElement } from "../../utils/custom-element";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { esc, trayIsEmpty } from "./geo";
import * as helpers from "../../utils/helpers";
import { findAmsZones } from "../ams-card/zones";
import {
  PHOTO_STYLES,
  PhotoReading,
  PhotoTool,
  RACK_PHOTO,
  renderRackPhoto,
  thermometerIcon,
} from "./rack-photo";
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
    en: "Empty slot",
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
const ams3hTrue = (v) => v === true || v === "true";
// Studio alternates front/back trays along a common tool axis.
function rackSlotX(number, count) {
  return 284 + ((number - 1) * 832) / (count - 1);
}
function visibleFilamentColor(color) {
  return /^#00000000$/i.test(color) ? "#dfe8ec" : ams3hValidColor(color) ? color : "#888888";
}
function ams3hSlotData(state, entity, number, hass) {
  const a = state?.attributes || {};
  const offline = !ams3hAvailable(state);
  const empty = !offline && trayIsEmpty(state);
  const remain = a.remain == null ? -1 : Number(a.remain);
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
    material: offline
      ? a2pText(hass, "offline")
      : empty
        ? a2pText(hass, "emptySlot")
        : ams3hTrue(a.unknown) || !a.type || a.type === "?"
          ? a2pText(hass, "unknownMaterial")
          : a.type,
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
  @property({ attribute: false }) _hass: any;
  @property({ attribute: false }) _config: any;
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
      ...ams3hSlotData(states[id], id, i + 1, this._hass),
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
    const body =
      this._config.ams3h_style === "classic"
        ? this._renderAms3h(r, slots, active)
        : this._renderAms3hPhoto(r, slots, active);
    return html`${unsafeHTML(body)}${this._renderNozzleBadge()}`;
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
    this.dispatchEvent(
      new CustomEvent("ams3h-filament", { detail: { entityId }, bubbles: true, composed: true })
    );
  };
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
      (_, i) => cfg.ams3h_trays?.[i] || trayEntities[`tray_${i + 1}`]?.entity_id || ""
    );
    r.zones = [1, 2].map((z) =>
      ["temperature", "humidity"].reduce(
        (zone, key) => {
          const translatedZone = zones.find((candidate) => candidate.zone === z);
          const configured =
            cfg["zone_" + z + "_" + key + "_entity"] ||
            (r.count === 9 && z === 1 && key === "temperature"
              ? cfg.custom_temperature
              : r.count === 9 && z === 1 && key === "humidity"
                ? cfg.custom_humidity
                : "");
          const translatedEntity = translatedZone?.[key as "temperature" | "humidity"];
          zone[key] = configured || translatedEntity?.entity_id || "";
          return zone;
        },
        {} as Record<string, string>
      )
    );
    const remainingEntity = helpers.getBambuDeviceEntities(this._hass, cfg.ams, [
      "remaining_drying_time",
    ]).remaining_drying_time;
    r.remaining = remainingEntity?.entity_id || "";
    const ambient = helpers.getBambuDeviceEntities(this._hass, cfg.ams, ["ams_temp", "humidity"]);
    r.ambient = {
      temperature: cfg.custom_temperature || ambient.ams_temp?.entity_id || "",
      humidity: cfg.custom_humidity || ambient.humidity?.entity_id || "",
    };
    const parent = dev?.via_device_id;
    const parentEntities = parent
      ? helpers.getBambuDeviceEntities(this._hass, parent, ["active_tray", "print_status"])
      : {};
    r.activeEntity = cfg.active_tray_entity || parentEntities.active_tray?.entity_id || "";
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

  /* Photo style: the AMS cut from a photo of its printer, see rack-photo.ts */
  _renderAms3hPhoto(r, slots, active) {
    const hass = this._hass,
      cfg = this._config;
    const geo = RACK_PHOTO[r.count === 7 ? "ams3p" : "ams3h"];
    const panels = this._rackPanels(r);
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
    const svg = renderRackPhoto(
      geo,
      {
        slots,
        active,
        dryingSlots: drying.active ? drying.slots : new Set<number>(),
        showLabels: cfg.show_labels !== false,
        showEmptyLabel: !!cfg.show_empty_label,
        readings:
          cfg.show_info_bar !== false ? [reading(panels[0]), reading(panels[1])] : undefined,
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

  _rackPanels(r) {
    if (r.count === 9) {
      const dryer = {
        ...r.zones[0],
        remaining_drying_time: r.zones[0].remaining_drying_time || r.remaining,
      };
      return [
        { zone: r.zones[1], dryer: false },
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
    const panels = this._rackPanels(r);
    const dryer = panels.find((p) => p?.dryer);
    const drying = this._ams3hDrying(dryer?.zone || {}, r.count === 9 ? [6, 8] : []);
    return `<style>
      :host{display:block;height:100%;position:relative;
        --a2p-panel:var(--ha-card-background,var(--card-background-color,#242424));
        --a2p-slot-outline:color-mix(in srgb,var(--secondary-text-color,#888) 72%,var(--a2p-panel));
        --a2p-text:var(--primary-text-color,#ddd);
        --a2p-secondary:var(--secondary-text-color,#888);
        --a2p-accent:var(--primary-color,#bbf747);
        --a2p-warm:var(--ams3h-drying-color,var(--warning-color,#ffa340));
        --a2p-drying-temperature:var(--ams3h-drying-temperature-color,var(--error-color,#ff4d4f));
      }ha-card{display:flex;flex-direction:column;justify-content:center;height:100%;min-height:312px;padding:12px 0;box-sizing:border-box;overflow:hidden;background:var(--a2p-panel);border:0;border-radius:16px}
      .art{display:block;flex:none;width:100%;height:auto;aspect-ratio:1096/532;color:var(--a2p-text);font-family:var(--ha-font-family-body,"Segoe UI","Microsoft YaHei",sans-serif)}
      text{fill:currentColor;pointer-events:none}.slot{color:#ddd;cursor:pointer}.slot-frame{fill:#131313;stroke:var(--a2p-slot-outline);stroke-width:1;vector-effect:non-scaling-stroke}
      .slot-number{fill:#404040;stroke:#777;stroke-width:.6;vector-effect:non-scaling-stroke}
      .dimmed > .slot-frame,.dimmed > .slot-number{opacity:1}
      .slot.active .slot-frame{stroke:var(--a2p-text)}.dimmed{opacity:1}.dimmed > :not(text):not(.slot-frame):not(.slot-number):not(.drying-indicator):not(.drying-frame):not(.spool),.dimmed.empty > .spool,.dimmed.offline > .spool{opacity:.32}.offline{color:#888}
      .tube{fill:none;stroke:var(--a2p-secondary);stroke-width:4;stroke-dasharray:8 8}.feed.active .tube{stroke:var(--feed-color);stroke-width:6;stroke-dasharray:none}
      .tool-frame{fill:none;stroke:transparent}.feed.active .tool-frame{stroke:var(--a2p-text);stroke-width:2;vector-effect:non-scaling-stroke}
      .feed.active .tool > path:not(:last-child){stroke:var(--a2p-text);stroke-width:1.5}.tool-filament{fill:none;stroke:var(--feed-color);stroke-width:6;stroke-linecap:round}
      .tool > path:not(:last-child){stroke:var(--a2p-text);stroke-width:1;stroke-linejoin:round}.zone{color:var(--a2p-text)}
      .nozzle-sizes{transform:translateY(10px);display:block;flex:none;width:100%;height:auto;aspect-ratio:1096/44;color:var(--a2p-text);font-family:var(--ha-font-family-body,"Segoe UI","Microsoft YaHei",sans-serif)}
      .nozzle-size rect{fill:var(--a2p-panel);stroke:var(--a2p-slot-outline);stroke-width:1;vector-effect:non-scaling-stroke}
      .drying-frame{fill:none;stroke:var(--a2p-warm);stroke-width:2;pointer-events:none;stroke-opacity:.7;animation:a2pDrying 2.8s linear infinite}
      .drying-indicator{pointer-events:visiblePainted}
      @keyframes a2pDrying{0%,100%{stroke-opacity:.7;animation-timing-function:ease-out}25%{stroke-opacity:1;animation-timing-function:ease-in}50%{stroke-opacity:.7;animation-timing-function:ease-out}75%{stroke-opacity:.4;animation-timing-function:ease-in}}
      @media(prefers-reduced-motion:reduce){.drying-frame{animation:none}}
      .slot:focus-visible{outline:3px solid var(--a2p-accent)}
      .nozzle-badge{position:absolute;top:10px;right:14px;z-index:2}
      </style><ha-card><svg class="art ams3h-art" viewBox="152 64 1096 532" xmlns="http://www.w3.org/2000/svg" aria-label="AMS-3${r.count === 7 ? "P" : "H"}${a2pText(this?._hass, "spoolStatus")}">
      <defs><linearGradient id="spool-shade" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient></defs>
      <rect x="152" y="64" width="1096" height="532" rx="18" fill="var(--a2p-panel)"/>
      <path d="M152 496H1248V578Q1248 596 1230 596H170Q152 596 152 578Z" fill="none"/>
      ${this._config.show_info_bar !== false ? panels.map((p, i) => (p ? this._ams3hZone(p.zone, i + 1, i ? 1120 : 177, p.dryer) : "")).join("") : ""}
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
          const x = rackSlotX(i + 1, r.count);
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
    const x = rackSlotX(s.number, s.count),
      y = s.number % 2 === 0 ? 80 : 292;
    const backRow = s.number % 2 === 0;
    const percentageY = backRow ? 40 : 38;
    const materialY = y + (backRow ? 184 : 174);
    const cls = `slot${drying ? " drying" : ""}${active ? " active" : hasActive ? " dimmed" : ""}${s.empty ? " empty" : ""}${s.offline ? " offline" : ""}`;
    const label = s.external ? `${s.number}-EXT` : s.number;
    const title = `${label} · ${s.material} · ${s.name} · ${s.remaining}${active ? a2pText(this?._hass, "inUse") : ""}`;
    const dryingMark = drying
      ? `<g class="drying-indicator" role="img" aria-label="${a2pText(this._hass, "dryingStatus")}"><title>${a2pText(this._hass, "dryingStatus")}</title><g transform="translate(${x + 49} ${y + 13})" fill="none" stroke="var(--a2p-warm)" stroke-width="2.5" stroke-linecap="round"><path d="M3 23C-2 18 8 13 3 8M11 23C6 18 16 13 11 3M19 23C14 18 24 13 19 8"/></g></g><path class="drying-frame" d="M${x - 72} ${y + 3}H${x + 72}A12 12 0 0 1 ${x + 84} ${y + 15}V${y + 180}A12 12 0 0 1 ${x + 72} ${y + 192}H${x - 72}A12 12 0 0 1 ${x - 84} ${y + 180}V${y + 15}A12 12 0 0 1 ${x - 72} ${y + 3}Z"/>`
      : "";
    const colors = s.colors.length ? s.colors : [s.color];
    // 旋转条纹：整圈 360° 匀速转动，用 mask 精确裁到耗材填充带（mask 认描边，
    // clipPath 只认填充，会导致中间空心处也出现动画）。
    const bandMask =
      s.amount > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? `<mask id="a2p-band-${s.number}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse">` +
          `<circle r="34" fill="none" stroke="#fff" stroke-width="25" pathLength="100" stroke-dasharray="${s.amount} ${100 - s.amount}" transform="rotate(-90)"/></mask>`
        : "";
    // 沿圆周方向的光带：几段同起点的圆弧叠出「头亮尾淡」的光圈，整组匀速旋转。
    const ringLight = ["17 83", "11 89", "6 94", "2 98"]
      .map(
        (dash, i) =>
          `<circle r="34" fill="none" stroke="#ffffff" stroke-width="25" pathLength="100"` +
          ` stroke-dasharray="${dash}" stroke-opacity="${[".08", ".10", ".14", ".18"][i]}"/>`
      )
      .join("");
    const spin =
      active && bandMask
        ? `${bandMask}<g mask="url(#a2p-band-${s.number})" style="pointer-events:none"><g>${ringLight}` +
          `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="12s" repeatCount="indefinite"/></g></g>`
        : "";
    const segments = colors
      .map(
        (c, i) =>
          `<circle cx="0" cy="0" r="34" fill="none" stroke="${esc(c)}" stroke-width="25" pathLength="100" stroke-dasharray="${s.amount / colors.length} ${100 - s.amount / colors.length}" stroke-dashoffset="${(-i * s.amount) / colors.length}" transform="rotate(-90)"/>`
      )
      .join("");
    return `<g class="${cls}" data-slot="${s.number}" data-entity="${esc(s.entity)}" role="button" tabindex="0" aria-label="${esc(title)}"><title>${esc(title)}</title>
        <rect class="slot-frame" x="${x - 87}" y="${y}" width="174" height="195" rx="15"/>${dryingMark}
        <rect class="slot-number" x="${x - 77}" y="${y + 10}" width="${s.external ? 82 : 29}" height="29" rx="14" fill="#343434"/>
        ${ams3hText(x - 63, y + 34, label, 25, s.external ? "" : 'text-anchor="middle"')}
        <g transform="translate(${x} ${y + 93})" class="spool">
          ${
            s.empty || s.offline
              ? `<circle r="51" fill="#1e1e1e" stroke="#555" stroke-width="2" stroke-dasharray="4 4"/>${ams3hText(0, 9, s.offline ? "—" : "/", 26, 'text-anchor="middle" fill="#888"')}`
                : `<circle r="51" fill="#282828" stroke="#686868" stroke-width="3"/>${segments}<circle r="46" fill="url(#spool-shade)"/><circle r="20" fill="#131313" stroke="#555" stroke-width="4"/>${s.pct ? ams3hText(0, percentageY, s.pct, 18, 'text-anchor="middle" fill="#e8e8e8"') : ""}<path d="M35 0h9" stroke="#888" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/>${spin}`
          }
              </g>${this._config.show_labels !== false && (!s.empty || this._config.show_empty_label) ? ams3hText(x, materialY, s.material.length > 13 ? s.material.slice(0, 12) + "…" : s.material, 25, 'class="slot-label" text-anchor="middle"') : ""}</g>`;
  }
  _ams3hPath(s, active) {
    const x = rackSlotX(s.number, s.count),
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
