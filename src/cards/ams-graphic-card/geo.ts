/*
 * AMS Graphic Card — geometry constants and helpers
 *
 * Coordinate system: 1x design units on a 700 x 360 canvas (matching the actual resolution of
 * src/images/*.png). Every layer of every model is aligned to that same canvas, so all the
 * coordinates can be written straight into the geometry table.
 */

export const LABEL_FONT = 20; // filament label font size
export const PCT_FONT = 21; // remaining-percentage font size
/* Bambu reports translucent/clear filament with colour 00000000, the same value an empty tray
   has. Such a loaded tray is drawn in this pale "glass" tint instead of as an empty slot. */
export const TRANSLUCENT_COLOR = "#dfe8ec";

export const FONT_STACK =
  'var(--ha-font-family-body, "Segoe UI", Roboto, "Helvetica Neue", "Microsoft YaHei", sans-serif)';

export interface Slot {
  empty: boolean;
  color: string;
  remain: number;
  hasCustomRemaining?: boolean;
  type: string;
  name: string;
  active: boolean;
  missing?: boolean;
}

export interface LcdField {
  key: "hum" | "temp" | string;
  label: string;
  x: number;
  lx: number;
}

export interface VariantGeo {
  name: string;
  base: string; // key into BASE_IMAGES
  brand?: string; // key into BRAND_IMAGES; the silkscreen layer is drawn only when set
  mech?: boolean; // whether to draw the mechanism layer
  centers: number[]; // spool centre x (relative to the left edge of the viewBox)
  spW: number; // spool width
  spH: number; // spool height
  spY: number; // spool top
  flangeFrac: number; // flange width / spool width
  bandCY: number; // filament band centre y
  matCap: number; // max fraction of the spool the filament band may fill
  labelY: number; // y of the label row
  fade: "a2p" | "none"; // fade the lower half of the spool (AMS / AMS 2 PRO), or no fade
  vb: [number, number, number, number];
  lcd?: boolean; // whether the model has a panel that can be drawn from live values
  clipY?: number; // the spool is fully occluded below this y
  chipMaxY?: number; // upper bound for the remaining-percentage chip (keeps it out of the occluded area)
  bandTop?: number; // top edge of the strip where the base image is re-drawn on top of the spool
  bandBot?: number; // bottom edge of that strip (e.g. the silver buckle on AMS HT)
  lcdFields?: LcdField[];
  lcdLabelY?: number;
  lcdValueY?: number;
  lcdLabelFont?: number;
  lcdValueFont?: number;
  unsupported?: boolean;
}

const VB_DEFAULT: [number, number, number, number] = [0, 0, 700, 360];

/* AMS and AMS 2 PRO share one set of geometry (identical spool positions); they differ only
   in the base image and the silkscreen layer */
const AMS_LIKE: Pick<
  VariantGeo,
  | "centers"
  | "spW"
  | "spH"
  | "spY"
  | "flangeFrac"
  | "bandCY"
  | "matCap"
  | "labelY"
  | "fade"
  | "vb"
  | "mech"
> = {
  centers: [155.75, 284.5, 414.25, 542.75],
  spW: 101,
  spH: 265,
  spY: 19,
  flangeFrac: 0.075,
  bandCY: 150,
  matCap: 0.9,
  labelY: 268,
  fade: "a2p",
  /* Keep equal 12-unit padding above and below the artwork while retaining full-width side padding. */
  vb: [0, -4, 700, 372],
  mech: true,
};

/* Units without a drawing */
const UNSUPPORTED_GEO: VariantGeo = {
  name: "",
  base: "ams2",
  centers: [],
  spW: 0,
  spH: 0,
  spY: 0,
  flangeFrac: 0,
  bandCY: 0,
  matCap: 0,
  labelY: 0,
  fade: "none",
  vb: VB_DEFAULT,
  unsupported: true,
};

export const VARIANTS: { [key: string]: VariantGeo } = {
  ams2pro: {
    name: "AMS 2 PRO",
    base: "ams2",
    brand: "ams2pro",
    ...AMS_LIKE,
  },
  ams: {
    /* The shipped ams.png is the AMS v1 body; this card uses an "AMS 2 body + AMS label" base */
    name: "AMS",
    base: "amsAlt",
    brand: "ams",
    ...AMS_LIKE,
  },
  ht: {
    name: "AMS HT",
    base: "amshtClean",
    centers: [96],
    spW: 111,
    spH: 292,
    spY: 24,
    flangeFrac: 0.075,
    bandCY: 168,
    matCap: 0.9,
    labelY: 265,
    fade: "none",
    /* The artwork spans x 268-434 and y 8-352 of the 700x360 canvas; the viewBox adds 12 units of
       padding on every side so the gap is even all round */
    vb: [256, -4, 190, 368],
    lcd: true,
    /* Past the cover / silver buckle the lower part of the spool is fully occluded */
    clipY: 168,
    chipMaxY: 152,
    /* Re-draw this strip of the base image above the spool, restoring the buckle it covered */
    bandTop: 163,
    bandBot: 184,
    lcdFields: [
      { key: "hum", label: "Humidity", x: 61, lx: 61 },
      { key: "temp", label: "Temperature", x: 129, lx: 129 },
    ],
    lcdLabelY: 205,
    lcdValueY: 224,
    lcdLabelFont: 12,
    lcdValueFont: 18,
  },
  lite: { ...UNSUPPORTED_GEO, name: "AMS Lite" },
};

