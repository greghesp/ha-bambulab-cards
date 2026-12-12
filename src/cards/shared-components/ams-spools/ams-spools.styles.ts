import { css } from "lit";

export default css`
  :host {
    display: flex;
    flex-grow: 1;
    width: 100%;
  }

  .ha-bambulab-spool {
    width: calc(25% - 5px);
    min-width: calc(25% - 5px);
    max-width: calc(25% - 5px);
    padding: 0px 2px;
    height: 100%;
  }

  .ha-bambulab-spool.ht {
    width: calc(100% - 5px);
    min-width: calc(100% - 5px);
    max-width: calc(100% - 5px);
    padding: 0px 2px;
  }

  /* Two rows of up to five spools (AMS 3H) */
  .ha-bambulab-spool.two-rows {
    width: calc(20% - 4px);
    min-width: calc(20% - 4px);
    max-width: calc(20% - 4px);
    height: auto;
  }

  .v-spools-wrapper {
    display: flex;
    flex-wrap: nowrap;
    justify-content: center;
    width: 100%;
    gap: 5px;
    box-sizing: border-box;
    height: 100%;
  }

  .v-spools-wrapper.start {
    justify-content: flex-start;
  }

  .v-spools-wrapper.two-rows {
    flex-wrap: wrap;
    align-content: stretch;
    row-gap: 8px;
  }
`;
