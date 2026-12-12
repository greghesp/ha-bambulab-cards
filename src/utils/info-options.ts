export interface InfoOptions {
  title: boolean;
  nozzle: boolean;
  temperature: boolean;
  humidity: boolean;
  any: boolean;
}

/* Each reading follows its own setting, then the older show_info_bar if the config has one, then
   the default. The title shows whenever it has text. The AMS HT's nozzle is off unless asked for.
   readingsOnArt hides the readings for a card whose AMS HT picture already shows them. */
export function resolveInfoOptions(
  config: any,
  isHt: boolean,
  defaultShow = true,
  readingsOnArt = false
): InfoOptions {
  const legacy = config?.show_info_bar ?? defaultShow;
  const title = config?.show_title !== false && typeof config?.subtitle === "string" && !!config.subtitle.trim();
  const nozzle = config?.show_nozzle ?? (isHt ? false : legacy);
  const temperature = !(isHt && readingsOnArt) && (config?.show_temperature ?? legacy);
  const humidity = !(isHt && readingsOnArt) && (config?.show_humidity ?? legacy);
  return { title, nozzle, temperature, humidity, any: title || nozzle || temperature || humidity };
}
