import { css } from "lit";

export default css`
  :host {
    --dark-background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --text-primary: var(--primary-text-color, #ffffff);
    --text-secondary: var(--secondary-text-color, #888888);
    --accent-color: #4caf50;
    --screen-control-background: var(
      --control-background,
      var(--secondary-background-color, rgba(var(--rgb-primary-text-color, 127, 127, 127), 0.1))
    );
    --screen-divider-color: var(
      --divider-color,
      rgba(var(--rgb-primary-text-color, 127, 127, 127), 0.1)
    );
    --control-hover-background: rgba(var(--rgb-primary-text-color, 127, 127, 127), 0.2);
    --control-active-background: rgba(var(--rgb-primary-text-color, 127, 127, 127), 0.3);
    --control-disabled-background: rgba(var(--rgb-primary-text-color, 127, 127, 127), 0.1);
  }

  .ha-bambulab-ssc {
    position: relative;
    width: 100%;
    background: var(--dark-background);
    height: 300px;
    overflow: hidden;
  }

  .ha-bambulab-ssc.minimal {
    height: auto;
  }

  .ha-bambulab-ssc-minimal-container {
    padding: 12px 16px;
    box-sizing: border-box;
    display: flex;
    flex-direction: row;
    gap: 12px;
    align-items: center;
  }

  .ha-bambulab-ssc-minimal-media {
    display: flex;
    flex-direction: row;
    gap: 8px;
    align-items: center;
    flex: 0 0 auto;
  }

  .ha-bambulab-ssc-minimal-cover {
    flex: 0 0 auto;
    width: 56px;
    height: 56px;
    padding: 4px;
    box-sizing: border-box;
    border-radius: 4px;
    overflow: hidden;
    background: var(--screen-control-background);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .ha-bambulab-ssc-minimal-camera {
    flex: 0 0 auto;
    width: 56px;
    height: 56px;
    padding: 4px;
    box-sizing: border-box;
    border-radius: 4px;
    overflow: hidden;
    background: var(--screen-control-background);
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }

  .ha-bambulab-ssc-minimal-cover-image {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  .ha-bambulab-ssc-minimal-camera-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    display: block;
  }

  .ha-bambulab-ssc-minimal-camera ha-camera-stream {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }

  .ha-bambulab-ssc-minimal-cover-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
  }

  .ha-bambulab-ssc-minimal-camera-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
  }

  .ha-bambulab-ssc-minimal-cover-fallback ha-icon {
    --mdc-icon-size: 28px;
  }

  .ha-bambulab-ssc-minimal-camera-fallback ha-icon {
    --mdc-icon-size: 28px;
  }

  .ha-bambulab-ssc-minimal-status {
    flex: 1 1 auto;
    min-width: 0;
  }

  .ha-bambulab-ssc-minimal-header {
    display: flex;
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
    min-width: 0;
  }

  .ha-bambulab-ssc-minimal-name {
    color: var(--text-primary);
    font-size: 0.9em;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .ha-bambulab-ssc-minimal-printer-status {
    color: var(--text-secondary);
    font-size: 0.85em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 0 0 auto;
    text-align: right;
  }

  .ha-bambulab-ssc-status-bar.minimal {
    gap: 8px;
  }

  .ha-bambulab-ssc-status-bar.minimal .ha-bambulab-ssc-status-text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* printer name moved above progress bar in minimal mode */

  .ha-bambulab-ssc-screen-container {
    display: flex;
    width: 100%;
    height: 100%;
    padding: 20px;
    box-sizing: border-box;
    gap: 12px;
    overflow: hidden;
  }

  .ha-bambulab-ssc-left-column {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    align-items: stretch;
    gap: 4px;
  }

  .ha-bambulab-ssc-preview-and-status {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    justify-content: flex-start;
    width: auto;
    min-width: 0;
    min-height: 0;
    flex: 1 1 auto;
  }

  .ha-bambulab-ssc-preview {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    position: relative;
  }

  .ha-bambulab-ssc-preview.video-feed {
    container-type: size;
  }

  .ha-bambulab-ssc-progress-container {
    flex: 0 0 auto;
    width: 100%;
  }

  .ha-bambulab-ssc-progress-bar {
    width: 100%;
    height: 4px;
    background: var(--control-disabled-background);
    border-radius: 2px;
    margin-bottom: 4px;
  }

  .ha-bambulab-ssc-progress {
    height: 100%;
    background: var(--ha-bambulab-progress-color, var(--accent-color));
    border-radius: 2px;
    margin-top: 8px;
    transition: width 0.3s ease;
  }

  .ha-bambulab-ssc-status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 0;
  }

  .ha-bambulab-ssc-status-text {
    color: var(--text-secondary);
    font-size: 0.9em;
    text-align: left;
    min-width: 0;
  }

  .ha-bambulab-ssc-status-time {
    flex: 0 0 auto;
    color: var(--text-secondary);
    font-size: 0.9em;
    text-align: right;
    min-width: 0;
  }

  .ha-bambulab-ssc-control-buttons {
    display: flex;
    flex-direction: row;
    flex: 0 0 auto;
    justify-content: flex-start;
    max-width: none;
    width: 100%;
    height: auto;
    margin-top: 0px;
    gap: clamp(1px, 1vw, 4px);
  }

  .ha-bambulab-ssc-controls-page {
    display: flex;
    flex: 1;
    flex-direction: row;
    gap: 12px;
    align-items: center;
    justify-content: center;
  }

  .ha-bambulab-ssc-extra-controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 70px;
    width: 100%;
  }

  .ha-bambulab-ssc-control-button {
    display: flex;
    flex: 1 1 auto;
    width: 100%;
    height: 48px;
    min-width: 0;
    max-height: none;
    min-height: 48px;
    padding: 4px;
    background: var(--screen-control-background);
    border: none;
    border-radius: 4px;
    color: var(--text-primary);
    cursor: pointer;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease;
  }

  .ha-bambulab-ssc-control-button.on {
    background: rgb(255, 165, 0);
  }

  .ha-bambulab-ssc-control-button.on:hover {
    background: rgba(255, 165, 0, 0.7);
  }

  .ha-bambulab-ssc-control-button:disabled {
    background: var(--control-disabled-background);
    cursor: not-allowed;
    opacity: 0.5;
    pointer-events: none;
  }

  .ha-bambulab-ssc-control-button:hover {
    background: var(--control-hover-background);
  }

  .ha-bambulab-ssc-control-button.warning {
    background: var(--error-color);
  }

  .ha-bambulab-ssc-control-button ha-icon {
    --mdc-icon-size: 24px;
  }

  .ha-bambulab-ssc-sensors {
    display: flex;
    flex-direction: column;
    flex: none;
    max-width: 70px;
    min-width: 0;
    width: 70px;
    height: 100%;
    margin-top: 0;
    justify-content: flex-start;
    align-items: stretch;
    background: var(--screen-control-background);
    border-radius: 4px;
    color: var(--text-primary);
    padding: 8px;
    box-sizing: border-box;
    cursor: pointer;
  }

  .sensor {
    position: relative;
    flex: 0 1 24%;
    max-height: 24%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
    border-bottom: 1px solid var(--screen-divider-color);
  }

  /* Five sensors instead of four */
  .ha-bambulab-ssc-sensors.compact .sensor {
    gap: 0;
  }

  .sensor:last-child,
  .sensor:has(+ .ams) {
    border-bottom: none;
  }

  .invisible-placeholder {
    opacity: 0;
    pointer-events: none !important;
  }

  .sensor-target-value {
    font-size: 14px;
    color: var(--text-secondary);
  }

  .sensor-value {
    font-size: 17px;
    color: var(--text-primary);
  }

  /* Two fan speeds share the one value line, so it gets slightly smaller text */
  .sensor-value.dual-value {
    font-size: 12px;
  }

  /* The three icons over the two fan speeds sit closer together to fit the narrower card */
  .twoicons.dual-icons {
    gap: 0;
  }

  .twoicons.dual-icons ha-icon {
    margin: 0 -1px;
  }

  .sensor-value ha-icon[icon="mdi:alert-outline"] {
    color: #ffeb3b;
  }

  .sensor ha-icon {
    --mdc-icon-size: 1.2em;
    color: var(--text-secondary);
  }

  .icon-and-target {
    display: flex;
    flex-direction: row;
    gap: 4px;
  }

  .circle-container {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 75%;
    height: 100%;
    margin: 0 auto;
  }

  .outer-slice {
    fill: #7f8c8d; /* Dark grey */
    transition: fill 0.3s ease;
  }

  .inner-slice {
    fill: #bdc3c7; /* Light grey */
    transition: fill 0.3s ease;
  }

  .middle {
    fill: #7f8c8d; /* Dark grey */
    transition: fill 0.3s ease;
  }

  .outer-slice:hover {
    fill: #5a6b76; /* Darker grey */
  }

  .inner-slice:hover {
    fill: #95a5a6; /* Medium grey */
  }

  .middle:hover {
    fill: #5a6b76; /* Darker grey */
  }

  .outer-slice:active {
    fill: #34495e; /* Darker grey when clicked */
  }

  .inner-slice:active {
    fill: #7f8c8d; /* Darker grey when clicked */
  }

  .middle:active {
    fill: #34495e; /* Darker grey when clicked */
  }

  .move-axis-container {
    position: relative;
    width: 200px;
    height: 200px;
    margin: 0 auto;
    transform: scale(1.25);
  }

  .move-axis-container svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  .label {
    width: 20px;
    height: 20px;
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    justify-content: center;
    align-items: center;
    pointer-events: none;
  }

  .label ha-icon {
    width: 25px;
    height: 25px;
    pointer-events: none;
    color: black;
  }

  .menu-left {
    position: absolute;
    top: 0px;
    left: 0px;
    z-index: 1000;
  }

  .menu-left button {
    padding: 0px 0px;
  }

  .menu-left ha-icon {
    --mdc-icon-size: 36px;
  }

  .ams {
    flex: 0 1 16%;
    max-height: 16%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: auto;
  }

  .ams-page-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    height: 100%;
    width: 100%;
    padding-top: 0px;
  }

  .close-button {
    position: absolute;
    top: 0px;
    right: 0px;
    background: none;
    border: none;
    color: var(--secondary-text-color);
    cursor: pointer;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1;
  }

  .close-button:hover {
    color: var(--primary-text-color);
  }

  .ams-selector-wrapper {
    width: 100%;
    display: flex;
    justify-content: center;
    overflow: hidden;
  }

  .ams-selector {
    display: flex;
    flex-direction: row;
    justify-content: flex-start;
    gap: 8px;
    padding: 0px;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: thin;
    -webkit-overflow-scrolling: touch;
    width: 100%;
  }

  .ams-selector-item {
    cursor: pointer;
    padding: 4px;
    border-radius: 8px;
    transition: background-color 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .ams-selector-item svg {
    display: block;
  }

  .ams-selector-item:hover {
    background-color: var(--ha-card-background, var(--card-background-color));
  }

  .ams-selector-item.selected {
    background-color: var(--primary-color);
  }

  .ams3h3p-container {
    margin-top: 4px;
    width: 100%;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    --ha-bambulab-spool-min-height: 81px;
  }

  /* The gauge graphic keeps its aspect ratio, so it is as wide as the height available allows */
  .ams3h3p-container.gauge {
    display: flex;
    justify-content: center;
    align-items: center;
    container-type: size;
  }

  .ams3h3p-container.gauge bambu-lab-ams3h-graphic {
    width: min(100%, calc(100cqh * 1096 / 580));
    aspect-ratio: 1096 / 580;
  }

  .spool-container,
  .gauge-container {
    display: flex;
    margin-top: 4px;
    width: 100%;
    flex: 1;
    min-height: 0;
  }

  .gauge-container {
    position: relative;
    overflow: hidden;
  }

  .controls-page-container {
    position: relative;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .extra-controls-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 16px;
    color: var(--text-primary);
  }

  .extra-controls-content h2 {
    margin: 0;
    font-size: 1.2em;
    color: var(--text-primary);
  }

  .power-button {
    top: 4px;
    left: 4px;
    background: var(--screen-control-background);
    border: none;
    border-radius: 4px;
    color: var(--text-primary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease;
    padding: 8px;
    z-index: 1;
  }

  .ha-bambulab-ssc-control-button.power-button.on,
  .power-button.on {
    background: #2ecc40 !important;
  }

  .power-button.off {
    background: var(--screen-control-background) !important;
  }

  .power-button.off .power-icon {
    color: #f44336 !important;
  }

  .power-button.on .power-icon {
    color: var(--text-primary) !important;
  }

  .power-button:hover {
    background: var(--control-hover-background);
  }

  .power-button ha-icon {
    --mdc-icon-size: 24px;
  }

  .bed-move-controls-container {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
    background: var(--screen-control-background);
    border-radius: 4px;
    width: 56px;
    height: fit-content;
    align-items: center;
  }

  .bed-move-controls-container ha-icon {
    --mdc-icon-size: 24px;
    color: var(--text-primary);
    margin-bottom: 4px;
  }

  .bed-move-control-button {
    background: var(--screen-control-background);
    border: none;
    border-radius: 4px;
    color: var(--text-primary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease;
    padding: 8px;
  }

  .bed-move-control-button:hover {
    background: var(--control-hover-background);
  }

  .bed-move-control-button:active {
    background: var(--control-active-background);
    transform: scale(0.95);
  }

  .bed-move-control-button ha-icon {
    color: var(--text-primary);
  }

  .bed-move-control-button:disabled {
    background: var(--control-disabled-background);
    cursor: not-allowed;
    opacity: 0.5;
    pointer-events: none;
  }

  .video-toggle-button,
  .sensor-toggle-button {
    position: absolute;
    top: 1px;
    left: 1px;
    background: none;
    border: none;
    color: var(--text-primary);
    cursor: pointer;
    padding: 6px;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s;
  }

  .sensor-toggle-button {
    left: auto;
    right: 1px;
  }

  .video-toggle-button ha-icon,
  .sensor-toggle-button ha-icon {
    --mdc-icon-size: 22px;
    filter:
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000);
  }

  .video-maximize-btn,
  .video-minimize-btn,
  .video-maximizefull-btn {
    position: absolute;
    bottom: 0px;
    right: 0px;
    z-index: 2;
    background: none;
    border: none;
    box-shadow: none;
    padding: 2px;
    margin: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .video-minimize-btn {
    right: 28px;
  }

  /* Exactly as large as the picture, so the buttons sit on it */
  .video-wrapper {
    position: relative;
    flex: none;
    aspect-ratio: var(--video-aspect);
    width: min(100cqw, calc(100cqh * var(--video-aspect)));
  }

  .video-wrapper ha-camera-stream {
    display: block;
    width: 100%;
    height: 100%;
    /* Home Assistant's player otherwise leaves room for its toolbar, even in fullscreen */
    --video-max-height: none;
  }

  .video-maximize-btn ha-icon,
  .video-minimize-btn ha-icon,
  .video-maximizefull-btn ha-icon {
    --mdc-icon-size: 28px;
    background: none;
    filter:
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 0.5px #000);
  }

  /* The video is dark in every theme, so the icons can't use the theme's text color.
     The outline keeps them visible where the video doesn't fill the preview. */
  .ha-bambulab-ssc-preview.video-feed button {
    color: #ffffff;
  }

  .ha-bambulab-ssc-preview.video-feed button ha-icon {
    filter:
      drop-shadow(1px 1px 0 #000)
      drop-shadow(-1px -1px 0 #000)
      drop-shadow(0 0 1px #000);
  }

  .fullscreen {
    position: fixed !important;
    inset: 0;
    z-index: 2000 !important;
  }

  .ha-bambulab-ssc-left-column.video-maximized {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: black;
    overflow: hidden;
  }

  .video-maximized .ha-bambulab-ssc-preview-and-status {
    width: 100%;
    height: 100%;
  }

  .ha-bambulab-ssc-left-column.video-maximized img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    background: black;
    margin: 0;
    padding: 0;
  }

  .mirrored {
    transform: scaleX(-1);
  }

  /* Model download overlay styles */
  .cover-image-wrapper {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
  }

  .cover-image-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    background: transparent;
  }

  .cover-image-fallback ha-icon {
    --mdc-icon-size: 48px;
  }

  .model-download-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    z-index: 2;
  }

  .model-download-text {
    background: rgba(0, 0, 0, 0.6);
    color: white;
    padding: 6px 10px;
    border-radius: 6px;
    font-weight: 600;
    font-size: 1.1rem;
  }

  /* Ensure cover image fits its container without clipping */
  .cover-image-wrapper img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

  /* Cover image that fills with the print progress */
  .cover-fill {
    container-type: size;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .cover-fill-box {
    position: relative;
    flex: none;
    aspect-ratio: var(--cover-fill-aspect, 1);
    width: min(100cqw, calc(100cqh * var(--cover-fill-aspect, 1)));
  }

  .cover-fill-box img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }

  .cover-fill-pending {
    opacity: 0.3;
    filter: grayscale(1);
  }

  .cover-fill-done {
    clip-path: inset(var(--cover-fill-remaining, 0%) 0 0 0);
  }

  .cover-fill-level {
    position: absolute;
    left: 0;
    right: 0;
    top: var(--cover-fill-remaining, 0%);
    height: 2px;
    transform: translateY(-50%);
    border-radius: 1px;
    background: var(--ha-bambulab-progress-color, var(--accent-color));
  }

  .image_camera {
    display: block;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

`;
