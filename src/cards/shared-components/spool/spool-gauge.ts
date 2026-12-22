import { getContrastingTextColor } from "../../../utils/helpers";

export interface SpoolGaugeOptions {
  slot: number;
  colors: string[];
  amount: number;
  empty: boolean;
  offline?: boolean;
  percentage?: string;
  percentageY?: number;
  active?: boolean;
}

function escapeXml(value: string): string {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function renderSpoolGauge(options: SpoolGaugeOptions): string {
  const {
    amount,
    empty,
    offline = false,
    percentage = "",
    percentageY = 38,
    active = false,
  } = options;
  // Each gauge view has its own shadow root. Stable slot IDs let Lit reuse
  // unchanged SVG (including the active animation) across hass updates.
  const id = `spool-gauge-${options.slot}`;

  if (empty || offline) {
    return `<g class="spool-gauge"><circle r="51" fill="#1e1e1e" stroke="#555" stroke-width="2" stroke-dasharray="4 4"/>` +
      `<text x="0" y="9" font-size="26" text-anchor="middle" fill="#888">${offline ? "—" : "/"}</text></g>`;
  }

  const colors = options.colors.length ? options.colors : ["#888888"];
  const segments = colors
    .map(
      (color, index) =>
        `<circle cx="0" cy="0" r="34" fill="none" stroke="${escapeXml(color)}" stroke-width="25" pathLength="100"` +
        ` stroke-dasharray="${amount / colors.length} ${100 - amount / colors.length}"` +
        ` stroke-dashoffset="${(-index * amount) / colors.length}" transform="rotate(-90)"/>`
    )
    .join("");
  const percentageColor = getContrastingTextColor(colors[0]);
  const reduceMotion =
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bandMask = amount > 0 && !reduceMotion
    ? `<mask id="${id}-band" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse">` +
      `<circle r="34" fill="none" stroke="#fff" stroke-width="25" pathLength="100"` +
      ` stroke-dasharray="${amount} ${100 - amount}" transform="rotate(-90)"/></mask>`
    : "";
  const ringLight = ["17 83", "11 89", "6 94", "2 98"]
    .map(
      (dash, index) =>
        `<circle r="34" fill="none" stroke="#fff" stroke-width="25" pathLength="100"` +
        ` stroke-dasharray="${dash}" stroke-opacity="${[".08", ".10", ".14", ".18"][index]}"/>`
    )
    .join("");
  const spin = active && bandMask
    ? `${bandMask}<g mask="url(#${id}-band)" style="pointer-events:none"><g>${ringLight}` +
      `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="12s" repeatCount="indefinite"/></g></g>`
    : "";

  return `<g class="spool-gauge"><defs><linearGradient id="${id}-shade" x1="0" y1="0" x2="1" y2="1">` +
    `<stop stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".16"/>` +
    `</linearGradient></defs><circle r="51" fill="#282828" stroke="#686868" stroke-width="3"/>` +
    `${segments}<circle r="46" fill="url(#${id}-shade)"/><circle r="20" fill="#131313" stroke="#555" stroke-width="4"/>` +
    `${percentage ? `<text x="0" y="${percentageY}" font-size="18" text-anchor="middle" style="fill:${percentageColor}">${escapeXml(percentage)}</text>` : ""}` +
    `<path d="M35 0h9" stroke="#888" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/>${spin}</g>`;
}
