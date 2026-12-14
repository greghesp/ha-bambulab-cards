import { css } from "lit";

export default css`
  :host {
    display: block;
    height: 100%;
  }

  ha-card {
    overflow: hidden;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--ha-card-background, var(--card-background-color, #fff));
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px 0;
  }

  /* The AMS HT panel is narrow, so the title gets a line of its own above the centred values;
     AMS / AMS 2 PRO keep the title on the left and the values on the right */
  .head.center {
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    padding: 10px 8px 0;
  }

  .head.center .title {
    max-width: 100%;
    text-align: center;
  }

  .title {
    font-size: 15px;
    font-weight: 500;
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .info {
    display: flex;
    gap: 12px;
    font-size: 14px;
    color: var(--secondary-text-color);
    flex: 0 0 auto;
  }

  /* The nozzle badge goes on its own line above the readings */
  .head.center .info {
    flex: 0 1 auto;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
  }

  .head.center .info bambu-lab-nozzle-badge {
    display: flex;
    flex: 0 0 100%;
    justify-content: center;
  }
  .info .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }

  .info .chip.heater {
    cursor: pointer;
    --mdc-icon-size: 19px;
  }

  .info .chip .heater-icon {
    display: inline-flex;
  }

  .info .chip .val {
    display: inline-flex;
    min-height: 19px;
    align-items: center;
    line-height: 19px;
  }

  .info .ic {
    display: block;
  }

  /* Fill the row with flex when the grid fixes the height; otherwise fall back to the natural
     viewBox height */
  .art {
    display: block;
    width: 100%;
    flex: 1 1 auto;
    min-height: 0;
  }

  .art.ht {
    flex: none;
    height: auto;
  }

  .notice {
    padding: 10px 16px 14px;
    text-align: center;
    color: var(--secondary-text-color);
    font-size: 13px;
  }

  text {
    font-family: var(
      --ha-font-family-body,
      "Segoe UI",
      Roboto,
      "Helvetica Neue",
      "Microsoft YaHei",
      sans-serif
    );
  }

  .slotlabel,
  .slothit {
    cursor: pointer;
  }

  .slotlabel:hover rect {
    fill-opacity: 0.72;
  }

  /* Active spool: same primary-colour accent the classic AMS card uses */
  .active-frame {
    stroke: var(--primary-color, #03a9f4);
  }

  .slotlabel.active rect {
    stroke: var(--primary-color, #03a9f4);
    stroke-width: 2;
  }
`;
