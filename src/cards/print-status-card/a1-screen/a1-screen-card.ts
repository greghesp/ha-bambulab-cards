import * as helpers from "../../../utils/helpers";
import { property, state, query } from "lit/decorators.js";
import { customElement } from "../../../utils/custom-element";
import { html, LitElement, nothing } from "lit";
import { unsafeHTML } from 'lit-html/directives/unsafe-html.js';
import styles from "./a1-screen-styles";
import { hassContext, entitiesContext } from "../../../utils/context";
import { consume } from "@lit/context";
import "~/cards/shared-components/confirmation-prompt/confirmation-prompt";
import "~/cards/shared-components/skip-objects";
import "~/cards/ams-card/vector-ams-card/vector-ams-card";
import "~/cards/shared-components/vector-ams/vector-ams";
import "~/cards/shared-components/ams-spools/ams-spools";
import "~/cards/shared-components/ams-gauge/ams-gauge";
import "~/cards/ams-graphic-card/ams3h-graphic";
import { findAmsZones, layoutAms3h3p, Ams3h3pLayout, AmsZone } from "~/cards/ams-card/zones";
import { AMS_3H_3P_TRAYS } from "~/const";
import "~/cards/shared-components/print-history-popup";
import "~/cards/shared-components/panda-accessories/panda-accessories";
import { isMoveAxisWarningConfirmed, setMoveAxisWarningConfirmed } from "./move-axis-warning";

type ConfirmationState = {
  show: boolean;
  action: "stop" | "pause" | "resume" | "home" | "move" | null;
  title: string;
  body: string;
};

enum MoveAxis {
  X,
  Y,
  Z,
  HOME
}

enum Extruder {
  Retract,
  Extrude
}

enum Page {
  Main,
  Controls,
  Ams,
}

interface AMS {
  device_id: string;
  active: boolean;
  spools: string[];
  // The AMS 3H and AMS 3P are laid out like the unit, in a back and a front row
  ams3h3pLayout?: Ams3h3pLayout<{ entity_id: string }>;
  zones: AmsZone[];
}

// Used until the camera picture has loaded and its own shape is known
const DEFAULT_VIDEO_ASPECT_RATIO = 16 / 9;

const processedCoverImages = new Map<string, { source: string; image: string }>();

@customElement("a1-screen-card")
export class A1ScreenCard extends LitElement {
  @property() public coverImage;
  @property() public _device_id;
  @property({ type: Boolean }) public minimal = false;
  @property({ type: Boolean }) public showPrinterName = false;
  @property({ type: Boolean }) public showCover = false;
  @property({ type: Boolean }) public showCameraFeed = false;
  @property({ type: Boolean }) public coverProgress = false;
  @property({ type: Boolean }) public hideControls = false;
  @property() public amsStyle: "spool" | "gauge" = "spool";
  @property() public showCoverPosition: "left" | "right" = "left";
  @property() public showCameraPosition: "left" | "right" = "right";
  @state() private processedImage: string | null = null;
  private processedImageSource: string | undefined;
  private processingImageSource: string | undefined;
  @state() private minimalCoverImageFailed = false;
  @state() private minimalCameraImageFailed = false;
  @state() private showExtraControls = false;
  @state() private showVideoFeed = false;
  @state() private videoMaximized = false;
  @state() private videoFullyMaximized = false;
  @state() private videoAspectRatio?: number;

  @consume({ context: hassContext, subscribe: true })
  @state()
  public _hass;

  @consume({ context: entitiesContext, subscribe: true })
  @state()
  public _deviceEntities;

  @query('print-history-popup')
  private fileCachePopup!: HTMLElement;

  @query("#cover-image") coverImageElement: HTMLImageElement | undefined;

  @state() private simpleCoverImageFailed = false;
  @state() private coverAspectRatio = 1;

  @state() private confirmation: ConfirmationState = {
    show: false,
    action: null,
    title: "",
    body: "",
  };

  // The move waiting for the move axis warning to be confirmed.
  #pendingMove: { axis: MoveAxis; distance: number } | null = null;
  #amsIncomplete = false;

  @state() private showSkipObjects = false;

  @state() private page = Page.Main;

  @state() private _amsList: AMS[] = [];
  @state() private _selectedAmsIndex: number = 0;

  static styles = styles;

  async #processCoverImage(source: string) {

    return new Promise<string>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";

      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;

        // Set initial canvas size to image dimensions
        canvas.width = img.width;
        canvas.height = img.height;

        // Draw the image
        ctx.drawImage(img, 0, 0);

