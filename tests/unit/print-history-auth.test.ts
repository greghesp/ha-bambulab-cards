import { afterEach, describe, expect, it, vi } from "vitest";
import { PrintHistoryPopup } from "../../src/cards/shared-components/print-history-popup/print-history-popup";

// Home Assistant access tokens expire after 30 minutes. hass.fetchWithAuth renews an expired
// token first; a plain fetch with hass.auth.data.access_token gets a 401 on a page left open.
describe("print history requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["_refreshFiles", "/api/bambu_lab/print_history", { files: [] }],
    ["_refreshTimelapseFiles", "/api/bambu_lab/videos", { videos: [] }],
  ])("%s goes through hass.fetchWithAuth", async (method, url, body) => {
    const plainFetch = vi.fn(async () => new Response("", { status: 401 }));
    vi.stubGlobal("fetch", plainFetch);
    const fetchWithAuth = vi.fn(async () => new Response(JSON.stringify(body)));

    const popup = new PrintHistoryPopup() as any;
    popup._hass = { auth: { data: { access_token: "expired" } }, devices: {}, states: {}, entities: {}, fetchWithAuth };
    await popup[method]();

    expect(fetchWithAuth).toHaveBeenCalledWith(url, expect.anything());
    expect(plainFetch).not.toHaveBeenCalled();
    expect(popup._error ?? popup._timelapseError).toBeNull();
  });
});
