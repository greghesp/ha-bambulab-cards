import { css } from "lit";

export default css`
  :host {
    --light-reflection-color-low: rgba(255, 255, 255, 0);
    --light-reflection-color-high: rgba(255, 255, 255, 0.2);
    --spool-info-height: 36px;
    display: block;
    width: 100%;
  }

  :host(.card-layout) {
    --ha-bambulab-spool-info-height: 36px;
  }

  :host(.card-layout) .vector-ams-layout {
    height: 100%;
  }

  :host(.card-layout) .vector-ams-row {
    flex: 1;
    align-items: stretch;
  }

  :host(.card-layout) .dry-box-spools {
    height: 100%;
  }

  .ha-bambulab-spool {
    padding: 0px 2px;
  }

  /* AMS 3H: back row with the dry box, then the front row (spools sized as five per row).
     AMS 3P: back row of three, then the front row of four. */
  .vector-ams-layout {
    width: 100%;
    /* Keep the full front row off the card's edges, as the four-spool layout does */
    box-sizing: border-box;
    padding: 0 5px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
  }

  .vector-ams-row {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: 5px;
  }

  .vector-ams-row.back {
    position: relative;
  }

  .vector-ams-row.back.has-spool-labels .ams3p-zone-readings {
    top: calc(50% - (var(--ha-bambulab-spool-info-height, 56px) + 7px) / 2);
  }

  .ams3p-zone-readings {
    position: absolute;
    z-index: 1;
    top: 50%;
    left: -5px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding-left: 6px;
    transform: translateY(-50%);
    pointer-events: none;
  }

  .ams3p-zone-readings-group {
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .ams3p-zone-name {
    color: var(--secondary-text-color);
    font-size: 11px;
  }

  .ams3p-zone-reading {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
    color: var(--secondary-text-color);
    font-size: 12px;
    cursor: pointer;
    pointer-events: auto;
  }

  .ams3p-zone-reading ha-icon {
    --mdc-icon-size: 15px;
  }

  .ha-bambulab-spool.ams3h {
    width: calc(20% - 4px);
    min-width: calc(20% - 4px);
    max-width: calc(20% - 4px);
  }

  .ha-bambulab-spool.ams3p {
    width: calc(25% - 4px);
    min-width: calc(25% - 4px);
    max-width: calc(25% - 4px);
  }

  .dry-box {
    position: relative;
    width: calc(40% - 3px);
    flex: none;
    box-sizing: border-box;
  }

  .dry-box::before {
    content: "";
    position: absolute;
    z-index: 0;
    top: 0;
    right: -20%;
    bottom: -5px;
    left: -3px;
    box-sizing: border-box;
    border-left: 2px solid var(--divider-color, #5f6368);
    border-bottom: 2px solid var(--divider-color, #5f6368);
    border-bottom-left-radius: 10px;
    pointer-events: none;
    transition: border-color 200ms ease-out;
  }

  .dry-box.drying::before {
    border-color: #ff8a00;
  }

  .dry-box-readings {
    position: absolute;
    z-index: 2;
    top: 50%;
    right: 1px;
    display: flex;
    min-width: max-content;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    gap: 6px;
    font-size: 12px;
    transform: translateY(-50%);
  }

  .vector-ams-row.back.has-spool-labels .dry-box-readings {
    transform: translateY(calc(-50% - (var(--ha-bambulab-spool-info-height, 56px) + 7px) / 2));
  }

  .dry-box-reading {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
    color: var(--secondary-text-color);
    font-size: inherit;
    font-weight: normal;
    cursor: pointer;
    border-radius: 4px;
  }

  .dry-box-reading:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 1px;
  }

  .dry-box-reading ha-icon {
    --mdc-icon-size: 15px;
  }

  .dry-box-spools {
    position: relative;
    z-index: 1;
    display: flex;
    width: 100%;
    min-width: 0;
    align-items: stretch;
    gap: 5px;
  }

  .dry-box-spools .ha-bambulab-spool.ams3h {
    width: calc(50% - 2.5px);
    min-width: calc(50% - 2.5px);
    max-width: calc(50% - 2.5px);
  }

  .drying-label {
    color: var(--warning-color, #ff8a00);
    font-size: 11px;
    font-weight: 600;
  }
`;
