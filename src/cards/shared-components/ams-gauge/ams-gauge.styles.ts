import { css, unsafeCSS } from "lit";
import { SPOOL_GAUGE_SPIN_CSS } from "../spool/spool-gauge";

export default css`
  ${unsafeCSS(SPOOL_GAUGE_SPIN_CSS)}

  :host {
    display: block;
  }

  /* Fills a positioned parent; the gauges are sized to its height, leaving room for the label */
  :host([fit]) {
    position: absolute;
    inset: 0;
    container-type: size;
  }

  :host([fit]) .gauges {
    padding: 4px 0;
  }

  :host([fit]) .gauge-visual {
    width: min(100%, 164px, max(40px, calc(100cqh - 52px)));
  }

  ams-popup {
    display: block;
  }

  .gauges {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: start;
    gap: 8px;
    padding: 12px 14px 16px;
  }

  .gauges.single {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    padding: 10px 6px 12px;
  }

  .gauges.single .gauge {
    padding: 4px 2px;
  }

  .gauge {
    appearance: none;
    display: flex;
    width: 100%;
    min-width: 0;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: 6px;
    color: var(--primary-text-color);
    background: transparent;
    border: 1px solid transparent;
    border-radius: 8px;
    font: inherit;
    cursor: pointer;
  }

  .gauge:hover {
    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
  }

  .gauge:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 1px;
  }

  .gauge.active {
    border-color: var(--primary-color);
  }

  .gauge:disabled {
    cursor: default;
  }

  .gauge-visual {
    position: relative;
    display: block;
    flex: none;
    width: min(100%, 164px);
    aspect-ratio: 1;
    box-sizing: border-box;
  }

  .gauge-visual svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .gauge-label {
    max-width: 100%;
    overflow: hidden;
    color: var(--secondary-text-color);
    font-size: 13px;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 420px) {
    .gauges {
      gap: 2px;
      padding: 10px 6px 12px;
    }

    .gauge {
      padding: 4px 2px;
    }

    .gauge-label {
      font-size: 11px;
    }
  }
`;
