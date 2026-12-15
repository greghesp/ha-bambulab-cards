export const PREFIX_NAME = "ha-bambulab";
export const INTEGRATION_DOMAIN = "bambu_lab";
export const MANUFACTURER = "Bambu Lab";
export const PRINTER_MODELS = [
    "A1",
    "A1 MINI", "A1 Mini", "A1MINI", "A1Mini", "A1mini",
    "A2L",
    "H2C",
    "H2D",
    "H2DPRO",
    "H2S",
    "H3C",
    "P1P",
    "P1S",
    "P2S",
    "P3C",
    "X1C",
    "X1E",
    "X2D"
];
export const AMS_3H_MODEL = "AMS 3H";
export const AMS_3P_MODEL = "AMS 3P";
// The AMS units built into the Swaptek printers, and how many trays they have
export const AMS_3H_3P_TRAYS: { [model: string]: number } = {
    [AMS_3H_MODEL]: 9,
    [AMS_3P_MODEL]: 7,
};
export const AMS_LITE_MODEL = "AMS Lite";
export const AMS_MODELS = [
    "AMS",
    AMS_LITE_MODEL,
    "AMS 2 Pro",
    AMS_3H_MODEL,
    AMS_3P_MODEL,
    "AMS HT"
];
export const AMS_MODELS_WITH_EXTERNAL_SPOOL = [
    ...AMS_MODELS,
    "External Spool"
];