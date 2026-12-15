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

  .gauge-card-notice {
    padding: 14px 16px;
    color: var(--secondary-text-color);
    text-align: center;
  }
`;
