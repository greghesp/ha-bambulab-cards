import { css } from "lit";

export default css`
  :host {
    height: auto;
  }

  ha-card {
    height: auto;
    min-height: 0;
  }

  .title {
    font-weight: normal;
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

  .gauge-number {
    position: absolute;
    z-index: 1;
    top: 3px;
    left: 3px;
    display: grid;
    width: clamp(14px, 20%, 26px);
    aspect-ratio: 1;
    place-items: center;
    border: 1px solid var(--divider-color, #666);
    border-radius: 50%;
    color: var(--primary-text-color);
    background: var(--ha-card-background, var(--card-background-color, #242424));
    font-size: 10px;
    line-height: 1;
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

  .gauge-card-notice {
    padding: 14px 16px;
    color: var(--secondary-text-color);
    text-align: center;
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