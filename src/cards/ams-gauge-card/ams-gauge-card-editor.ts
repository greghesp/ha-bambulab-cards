import { customElement } from "../../utils/custom-element";
import { AmsGraphicCardEditor } from "../ams-graphic-card/ams-graphic-card-editor";
import { AMS_GAUGE_CARD_EDITOR_NAME } from "./const";

@customElement(AMS_GAUGE_CARD_EDITOR_NAME)
export class AmsGaugeCardEditor extends AmsGraphicCardEditor {
  protected _readingsOnArt = false;
  protected _supportsRemainingSensors = false;
}

declare global {
  interface HTMLElementTagNameMap {
    [AMS_GAUGE_CARD_EDITOR_NAME]: AmsGaugeCardEditor;
  }
}