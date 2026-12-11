import { css } from "lit";

export default css`
  :host {
    --light-reflection-color-low: rgba(255, 255, 255, 0);
    --light-reflection-color-high: rgba(255, 255, 255, 0.2);
    --spool-info-height: 36px;
    display: block;
    width: 100%;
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
    /* Two spools' width plus the gap between them and the box's own border and padding */
    width: calc(40% + 6px);
    box-sizing: border-box;
    padding: 4px 4px 4px;
    border: 2px solid var(--divider-color, #5f6368);
    border-radius: 10px;
    transition: border-color 200ms ease-out, background-color 200ms ease-out;
  }

  .dry-box.drying {
    border-color: #ff8a00;
    background: rgba(255, 138, 0, 0.07);
  }

  /* Wraps onto a second line in a narrow card rather than cutting a reading off */
  .dry-box-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 2px 6px;
    min-height: 22px;
    padding: 0 2px 4px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  .dry-box.drying .dry-box-head {
    color: #ff8a00;
  }

  .dry-box-readings {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 2px 8px;
  }

  .dry-box-reading {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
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
    display: flex;
    gap: 5px;
  }

  .dry-box-spools .ha-bambulab-spool.ams3h {
    width: calc(50% - 3px);
    min-width: calc(50% - 3px);
    max-width: calc(50% - 3px);
  }
`;
