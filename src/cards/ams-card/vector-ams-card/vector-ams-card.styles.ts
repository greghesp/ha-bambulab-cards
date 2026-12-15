import { css } from "lit";

export default css`
  :host {
    --light-reflection-color-low: rgba(255, 255, 255, 0);
    --light-reflection-color-high: rgba(255, 255, 255, 0.2);
    --card-padding-top: 10px;
    --card-padding-bottom: 25px;
    --spool-info-height: 36px;
  }

  .ha-bambulab-vector-ams-card {
    align-items: center;
    box-sizing: border-box;
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 5px 0px;
  }

  .v-wrapper {
    width: 100%;
    flex-grow: 1;
    display: flex;
    flex-direction: column;
  }

  .v-info {
    background: #4f4f4f;
    padding: 0.5em;
    border-radius: 0.5em;
    color: white;
    font-size: smaller;
  }

  .v-ams-container {
    display: flex;
    flex-wrap: nowrap;
    justify-content: center;
    flex-grow: 1;
    width: 100%;
    box-sizing: border-box;
    padding: 0px;
  }
`;