        // Get the image data
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Find the boundaries of non-transparent pixels
        let minX = canvas.width;
        let minY = canvas.height;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            const alpha = data[(y * canvas.width + x) * 4 + 3];
            if (alpha > 0) {
              minX = Math.min(minX, x);
              minY = Math.min(minY, y);
              maxX = Math.max(maxX, x);
              maxY = Math.max(maxY, y);
            }
          }
        }

        // Calculate the trimmed content dimensions
        const trimmedWidth = maxX - minX;
        const trimmedHeight = maxY - minY;

        // Create new canvas matching the cropped image size.
        const croppedCanvas = document.createElement("canvas");
        croppedCanvas.width = trimmedWidth;
        croppedCanvas.height = trimmedHeight;

        // Draw the cropped image centered in the new canvas
        const croppedCtx = croppedCanvas.getContext("2d")!;
        const xOffset = (croppedCanvas.width - trimmedWidth) / 2;
        const yOffset = (croppedCanvas.height - trimmedHeight) / 2;

        croppedCtx.drawImage(
          canvas,
          minX,
          minY,
          trimmedWidth,
          trimmedHeight,
          xOffset,
          yOffset,
          trimmedWidth,
          trimmedHeight
        );

        resolve(croppedCanvas.toDataURL("image/png"));
      };

      img.onerror = () => {
        resolve("");
      };

      img.src = source;
    });
  }

  async #updateCoverImage() {
    const source = this.coverImage;
    const cachedImage = processedCoverImages.get(this._device_id);

    if (cachedImage && cachedImage.source === source) {
      this.processedImage = cachedImage.image;
      this.processedImageSource = source;
      return;
    }

    if (
      !source ||
      source === this.processedImageSource ||
      source === this.processingImageSource
    ) {
      return;
    }

    this.processingImageSource = source;
    const processedImage = await this.#processCoverImage(source);

    if (this.coverImage === source) {
      this.processedImage = processedImage;
      this.processedImageSource = source;
      if (processedImage) {
        processedCoverImages.set(this._device_id, { source, image: processedImage });
      }
    }

    if (this.processingImageSource === source) {
      this.processingImageSource = undefined;
    }
  }

  async firstUpdated(changedProperties): Promise<void> {
    super.firstUpdated(changedProperties);
    this.observeCardHeight();
    await this.#updateCoverImage();

    this.#getAMSList();
  }

  updated(changedProperties) {
    // Tray attributes and zones can arrive after the first build
    if (changedProperties.has("_hass") && this.#amsIncomplete && this._hass) {
      this.#getAMSList();
    }
    if (changedProperties.has("coverImage")) {
      this.#updateCoverImage();
    }

    if (changedProperties.has("coverImage") || changedProperties.has("processedImage")) {
      this.minimalCoverImageFailed = false;
    }

    if (changedProperties.has("coverImage") || changedProperties.has("processedImage")) {
      this.simpleCoverImageFailed = false;
    }

    if (changedProperties.has("showCameraFeed")) {
      this.minimalCameraImageFailed = false;
    }
  }

  private _handleMinimalCoverImageError() {
    this.minimalCoverImageFailed = true;
  }

  private _handleMinimalCoverImageLoad() {
    this.minimalCoverImageFailed = false;
  }

  private _handleMinimalCameraImageError() {
    this.minimalCameraImageFailed = true;
  }

  private _handleMinimalCameraImageLoad() {
    this.minimalCameraImageFailed = false;
  }

  #renderMinimalCameraTile() {
    if (!this.showCameraFeed) return nothing;

    const cameraRef = this._deviceEntities?.["camera"];
    if (cameraRef && !helpers.isEntityUnavailable(this._hass, cameraRef)) {
      const streamUrl = helpers.getCameraStreamUrl(this._hass, cameraRef);
      if (streamUrl && !this.minimalCameraImageFailed) {
        return html`
          <div class="ha-bambulab-ssc-minimal-camera">
            <img
              class="ha-bambulab-ssc-minimal-camera-image"
              src="${streamUrl}"
              @error="${this._handleMinimalCameraImageError}"
              @load="${this._handleMinimalCameraImageLoad}"
              alt="Camera"
            />
          </div>
        `;
      }
    }

    const p1pCameraRef = this._deviceEntities?.["p1p_camera"];
    if (p1pCameraRef && !helpers.isEntityUnavailable(this._hass, p1pCameraRef)) {
      const src = helpers.getImageUrl(this._hass, p1pCameraRef);
      if (src && !this.minimalCameraImageFailed) {
        return html`
          <div class="ha-bambulab-ssc-minimal-camera">
            <img
              class="ha-bambulab-ssc-minimal-camera-image"
              src="${src}"
              @error="${this._handleMinimalCameraImageError}"
              @load="${this._handleMinimalCameraImageLoad}"
              alt="Camera"
            />
          </div>
        `;
      }
    }

    return html`
      <div class="ha-bambulab-ssc-minimal-camera">
        <div class="ha-bambulab-ssc-minimal-camera-fallback" aria-label="No camera">
          <ha-icon icon="mdi:camera-off-outline"></ha-icon>
        </div>
      </div>
    `;
  }

  // Fraction of the print that is done, by layer, or null when the cover should be shown as is
  // (option off, nothing printing, or layer counts not known yet).
  #coverFillFraction(): number | null {
    if (!this.coverProgress) return null;

    const stateOf = (key: string) => {
      const ref = this._deviceEntities?.[key];
      return ref ? this._hass.states[ref.entity_id]?.state : undefined;
    };
    if (!["running", "pause", "paused", "pausing"].includes(stateOf("print_status"))) return null;

    const currentLayer = Number(stateOf("current_layer"));
    const totalLayers = Number(stateOf("total_layers"));
    if (!Number.isFinite(currentLayer) || !Number.isFinite(totalLayers) || totalLayers <= 0) return null;

    return Math.min(1, Math.max(0, currentLayer / totalLayers));
  }

  private _handleCoverFillLoad(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (img.naturalWidth && img.naturalHeight) {
      this.coverAspectRatio = img.naturalWidth / img.naturalHeight;
    }
  }

  // The cover drawn twice: a faded copy for what is still to print and the normal one clipped
  // from the bottom up to the current layer. The image is already cropped to the model, so the
  // top and bottom edges of the box are the top and bottom of the print.
  #renderCoverFill(coverSrc: string, fraction: number, id: string, onError: () => void, onLoad: () => void) {
    const remaining = ((1 - fraction) * 100).toFixed(2);
    return html`
      <div class="cover-fill">
        <div
          class="cover-fill-box"
          style="--cover-fill-aspect: ${this.coverAspectRatio}; --cover-fill-remaining: ${remaining}%; --ha-bambulab-progress-color: ${this.#getProgressBarColor()}"
        >
          <img class="cover-fill-pending" src="${coverSrc}" @load="${this._handleCoverFillLoad}" alt="" />
          <img
            id="${id}"
            class="cover-fill-done"
            src="${coverSrc}"
            @error="${onError}"
            @load="${onLoad}"
            alt="Cover Image"
          />
          <div class="cover-fill-level"></div>
        </div>
      </div>
    `;
  }

  #renderMinimalCoverTile() {
    if (!this.showCover) return nothing;

    const coverSrc = this.processedImage || "";
    const showCoverImage = !!coverSrc && !this.minimalCoverImageFailed;
    const fillFraction = this.#coverFillFraction();
    return html`
      <div class="ha-bambulab-ssc-minimal-cover">
        ${showCoverImage && fillFraction !== null
          ? this.#renderCoverFill(
              coverSrc,
              fillFraction,
              "minimal-cover-image",
              this._handleMinimalCoverImageError,
              this._handleMinimalCoverImageLoad
            )
          : showCoverImage
          ? html`
              <img
                class="ha-bambulab-ssc-minimal-cover-image"
                src="${coverSrc}"
                @error="${this._handleMinimalCoverImageError}"
                @load="${this._handleMinimalCoverImageLoad}"
                alt="Cover Image"
              />
            `
          : html`
              <div class="ha-bambulab-ssc-minimal-cover-fallback" aria-label="No cover image">
                <ha-icon icon="mdi:image-outline"></ha-icon>
              </div>
            `}
      </div>
    `;
  }

  observeCardHeight() {
    const card = this.shadowRoot!.querySelector("ha-card")!;
  }

  #clickEntity(key: string, force: boolean = false, fallbackKey?: string) {
    // Not every printer has the control, e.g. a P1S can't set a chamber temperature.
    const missing = !this._deviceEntities[key];
    if (missing || (!force && (this.hideControls || this.#isMqttEncryptionEnabled()))) {
      if (fallbackKey && this._deviceEntities[fallbackKey]) {
        // The fallback is a read-only sensor, so always allow it.
        this.#clickEntity(fallbackKey, true);
      }
      return;
    }
    helpers.showEntityMoreInfo(this, this._deviceEntities[key]);
  }

  #clickButton(key: string) {
    helpers.clickButton(this._hass, this._deviceEntities[key]);
  }

  #state(key: string) {
    return helpers.getEntityState(this._hass, this._deviceEntities[key]);
  }

  #formattedState(key: string) {
    const entityId = this._deviceEntities[key]?.entity_id;
    return this._hass.states[entityId] ? helpers.getFormattedEntityState(this._hass, entityId) : '--';
  }

  #formattedTemperatureState(key: string) {
    // Disabled entities are not in hass.entities. Show '--' rather than a made-up 0.
    const stateObj = this._hass.states[this._deviceEntities[key]?.entity_id];
    if (!stateObj) {
      return '--';
    }
    const unit = stateObj.attributes.unit_of_measurement;
    return html`${Math.floor(this.#state(key))}${unit}`;
  }

  #attribute(key: string, attribute: string) {
    return helpers.getEntityAttribute(this._hass, this._deviceEntities[key]?.entity_id, attribute);
  }

  #calculateProgress() {
    if (this._hass.states[this._deviceEntities["stage"]?.entity_id]?.state != "printing" &&
        this._hass.states[this._deviceEntities["stage"]?.entity_id]?.state != "changing_filament") {
      return "0%";
    }
    const percentage = helpers.getEntityState(this._hass, this._deviceEntities["print_progress"]);
    return `${percentage}%`;
  }

  #getProgressBarColor(): string {
    const printStatusRef = this._deviceEntities?.["print_status"];
    const stageRef = this._deviceEntities?.["stage"];

    const printStatusState = printStatusRef ? this._hass.states[printStatusRef.entity_id]?.state : undefined;
    const stageState = stageRef ? this._hass.states[stageRef.entity_id]?.state : undefined;

    const errorStates = new Set(["error", "failed", "failure"]);
    const pausedStates = new Set(["pause", "paused", "pausing"]);

    if ((printStatusState && errorStates.has(printStatusState)) || (stageState && errorStates.has(stageState))) {
      return "var(--error-color)";
    }

    if ((printStatusState && pausedStates.has(printStatusState)) || (stageState && pausedStates.has(stageState))) {
      return "var(--warning-color)";
    }

    return "var(--accent-color)";
  }

  // Print progress for the status text, or "" when nothing is printing.
  #getPercentageText(): string {
    const stateOf = (key: string) => this._hass.states[this._deviceEntities?.[key]?.entity_id]?.state;
    const progress = parseFloat(stateOf("print_progress"));
    if (
      isNaN(progress) ||
      !["running", "pause", "paused", "pausing"].includes(stateOf("print_status"))
    ) {
      return "";
    }
    return `${progress}%`;
  }

  #getStatusText(): string {
    return [this.#getPercentageText(), this.#getPrintStatusText()].filter(Boolean).join(" · ");
  }

  #getPrintStatusText() {
    const printStatusRef = this._deviceEntities?.["print_status"];
    const stageRef = this._deviceEntities?.["stage"];

    if (!printStatusRef || helpers.isEntityUnavailable(this._hass, printStatusRef)) {
      return stageRef ? helpers.getLocalizedEntityState(this._hass, stageRef) : "";
    }

    const printStatusState = this._hass.states[printStatusRef.entity_id]?.state;

    if (printStatusState === "running") {
      const stage = stageRef ? this._hass.states[stageRef.entity_id]?.state : "printing";
      const currentLayerRef = this._deviceEntities?.["current_layer"];
      const totalLayersRef = this._deviceEntities?.["total_layers"];

      const currentLayer = currentLayerRef ? this._hass.states[currentLayerRef.entity_id]?.state : "";
      const totalLayers = totalLayersRef ? this._hass.states[totalLayersRef.entity_id]?.state : "";

      if (currentLayer !== "" && totalLayers !== "" && (stage === "printing" || (currentLayer > 0 && currentLayer < totalLayers))) {
        return `${currentLayer}/${totalLayers}`;
      }
    }

    if (printStatusState === "pause" || printStatusState === "paused" || printStatusState === "pausing") {
      return helpers.getLocalizedEntityState(this._hass, printStatusRef);
    }

    return stageRef ? helpers.getLocalizedEntityState(this._hass, stageRef) : "";
  }

  #getRemainingTime() {
    if (this._hass.states[this._deviceEntities["stage"]?.entity_id]?.state != "printing" &&
        this._hass.states[this._deviceEntities["stage"]?.entity_id]?.state != "changing_filament") {
      return nothing;
    } else if (helpers.isEntityUnavailable(this._hass, this._deviceEntities['remaining_time'])) {
      return nothing;
    } else {
      const remaining = `-${helpers.getFormattedTime(this._hass, this._deviceEntities['remaining_time'].entity_id)}`;
      const endTime = helpers.getFormattedEndTime(this._hass, this._deviceEntities);
      return endTime ? `${remaining} (${endTime})` : remaining;
    }
  }

  #isPauseResumeDisabled(): boolean {
    const pauseDisabled = helpers.isEntityUnavailable(this._hass, this._deviceEntities["pause"]);
    const resumeDisabled = helpers.isEntityUnavailable(this._hass, this._deviceEntities["resume"]);
    return (pauseDisabled && resumeDisabled);
  }

  #getPauseResumeIcon(): string {
    const pauseDisabled = helpers.isEntityUnavailable(this._hass, this._deviceEntities["pause"]);
    if (pauseDisabled) {
      return "mdi:play";
    } else {
      return "mdi:pause";
    }
  }

  #isStopButtonDisabled() {
    return helpers.isEntityUnavailable(this._hass, this._deviceEntities["stop"]);
  }

  #isSkipObjectsButtonDisabled() {
    if (this.#isMqttEncryptionEnabled()) {
      return true;
    }
    return helpers.isEntityUnavailable(this._hass, this._deviceEntities["printable_objects"]) ||
           this._hass.states[this._deviceEntities.printable_objects.entity_id].state <= 1;
  }

  #isControlsPageDisabled() {
    return this.#isMqttEncryptionEnabled();
  }

  #isMqttEncryptionEnabled() {
    return helpers.isMqttEncryptionEnabled(this._hass, this._deviceEntities)
  }

  #isHybridMqttConnection() {
    return helpers.isHybridMqttConnection(this._hass, this._deviceEntities)
  }

  #showConfirmation(action: Exclude<ConfirmationState["action"], null>) {
    const confirmationConfig = {
      stop: {
        title: "Stop Print",
        body: "Are you sure you want to stop the current print?",
      },
      pause: {
        title: "Pause Print",
        body: "Are you sure you want to pause the current print?",
      },
      resume: {
        title: "Resume Print",
        body: "Are you sure you want to resume printing?",
      },
      home: {
        title: "Home Printer",
        body: "This will bring the heat bed to the nozzle. If there is a model on the heat bed it will collide possibly resulting in damage to the model or the printer.",
      },
      move: {
        title: "Move Printer Axes",
        body: "Moving an axis does not home the printer first. If it has not been homed since it was turned on, it doesn't know where its axes are and the heat bed or toolhead can collide with something, possibly resulting in damage. Move the axes at your own risk. Once confirmed, this warning will not be shown again in this browser.",
      },
    };

    this.confirmation = {
      show: true,
      action,
      ...confirmationConfig[action],
    };
  }

  #handleConfirm() {
    switch (this.confirmation.action) {
      case "stop":
        this.#clickButton("stop");
        break;
      case "pause":
        this.#clickButton("pause");
        break;
      case "resume":
        this.#clickButton("resume");
        break;
      case "home":
        this.#moveAxis(MoveAxis.HOME, 0);
        break;
      case "move":
        setMoveAxisWarningConfirmed();
        if (this.#pendingMove) {
          this.#moveAxis(this.#pendingMove.axis, this.#pendingMove.distance);
        }
        break;
    }
    this.#handleDismiss();
  }

  #handleDismiss() {
    this.#pendingMove = null;
    this.confirmation = { ...this.confirmation, show: false, action: null, title: "", body: "" };
  }

  #showSkipObjects() {
    this.showSkipObjects = true;
  }

  #handleSkipObjectsDismiss() {
    this.showSkipObjects = false;
  }

  #toggleExtraControls() {
    this.showExtraControls = !this.showExtraControls;
  }

  #toggleVideoFeed() {
    this.showVideoFeed = !this.showVideoFeed;
    this.dispatchEvent(new CustomEvent("video-toggled", {
      detail: { value: this.showVideoFeed },
      bubbles: true,
      composed: true
    }));
  }

  #maximizeVideo() {
    this.videoMaximized = true;
    this.videoFullyMaximized = false;
  }

  #toggleMaximizeVideoFully() {
    this.videoMaximized = true;
    this.videoFullyMaximized = !this.videoFullyMaximized;
  }

  #minimizeVideo() {
    this.videoMaximized = false;
    this.videoFullyMaximized = false;
  }

  #openDevicePage() {
    if (!this._device_id) return;
    const url = `/config/devices/device/${this._device_id}`;
    history.pushState(null, "", url);
    window.dispatchEvent(
      new CustomEvent("location-changed", {
        detail: { replace: false },
      })
    );
  }

  #showFileCache() {
    if (this.fileCachePopup) {
      (this.fileCachePopup as any).show();
    }
  }

  #getDeviceSerial() {
    return this._hass.devices[this._device_id].identifiers[0][1];
  }

  #getDeviceName(): string {
    const device = this._hass?.devices?.[this._device_id];
    return device?.name_by_user || device?.name || "";
  }

  #getPrinterStatus(): string {
    const entityRef = this._deviceEntities?.["stage"];
    if (!entityRef || helpers.isEntityUnavailable(this._hass, entityRef)) return "";
    return helpers.getLocalizedEntityState(this._hass, entityRef);
  }

  render() {
    return html`
      ${this.confirmation.show
        ? html`
            <confirmation-prompt
              .title=${this.confirmation.title}
              .body=${this.confirmation.body}
              .primaryActionText="Confirm"
              .secondaryActionText="Cancel"
              .dangerous=${this.confirmation.action === "stop"}
              .primaryAction=${this.#handleConfirm.bind(this)}
              .secondaryAction=${this.#handleDismiss.bind(this)}
              .onClose=${this.#handleDismiss.bind(this)}
            ></confirmation-prompt>
          `
        : nothing}
      ${this.showSkipObjects
        ? html`<skip-objects
            secondaryAction=${this.#handleSkipObjectsDismiss.bind(this)}
            onClose=${this.#handleSkipObjectsDismiss.bind(this)}
            _device_id=${this._device_id}
          ></skip-objects>`
        : nothing}
      ${this.minimal
        ? this.#renderMinimal()
        : html`
            <ha-card class="ha-bambulab-ssc">
              <div class="ha-bambulab-ssc-screen-container">
                ${this.page === Page.Controls && !this.hideControls ? this.#renderControlsPage() :
                  this.page === Page.Ams ? this.#renderAmsPage() : this.#renderFrontPage()}
              </div>
              <panda-accessories .printerDeviceId=${this._device_id}></panda-accessories>
            </ha-card>
            <print-history-popup
              .device_id=${this._device_id}
              .device_serial=${this.#getDeviceSerial()}
              .file_type=${"3mf"}
              .controlBlocked=${this.#isMqttEncryptionEnabled() || this.#isHybridMqttConnection()}
            ></print-history-popup>
          `}
    `;
  }

  #renderMinimal() {
    const name = this.showPrinterName ? this.#getDeviceName() : "";
    const status = this.#getPrinterStatus();
    const coverSide = this.showCoverPosition === "right" ? "right" : "left";
    const cameraSide = this.showCameraPosition === "right" ? "right" : "left";

    const showAnyMedia = this.showCover || this.showCameraFeed;
    const hasLeftMedia =
      (this.showCover && coverSide === "left") || (this.showCameraFeed && cameraSide === "left");
    const hasRightMedia =
      (this.showCover && coverSide === "right") || (this.showCameraFeed && cameraSide === "right");

    const leftMedia = html`
      <div class="ha-bambulab-ssc-minimal-media">
        ${this.showCover && coverSide === "left" ? this.#renderMinimalCoverTile() : nothing}
        ${this.showCameraFeed && cameraSide === "left" ? this.#renderMinimalCameraTile() : nothing}
      </div>
    `;

    const rightMedia = html`
      <div class="ha-bambulab-ssc-minimal-media">
        ${this.showCover && coverSide === "right" ? this.#renderMinimalCoverTile() : nothing}
        ${this.showCameraFeed && cameraSide === "right" ? this.#renderMinimalCameraTile() : nothing}
      </div>
    `;
    return html`
      <ha-card class="ha-bambulab-ssc minimal">
        <div class="ha-bambulab-ssc-minimal-container">
          ${showAnyMedia && hasLeftMedia ? leftMedia : nothing}

          <div class="ha-bambulab-ssc-minimal-status">
            <div class="ha-bambulab-ssc-status">
              <div class="ha-bambulab-ssc-progress-container">
                ${name || status
                  ? html`
                      <div class="ha-bambulab-ssc-minimal-header">
                        <div class="ha-bambulab-ssc-minimal-name">${name}</div>
                        <div class="ha-bambulab-ssc-minimal-printer-status">${status}</div>
                      </div>
                    `
                  : nothing}
                <div class="ha-bambulab-ssc-progress-bar">
                  <div
                    class="ha-bambulab-ssc-progress"
                    style="width: ${this.#calculateProgress()}; --ha-bambulab-progress-color: ${this.#getProgressBarColor()}"
                  ></div>
                </div>
                <div class="ha-bambulab-ssc-status-bar minimal">
                  <div class="ha-bambulab-ssc-status-text">${this.#getStatusText()}</div>
                  <div class="ha-bambulab-ssc-status-time">${this.#getRemainingTime()}</div>
                </div>
              </div>
            </div>
          </div>

          ${showAnyMedia && hasRightMedia ? rightMedia : nothing}
        </div>
        <panda-accessories .printerDeviceId=${this._device_id}></panda-accessories>
      </ha-card>
    `;
  }

  #showMainPage() {
    this.page = Page.Main;

    // Reset selected AMS to the active one, or default to first if none are active
    const activeIndex = this._amsList.findIndex(ams => ams.active);
    this._selectedAmsIndex = activeIndex >= 0 ? activeIndex : 0;
  }

  #showControlsPage() {
    this.page = Page.Controls
  }

  #showAmsPage() {
    this.page = Page.Ams
  }

  private _handleImageCameraLoad(event: Event) {
    const img = event.currentTarget as HTMLImageElement;
    this.videoAspectRatio = img.naturalWidth / img.naturalHeight;
  }

  #updateVideoAspectRatio() {
    if (!this.showVideoFeed) return;

    const stream = this.shadowRoot?.querySelector("ha-camera-stream") as HTMLElement | null;
    if (!stream) return;

    const img = stream.shadowRoot?.querySelector("img");
    if (img instanceof HTMLImageElement) {
      if (img.complete && img.naturalHeight > 0) {
        this.videoAspectRatio = img.naturalWidth / img.naturalHeight;
      } else {
        img.addEventListener("load", () => {
          this.videoAspectRatio = img.naturalWidth / img.naturalHeight;
        }, { once: true });
      }
    }

    const webRtcPlayer = stream.shadowRoot?.querySelector("ha-web-rtc-player");
    var video = webRtcPlayer?.shadowRoot?.querySelector("video");
    if (!video) {
      const hlsPlayer = stream.shadowRoot?.querySelector("ha-hls-player");
      video = hlsPlayer?.shadowRoot?.querySelector("video");
    }

    if (video) {
      if  (video.videoWidth > 0 && video.videoHeight > 0) {
        this.videoAspectRatio = video.videoWidth / video.videoHeight;
      } else {
        video.addEventListener("resize", () => {
          if (video) {
            this.videoAspectRatio = video.videoWidth / video.videoHeight;
          }
        }, { once: true });
      }
    }
  }

  #renderFrontPage() {

    const coverSrc = this.processedImage || "";
    const showCoverImage = !!coverSrc && !this.simpleCoverImageFailed;
    const fillFraction = this.#coverFillFraction();

    let videoHtml: any = nothing
    if (this._deviceEntities['camera'] && !helpers.isEntityUnavailable(this._hass, this._deviceEntities['camera'])) {
      videoHtml = html`
        <ha-camera-stream
          muted
          .hass=${this._hass}
          .stateObj=${this._hass.states[this._deviceEntities['camera'].entity_id]}>
        </ha-camera-stream>
      `
    } else if (this._deviceEntities['p1p_camera'] && !helpers.isEntityUnavailable(this._hass, this._deviceEntities['p1p_camera'])) {
      videoHtml = html`
        <img
          class="image_camera"
          src="${helpers.getImageUrl(this._hass, this._deviceEntities['p1p_camera'])}"
          @load="${this._handleImageCameraLoad}"/>
      `
    }

    // Check if the video aspect ratio has changed in order to react and re-render.
    this.#updateVideoAspectRatio();

    return html`
      <div class="ha-bambulab-ssc-left-column${this.videoMaximized ? ' video-maximized' : ''}${this.videoFullyMaximized ? ' fullscreen' : ''}">
        <div class="ha-bambulab-ssc-preview-and-status">
          <div class="ha-bambulab-ssc-preview${this.showVideoFeed ? ' video-feed' : ''}">
            ${this.videoMaximized ? nothing : html`
            <button class="video-toggle-button" @click="${this.#toggleVideoFeed}" title="${this.showVideoFeed ? 'Return to cover image' : 'Show video feed'}">
              <ha-icon icon="${this.showVideoFeed ? 'mdi:camera' : 'mdi:video'}"></ha-icon>
            </button>
            ${this.hideControls ? html`
            <button class="sensor-toggle-button" @click="${this.#toggleExtraControls}" title="Show other sensors">
              <ha-icon icon="mdi:swap-horizontal"></ha-icon>
            </button>
            ` : nothing}
            `}
            ${this.showVideoFeed
              ? html `
                <div class="video-wrapper" style="--video-aspect: ${this.videoAspectRatio || DEFAULT_VIDEO_ASPECT_RATIO}">
                  ${videoHtml}
                  ${this.videoMaximized ?
                  html`
                    <button class="video-minimize-btn" @click="${this.#minimizeVideo}" title="Restore video">
                      <ha-icon icon="mdi:arrow-collapse" class="mirrored"></ha-icon>
                    </button>
                    <button class="video-maximizefull-btn" @click="${this.#toggleMaximizeVideoFully}" title="Maximize video">
                      <ha-icon icon="${this.videoFullyMaximized ? 'mdi:arrow-collapse-all' : 'mdi:arrow-expand-all'}"></ha-icon>
                    </button>`
                  : html`
                    <button class="video-maximize-btn" @click="${this.#maximizeVideo}" title="Maximize video">
                      <ha-icon icon="mdi:arrow-expand" class="mirrored"></ha-icon>
                    </button>`
                  }
                  </div>
                `
              : html`
                  <div class="cover-image-wrapper">
                    ${showCoverImage && fillFraction !== null
                      ? this.#renderCoverFill(
                          coverSrc,
                          fillFraction,
                          "cover-image",
                          this._handleCoverImageError,
                          this._handleCoverImageLoad
                        )
                      : showCoverImage
                      ? html`
                          <img
                            id="cover-image"
                            src="${coverSrc}"
                            @error="${this._handleCoverImageError}"
                            @load="${this._handleCoverImageLoad}"
                            alt="Cover Image" />
                        `
                      : html`
                          <div class="cover-image-fallback" aria-label="No cover image">
                            <ha-icon icon="mdi:image-outline"></ha-icon>
                          </div>
                        `}
                    ${this.#renderModelDownloadOverlay()}
                  </div>
                  `}
          </div>
          ${this.videoMaximized ? nothing : html`
          <div class="ha-bambulab-ssc-status">
            <div class="ha-bambulab-ssc-progress-container">
              <div class="ha-bambulab-ssc-progress-bar">
                <div
                  class="ha-bambulab-ssc-progress"
                  style="width: ${this.#calculateProgress()}; --ha-bambulab-progress-color: ${this.#getProgressBarColor()}"
                ></div>
              </div>
              <div class="ha-bambulab-ssc-status-bar">
                <div class="ha-bambulab-ssc-status-text">${this.#getStatusText()}</div>
                <div class="ha-bambulab-ssc-status-time">${this.#getRemainingTime()}</div>
              </div>
            </div>
          </div>
          `}
        </div>
        ${this.videoMaximized || this.hideControls ? nothing : this.showExtraControls ? this.#renderExtraControlsColumn() : this.#renderMainControlsColumn()}
      </div>
      ${this.videoMaximized ? nothing : this.showExtraControls ? this.#renderExtraSensorColumn() : this.#renderMainSensorColumn()}
    `;
  }

  #renderMainControlsColumn() {
    const hasLight = !!this._deviceEntities["chamber_light"]?.entity_id;
    const secondLight = this._deviceEntities["second_light"];
    return html`
      <div class="ha-bambulab-ssc-control-buttons">
        ${hasLight ? html`
          <button class="ha-bambulab-ssc-control-button ${this.#state("chamber_light")}"
            @click="${() => helpers.toggleLight(this._hass, this._deviceEntities["chamber_light"])}">
            <ha-icon icon="mdi:lightbulb"></ha-icon>
          </button>
        ` : html`
          <button class="ha-bambulab-ssc-control-button invisible-placeholder" aria-hidden="true" tabindex="-1"></button>
        `}
        ${secondLight ? html`
          <button class="ha-bambulab-ssc-control-button ${this.#state("second_light")}"
            title="${this.#attribute("second_light", "friendly_name") ?? "Second light"}"
            ?disabled="${helpers.isEntityUnavailable(this._hass, secondLight)}"
            @click="${() => helpers.toggleLight(this._hass, secondLight)}">
            <ha-icon icon="mdi:lamp"></ha-icon>
          </button>
        ` : nothing}
        <button class="ha-bambulab-ssc-control-button" @click="${this.#showFileCache}" title="Show print history/timelapse">
          <ha-icon icon="mdi:list-box-outline"></ha-icon>
        </button>
        <button
          class="ha-bambulab-ssc-control-button"
          ?disabled="${this.#isPauseResumeDisabled()}"
          @click="${() =>
            this.#showConfirmation(
              helpers.isEntityUnavailable(this._hass, this._deviceEntities["pause"])
                ? "resume"
                : "pause"
            )}">
          <ha-icon icon="${this.#getPauseResumeIcon()}"></ha-icon>
        </button>
        <button
          class="ha-bambulab-ssc-control-button ${this.#isStopButtonDisabled()
            ? ""
            : "warning"}"
          ?disabled="${this.#isStopButtonDisabled()}"
          @click="${() => this.#showConfirmation("stop")}">
          <ha-icon icon="mdi:stop"></ha-icon>
        </button>
        <button class="ha-bambulab-ssc-control-button" @click="${this.#toggleExtraControls}">
          <ha-icon icon="mdi:swap-horizontal"></ha-icon>
        </button>
      </div>
    `
  }

  #renderExtraControlsColumn() {
    const hasPower = !!this._deviceEntities["power"]?.entity_id;
    return html`
      <div class="ha-bambulab-ssc-control-buttons">
        <button class="ha-bambulab-ssc-control-button" ?disabled="${this.#isControlsPageDisabled()}" @click="${this.#showControlsPage}" title="Show control page">
          <ha-icon icon="mdi:camera-control"></ha-icon>
        </button>
        <button
          class="ha-bambulab-ssc-control-button"
          ?disabled="${this.#isSkipObjectsButtonDisabled()}"
          @click="${() => this.#showSkipObjects()}">
          <ha-icon icon="mdi:debug-step-over"></ha-icon>
        </button>
        <button class="ha-bambulab-ssc-control-button" @click="${this.#openDevicePage}" title="Show Home Assistant device page">
          <ha-icon icon="mdi:dots-horizontal"></ha-icon>
        </button>
        ${hasPower ? html`
          <button class="ha-bambulab-ssc-control-button power-button ${this.#state('power') === 'on' ? 'on' : 'off'}" @click=${() => this.#clickEntity("power", true)}
            title="Power">
            <ha-icon icon="mdi:power" class="power-icon"></ha-icon>
          </button>
        ` : html`
          <button class="ha-bambulab-ssc-control-button invisible-placeholder" aria-hidden="true" tabindex="-1"></button>
        `}
        <button class="ha-bambulab-ssc-control-button" @click="${this.#toggleExtraControls}">
          <ha-icon icon="mdi:swap-horizontal"></ha-icon>
        </button>
      </div>
    `;
  }

  #renderMainSensorColumn() {
    // A1/A2 printers have no aux fan, so that slot shows the part cooling fan instead.
    const hasAuxFan = !!this._deviceEntities["left_aux_fan_speed"] ||
                      !!this._deviceEntities["right_aux_fan_speed"]
    return html`
      <div class="ha-bambulab-ssc-sensors">
        ${this.#renderNozzleTempSensor()}
        ${this.#renderBedTempSensor()}
        ${this.#renderSpeedSensor()}
        ${hasAuxFan ? this.#renderAuxFanSensor() : this.#renderCoolingFanSensor()}
        <div class="ams" @click="${this.#showAmsPage}">
          ${this.#renderAMSSvg(this._selectedAmsIndex, false)}
        </div>
      </div>
    `;
  }

  #renderNozzleTempSensor() {
    return html`
      <div class="sensor" @click="${() => this.#clickEntity("target_nozzle_temperature", false, "nozzle_temp")}">
        <span class="icon-and-target">
          <ha-icon icon="mdi:printer-3d-nozzle-heat-outline"></ha-icon>
          <span class="sensor-target-value">
            ${this.#formattedTemperatureState("target_nozzle_temp")}
          </span>
        </span>
        <span class="sensor-value">${this.#formattedTemperatureState("nozzle_temp")}</span>
      </div>
    `;
  }

  #renderBedTempSensor() {
    return html`
      <div class="sensor" @click="${() => this.#clickEntity("target_bed_temperature", false, "bed_temp")}">
        <span class="icon-and-target">
          <ha-icon icon="mdi:radiator"></ha-icon>
          <span class="sensor-target-value">${this.#formattedTemperatureState("target_bed_temp")}</span>
        </span>
        <span class="sensor-value">${this.#formattedTemperatureState("bed_temp")}</span>
      </div>
    `;
  }

  #renderSpeedSensor() {
    return html`
      <div class="sensor" @click="${() => this.#clickEntity("printing_speed", false, "speed_profile")}">
        <ha-icon icon="mdi:speedometer"></ha-icon>
        <span class="sensor-value">${this.#attribute("speed_profile", "modifier")}%</span>
      </div>
    `;
  }

  #isAvailable(state?: string | null): boolean {
    return state != null && state !== "" && state !== "unavailable" && state !== "unknown";
  }

  #renderAuxFanSensor() {
    let left = this.#state("left_aux_fan_speed");
    const right = this.#state("right_aux_fan_speed");

    const leftAvailable = this.#isAvailable(left);
    const rightAvailable = this.#isAvailable(right);
    const dual = leftAvailable && rightAvailable;
    const openFan = (side: "left" | "right") =>
      this.#clickEntity(`${side}_aux_fan`, false, `${side}_aux_fan_speed`);
    // With both fans shown, each chevron and each percentage opens its own fan. The icons can
    // wrap onto two lines in a narrow card, so this goes by element rather than by position.
    const sideTarget = (side: "left" | "right") => (ev: Event) => {
      ev.stopPropagation();
      openFan(side);
    };
    // Anywhere else on the tile opens the fan on that side of it.
    const onTileClick = (ev: MouseEvent) => {
      if (!dual) {
        openFan(rightAvailable ? "right" : "left");
        return;
      }
      const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
      openFan(ev.clientX < rect.left + rect.width / 2 ? "left" : "right");
    };

    let value;
    if (dual) {
      value = html`<span class="aux-fan-left" @click="${sideTarget("left")}">${left}%</span>/<span
        class="aux-fan-right" @click="${sideTarget("right")}">${right}%</span>`;
    } else if (leftAvailable) {
      value = `${left}%`;
    } else if (rightAvailable) {
      value = `${right}%`;
    } else {
      value = html`<ha-icon icon="mdi:alert-outline"></ha-icon>`;
    }

    return html`
      <div class="sensor" @click="${onTileClick}">
        <div class="twoicons ${dual ? "dual-icons" : ""}">
          ${leftAvailable ? html`<ha-icon icon="mdi:chevron-left" title="Left aux fan"
            @click="${dual ? sideTarget("left") : nothing}"></ha-icon>` : nothing}
          <ha-icon icon="mdi:fan"></ha-icon>
          ${rightAvailable ? html`<ha-icon icon="mdi:chevron-right" title="Right aux fan"
            @click="${dual ? sideTarget("right") : nothing}"></ha-icon>` : nothing}
        </div>
        <span class="sensor-value ${dual ? "dual-value" : ""}">${value}</span>
      </div>
    `;
  }

  #renderCoolingFanSensor() {
    return html`
      <div class="sensor" @click="${() => this.#clickEntity("part_fan", false, "part_fan_speed")}">
        <div class="twoicons">
          <ha-icon icon="mdi:printer-3d"></ha-icon>
          <ha-icon icon="mdi:fan"></ha-icon>
        </div>
        <span class="sensor-value">${this.#state("part_fan_speed") ?? '--'}%</span>
      </div>
    `;
  }

  #renderExtraSensorColumn() {
    // Count visible sensors (excluding AMS)
    let count = 0;
    if (this._deviceEntities["chamber_temp"]) count++;
    if (this._deviceEntities["humidity"]) count++;
    if (this._deviceEntities["chamber_fan"] || this._deviceEntities["chamber_fan_speed"]) count++;
    count++; // cooling fan always present
    if (this._deviceEntities["power_usage"]) count++;
    const placeholders = Array.from({ length: Math.max(0, 4 - count) });
    return html`
      <div class="ha-bambulab-ssc-sensors ${count > 4 ? "compact" : ""}">
        ${this._deviceEntities["chamber_temp"] ? html`
          <div class="sensor" @click="${() => this.#clickEntity("target_chamber_temperature", false, "chamber_temp")}">
            ${this._deviceEntities["target_chamber_temp"] ? html`
              <span class="icon-and-target">
                <ha-icon icon="mdi:mirror-rectangle"></ha-icon>
                <span class="sensor-target-value">
                  ${this.#formattedTemperatureState("target_chamber_temp")}
                </span>
              </span>
            ` : html`
              <div class="twoicons">
                <ha-icon icon="mdi:mirror-rectangle"></ha-icon>
                <ha-icon icon="mdi:thermometer"></ha-icon>
              </div>
            `}
            <span class="sensor-value">
              ${this.#state("chamber_temp") === 'unavailable'
                ? html`<ha-icon icon="mdi:alert-outline"></ha-icon>`
                : this.#formattedTemperatureState("chamber_temp")}
            </span>
          </div>
        ` : nothing}
        ${this._deviceEntities["humidity"] ? html`
          <div class="sensor" @click="${() => this.#clickEntity("humidity", true)}">
            <div class="twoicons">
              <ha-icon icon="mdi:mirror-rectangle"></ha-icon>
              <ha-icon icon="mdi:water-percent"></ha-icon>
            </div>
            <span class="sensor-value">
              ${this.#state("humidity") === 'unavailable'
                ? html`<ha-icon icon="mdi:alert-outline"></ha-icon>`
                : this.#formattedState("humidity")}
            </span>
          </div>
        ` : nothing}
        ${(this._deviceEntities["chamber_fan"] || this._deviceEntities["chamber_fan_speed"]) ? html`
          <div class="sensor" @click="${() => this.#clickEntity("chamber_fan", false, "chamber_fan_speed")}">
            <div class="twoicons">
              <ha-icon icon="mdi:mirror-rectangle"></ha-icon>
              <ha-icon icon="mdi:fan"></ha-icon>
            </div>
            <span class="sensor-value">${this.#state("chamber_fan_speed") ?? '--'}%</span>
          </div>
        ` : nothing}
        ${this.#renderCoolingFanSensor()}
        ${this._deviceEntities["power_usage"] ? html`
          <div class="sensor power-usage" @click="${() => this.#clickEntity("power_usage", true)}">
            <ha-icon icon="mdi:flash"></ha-icon>
            <span class="sensor-value">${helpers.getFormattedPower(this._hass, this._deviceEntities["power_usage"])}</span>
          </div>
        ` : nothing}
        ${placeholders.map(() => html`
          <div class="sensor invisible-placeholder" aria-hidden="true">
            <div class="twoicons">
              <ha-icon icon="mdi:printer-3d"></ha-icon>
              <ha-icon icon="mdi:fan"></ha-icon>
            </div>
            <span class="sensor-value">&nbsp</span>
          </div>
        `)}
        <div class="ams" @click="${this.#showAmsPage}">
          ${this.#renderAMSSvg(this._selectedAmsIndex, false)}
        </div>
      </div>
    `;
  }

  #renderControlsPage() {
    return html`
      <button class="close-button" @click=${this.#showMainPage}>
        <ha-icon icon="mdi:close"></ha-icon>
      </button>
      <div class="controls-page-container">
        <div class="ha-bambulab-ssc-controls-page">
          ${this.#renderMoveAxis()}
          ${this.#renderBedMoveControls()}
          ${this.#renderExtruderControls()}
        </div>
      </div>
    `
  }

  #renderAmsPage() {
    return html`
    <div class="ams-page-container">
      <button class="close-button" @click=${this.#showMainPage}>
        <ha-icon icon="mdi:close"></ha-icon>
      </button>

      <div class="ams-selector-wrapper">
        <div class="ams-selector">
          ${this._amsList.map((_, index) => html`
            <div class="ams-selector-item ${index === this._selectedAmsIndex ? 'selected' : ''}"
                 @click=${() => this._selectedAmsIndex = index}>
              ${this.#renderAMSSvg(index)}
            </div>
          `)}
        </div>
      </div>

      ${this._amsList[this._selectedAmsIndex]?.ams3h3pLayout ? html`
        <div class="ams3h3p-container ${this.amsStyle === "gauge" ? "gauge" : ""}">
          ${this.amsStyle === "gauge" ? html`
            <bambu-lab-ams3h-graphic
              ._hass=${this._hass}
              ._config=${{ ams: this._amsList[this._selectedAmsIndex].device_id, show_title: false, show_nozzle: false }}
              .slotCount=${AMS_3H_3P_TRAYS[this._hass.devices[this._amsList[this._selectedAmsIndex].device_id]?.model]}
              .gauge=${true}
              .hideControls=${this.hideControls}
            ></bambu-lab-ams3h-graphic>
          ` : html`<ha-bambulab-vector-ams
            .layout=${this._amsList[this._selectedAmsIndex].ams3h3pLayout}
            .zones=${this._amsList[this._selectedAmsIndex].zones}
            .showType=${false}
            .spoolAnimReflection=${false}
            .spoolAnimWiggle=${false}
            .hideControls=${this.hideControls}
          ></ha-bambulab-vector-ams>`}
        </div>
      ` : this.#renderAmsSpools()}
    </div>
    `
  }

  #renderAmsSpools() {
    const ams = this._amsList[this._selectedAmsIndex];
    if (!ams) return nothing;

    if (this.amsStyle === "gauge") {
      return html`
        <div class="gauge-container">
          <ha-bambulab-ams-gauges
            .hass=${this._hass}
            .trays=${ams.spools}
            .showEmptyLabel=${true}
            .fit=${true}
            .hideControls=${this.hideControls}
          ></ha-bambulab-ams-gauges>
        </div>
      `;
    }

    return html`
      <div class="spool-container">
        <ha-bambulab-ams-spools
          .spools=${ams.spools}
          .showType=${true}
          .fullWidthSingle=${false}
          .spoolAnimReflection=${false}
          .spoolAnimWiggle=${false}
          .hideControls=${this.hideControls}
        ></ha-bambulab-ams-spools>
      </div>
    `;
  }

  #renderAMSSvg(amsIndex: number, show_active: boolean = true) {
    const ams = this._amsList[amsIndex];
    if (!ams || !ams.spools) {
      console.log('No AMS or spools provided');
      return html``;
    }

    const active = show_active && ams.active;
    // AMS 3H/3P units are condensed into back and front rows, as laid out on the unit
    const ams3h3p = ams.ams3h3pLayout;
    const rows: string[][] = ams3h3p
      ? [
          [...ams3h3p.back, ...(ams3h3p.dryBox?.spools ?? [])].map(s => s.entity_id),
          ams3h3p.front.map(s => s.entity_id),
        ]
      : [ams.spools];
    const spoolWidth = ams3h3p ? 8 : 10;
    const spoolHeight = ams3h3p ? 7 : 16;
    const rowStep = ams3h3p ? 9 : 0;
    const gap = ams3h3p ? 2 : 4;
    const columns = Math.max(...rows.map(r => r.length));
    const totalWidth = (spoolWidth * columns) + (gap * (columns - 1)) + 4;

    const svgString = `
      <svg viewBox="0 0 ${totalWidth} 20" width="${totalWidth}" height="20">
        ${active ? `
          <rect
            x="0" y="0"
            width="${totalWidth}" height="20"
            fill="none"
            stroke="green"
            stroke-width="2"
            rx="1" ry="1"/>
        ` : ''}
        ${rows.map((spools, row) => spools.map((spool, i) => {
          const color = this._hass.states[spool].attributes.color;
          const isEmpty = this._hass.states[spool].attributes.empty;
          const x = 2 + (i * (spoolWidth + gap)) + ((columns - spools.length) * (spoolWidth + gap)) / 2;
          const y = 2 + (row * rowStep);
          return `
            <rect
              x="${x}" y="${y}"
              width="${spoolWidth}" height="${spoolHeight}"
              fill="${color}"
              stroke="#808080"
              stroke-width="1"/>
            ${isEmpty ? `
              <line
                x1="${x + 1}" y1="${y + 1}"
                x2="${x + spoolWidth - 1}" y2="${y + spoolHeight - 1}"
                stroke="#808080"
                stroke-width="1"/>
              <line
                x1="${x + 1}" y1="${y + spoolHeight - 1}"
                x2="${x + spoolWidth - 1}" y2="${y + 1}"
                stroke="#808080"
                stroke-width="1"/>
            ` : ''}`;
        }).join('')).join('')}
      </svg>
    `;

    return html`${unsafeHTML(svgString)}`;
  }

  #getAMSList() {
    const ENTITYLIST: string[] = [
      "active_ams",
      "ams_temp",
      "custom_humidity",
      "humidity_index",
      "tray_1",
      "tray_2",
      "tray_3",
      "tray_4",
      "tray_5",           // AMS 3H and AMS 3P only, as are trays 6-9
      "tray_6",
      "tray_7",
      "tray_8",
      "tray_9",
      "external_spool",
    ];

    const amsList: string[] = helpers.getAttachedDeviceIds(this._hass, this._device_id);
    const externalSpools: AMS[] = [];
    const builtList: AMS[] = [];
    this.#amsIncomplete = false;

    amsList.forEach(ams_device_id => {
      var device = this._hass.devices[ams_device_id];
      var entities = helpers.getBambuDeviceEntities(this._hass, ams_device_id, ENTITYLIST);
      var spools: string[] = [];

      // Not every attached device is an AMS or external spool (e.g. the H2C's multi-tool unit),
      // so skip anything without an active_ams entity instead of throwing.
      if (!entities["active_ams"]?.entity_id) {
        return;
      }

      const active = this._hass.states[entities["active_ams"].entity_id]?.state == "on";

      if (device.model === "External Spool") {
        if (entities["external_spool"]?.entity_id) {
          spools.push(entities["external_spool"].entity_id);
          externalSpools.push({
            device_id: ams_device_id,
            active: active,
            spools: spools,
            zones: [],
          });
        }
      } else {
        const isAms3h3p = device.model in AMS_3H_3P_TRAYS;
        const trayCount = isAms3h3p ? AMS_3H_3P_TRAYS[device.model] : 4;
        const trays: { tray: number; spool: { entity_id: string } }[] = [];
        for (let n = 1; n <= trayCount; n++) {
          const entity_id = entities[`tray_${n}`]?.entity_id;
          if (entity_id) {
            spools.push(entity_id);
            trays.push({ tray: n, spool: { entity_id } });
          }
        }

        const zones = isAms3h3p ? findAmsZones(this._hass, ams_device_id) : [];
        const ams3h3pLayout = isAms3h3p
          ? layoutAms3h3p(device.model, trays, zones)
          : undefined;
        // Tray attributes and zones are missing while the printer is unavailable
        if (spools.length === 0 || (isAms3h3p && !ams3h3pLayout)) this.#amsIncomplete = true;

        builtList.push({
          device_id: ams_device_id,
          active: active,
          spools: spools,
          ams3h3pLayout,
          zones,
        });
      }
    });

    // Add external spools at the end
    externalSpools.sort((a, b) =>
      a.spools[0].localeCompare(b.spools[0])
    );
    this._amsList = [...builtList, ...externalSpools];

    // Set selected AMS to the active one, or default to first if none are active
    const activeIndex = this._amsList.findIndex(ams => ams.active);
    this._selectedAmsIndex = activeIndex >= 0 ? activeIndex : 0;

    return amsList;
  }

  #requestMoveAxis(axis: MoveAxis, distance: number) {
    if (isMoveAxisWarningConfirmed()) {
      this.#moveAxis(axis, distance);
      return;
    }
    this.#pendingMove = { axis, distance };
    this.#showConfirmation("move");
  }

  #moveAxis(axis: MoveAxis, distance: Number) {
    const data = { device_id: this._device_id, axis: '', distance: distance }
    if (axis == MoveAxis.X) {
      data.axis = 'X'
    } else if (axis == MoveAxis.Y) {
      data.axis = 'Y'
    } else if (axis == MoveAxis.Z) {
      data.axis = 'Z'
    } else if (axis == MoveAxis.HOME) {
      data.axis = 'HOME'
    }
    this._hass
    .callService("bambu_lab", "move_axis", data)
    .then(() => {
      console.log(`Service called successfully`);
    })
    .catch((error) => {
      console.error(`Error calling service:`, error);
    });
  }

  #renderMoveAxis() {
    return html`
<div class="circle-container">
  <div class="move-axis-container">
    <svg viewBox="0 0 200 200" width="200" height="200">
      <g fill="none" stroke="black" stroke-width="1">

        <!-- Inner Slice Left -->
        <path class="inner-slice" d="
          M 100 125
          L 100 160
          A60 60 0 0 1 40 100
          L 75 100
          A25 25 0 0 0 100 125
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.X, -1)} />

        <!-- Outer Slice Left -->
        <path class="outer-slice" d="
          M 100 160
          L 100 190
          A90 90 0 0 1 10 100
          L 40 100
          A60 60 0 0 0 100 160
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.X, -10)} />

        <!-- Inner Slice Right -->
        <path class="inner-slice" d="
          M 100 75
          L 100 40
          A60 60 0 0 1 160 100
          L 125 100
          A25 25 0 0 0 100 75
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.X, 1)} />

        <!-- Outer Slice Right -->
        <path class="outer-slice" d="
          M 100 40
          L 100 10
          A90 90 0 0 1 190 100
          L 160 100
          A60 60 0 0 0 100 40
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.X, 10)} />

        <!-- Inner Slice Top -->
        <path class="inner-slice" d="
          M 75 100
          L 40 100
          A60 60 0 0 1 100 40
          L 100 75
          A25 25 0 0 0 75 100
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.Y, 1)} />

        <!-- Outer Slice Top -->
        <path class="outer-slice" d="
          M 40 100
          L 10 100
          A90 90 0 0 1 100 10
          L 100 40
          A60 60 0 0 0 40 100
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.Y, 10)} />

        <!-- Inner Slice Bottom -->
        <path class="inner-slice" d="
          M 125 100
          L 160 100
          A60 60 0 0 1 100 160
          L 100 125
          A25 25 0 0 0 125 100
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.Y, -1)} />

        <!-- Outer Slice Bottom -->
        <path class="outer-slice" d="
          M 160 100
          L 190 100
          A90 90 0 0 1 100 190
          L 100 160
          A60 60 0 0 0 160 100
          Z"
          transform="rotate(45, 100, 100)"
          @click=${() => this.#requestMoveAxis(MoveAxis.Y, -10)} />
      </g>

      <!-- Middle circle -->
      <circle class="middle"
        cx="100" cy="100" r="25"
        stroke="black"
        stroke-width="1"
        fill="none"
        @click=${() => this.#showConfirmation("home")}
      />
    </svg>

    <div class="label" style="left: 60px; top: 100px;">
      <ha-icon icon="mdi:chevron-left"></ha-icon>
    </div>

    <div class="label" style="left: 25px; top: 100px;">
      <ha-icon icon="mdi:chevron-double-left"></ha-icon>
    </div>

    <div class="label" style="left: 140px; top: 100px;">
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </div>

    <div class="label" style="left: 175px; top: 100px;">
      <ha-icon icon="mdi:chevron-double-right"></ha-icon>
    </div>

    <div class="label" style="left: 100px; top: 60px;">
      <ha-icon icon="mdi:chevron-up"></ha-icon>
    </div>

    <div class="label" style="left: 100px; top: 25px;">
      <ha-icon icon="mdi:chevron-double-up"></ha-icon>
    </div>

    <div class="label" style="left: 100px; top: 140px;">
      <ha-icon icon="mdi:chevron-down"></ha-icon>
    </div>

    <div class="label" style="left: 100px; top: 175px;">
      <ha-icon icon="mdi:chevron-double-down"></ha-icon>
    </div>

    <div class="label" style="left: 100px; top: 100px;">
      <ha-icon icon="mdi:home"></ha-icon>
    </div>

  </div>
</div>
`
  }

  #renderBedMoveControls() {
    return html`
      <div class="bed-move-controls-container">
        <button class="bed-move-control-button" @click=${() => this.#requestMoveAxis(MoveAxis.Z, -10)}>
          <ha-icon icon="mdi:chevron-double-up"></ha-icon>
        </button>
        <button class="bed-move-control-button" @click=${() => this.#requestMoveAxis(MoveAxis.Z, -1)}>
          <ha-icon icon="mdi:chevron-up"></ha-icon>
        </button>
        <ha-icon icon="mdi:train-car-flatbed"></ha-icon>
        <button class="bed-move-control-button" @click=${() => this.#requestMoveAxis(MoveAxis.Z, 1)}>
          <ha-icon icon="mdi:chevron-down"></ha-icon>
        </button>
        <button class="bed-move-control-button" @click=${() => this.#requestMoveAxis(MoveAxis.Z, 10)}>
          <ha-icon icon="mdi:chevron-double-down"></ha-icon>
        </button>
      </div>
    `
  }

  async #moveExtruder(direction: Extruder) {
    const action = direction == Extruder.Retract ? "retract" : "extrude";
    const callResult = await this._hass.callService(
      "bambu_lab",
      "extrude_retract",
      { device_id: this._device_id, type: action },
      undefined,
      true,
      true);

    console.log("CallResult:", callResult)

    if (callResult.response.Error) {
      this.confirmation = {
        show: true,
        action: null,
        title: "Error",
        body: callResult.response.Error
      };
    }
  }

  #renderExtruderControls() {
    return html`
      <div class="bed-move-controls-container">
        <button class="bed-move-control-button" @click=${() => this.#moveExtruder(Extruder.Retract)}>
          <ha-icon icon="mdi:chevron-up"></ha-icon>
        </button>
        <ha-icon icon="mdi:printer-3d-nozzle-outline"></ha-icon>
        <button class="bed-move-control-button" @click=${() => this.#moveExtruder(Extruder.Extrude)}>
          <ha-icon icon="mdi:chevron-down"></ha-icon>
        </button>
      </div>
    `
  }

  private _handleCoverImageError() {
    this.simpleCoverImageFailed = true;
    if (this.coverImageElement) {
      this.coverImageElement.style.display = "none";
    }
  }

  private _handleCoverImageLoad() {
    this.simpleCoverImageFailed = false;
    if (this.coverImageElement) {
      this.coverImageElement.style.display = "block";
    }
  }

  #renderModelDownloadOverlay() {
    const key = 'model_download_percentage';
    const entityRef = this._deviceEntities?.[key];
    if (!entityRef) return nothing;

    const stateObj = this._hass.states[entityRef.entity_id];
    if (!stateObj) return nothing;

    const value = Number(stateObj.state);
    if (Number.isNaN(value)) return nothing;

    if (value >= 100) return nothing;

    // Overlay styled to be centered and above the cover image
    return html`
      <div class="model-download-overlay">
        <div class="model-download-text">
          ${Math.round(value)}%
        </div>
      </div>
     `;
   }
}