/* Vertical opacity of the spool: fully visible on top, fading into the dark housing below */
export const FADE_STOPS: [number, number][] = [
  [0.0, 1.0],
  [140 / 360, 1.0],
  [160 / 360, 0.627],
  [180 / 360, 0.251],
  [190 / 360, 0.251],
  [260 / 360, 0.125],
  [330 / 360, 0.0],
  [1.0, 0.0],
];

/* Pick the geometry table from the device model string */
export function variantFromModel(model: string): string {
  const m = String(model || "").toLowerCase();
  if (/\bams[\s_-]*3p\b/i.test(m)) return "ams3p";
  if (/\bams[\s_-]*3h\b/i.test(m)) return "ams3h";
  if (m.includes("lite")) return "lite";
  if (m.includes("ht")) return "ht";
  if (m.includes("2")) return "ams2pro";
  if (m.includes("ams")) return "ams";
  return "ams2pro";
}

export const ams3h3pSlotCount = (variant: string): number =>
  variant === "ams3p" ? 7 : variant === "ams3h" ? 9 : 0;

export function isBlankColor(c: any): boolean {
  if (!c) return true;
  const s = String(c).toLowerCase().replace("#", "").trim();
  return s === "" || s === "00000000" || s === "000000" || s === "none" || s === "nil";
}

export function trayIsEmpty(state: any): boolean {
  const a = state?.attributes || {};
  if (a.empty !== undefined) return a.empty === true || a.empty === "true";
  if (a.unknown === true || a.unknown === "true") return false;
  return (
    [state?.state, a.type].some((value) => String(value).toLowerCase() === "empty") ||
    (!a.type && !a.name && isBlankColor(a.color))
  );
}

/* Filament band height: a tiny value for an empty slot, 95% for full or unknown */
export function remainPct(slot: Slot): number {
  if (slot.empty) return 20;
  const r = slot.remain;
  if (r == null || r < 0 || Number.isNaN(r)) return 95;
  return 20 + (r / 100) * 75;
}

export function esc(s: any): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const _mcv = document.createElement("canvas");
const _mctx = _mcv.getContext("2d") as CanvasRenderingContext2D;
let _fontFam = "";

/* Text width must be measured with the font HA actually renders (the SVG text uses
   --ha-font-family-body); otherwise the measurement comes out too narrow and "100%" overflows
   the frame */
export function fontFamily(): string {
  if (_fontFam) return _fontFam;
  let f = "";
  try {
    f = getComputedStyle(document.documentElement).getPropertyValue("--ha-font-family-body").trim();
  } catch (e) {
    /* ignore */
  }
  _fontFam = f || '"Segoe UI", Roboto, "Microsoft YaHei", sans-serif';
  return _fontFam;
}

export function measureText(text: any, size: number, weight?: number): number {
  const t = String(text);
  if (!_mctx) return t.length * size * 0.62;
  _mctx.font = `${weight || 400} ${size}px ${fontFamily()}`;
  const w = _mctx.measureText(t).width;
  return w > 0 ? w : t.length * size * 0.62;
}

/* Label frame width: measured width plus padding, never below the character-count estimate */
export function chipWidth(text: any, size: number, extra?: number, perChar?: number): number {
  const t = String(text);
  const w = measureText(t, size);
  // Combining marks (e.g. Thai tone marks) sit on another character and take no width
  const chars = t.replace(/\p{M}/gu, "").length;
  return Math.max(
    w + (extra == null ? 18 : extra),
    chars * size * (perChar == null ? 0.72 : perChar)
  );
}

/* Some device registries expose the model only on their owned entities. */
export function amsDeviceModel(device: any, hass: any): string {
  if (!device) return "";
  if (/ams/i.test(device.model || "")) return device.model;
  for (const [id, entity] of Object.entries<any>(hass?.entities || {})) {
    if (entity.device_id !== device.id) continue;
    const a = hass.states?.[id]?.attributes || {};
    for (const model of [a.device_model, a.model, a.device_type]) {
      if (/\bams[\s_-]*3[hp]\b/i.test(model || "")) return model;
    }
  }
  return device.model || "";
}
