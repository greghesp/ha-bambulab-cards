import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FileCacheFile,
  PrintHistoryPopup,
} from "../../src/cards/shared-components/print-history-popup/print-history-popup";
import { PrintSettingsPopup } from "../../src/cards/shared-components/print-history-popup/print-settings-popup";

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

describe("print history file availability", () => {
  const file: FileCacheFile = {
    filename: "model.gcode.3mf",
    type: "3mf",
    size: 1234,
    size_human: "1 KB",
    modified: "2026-12-01T10:00:00+00:00",
    printer_name: "source",
    printer_serial: "SOURCE",
    path: "SOURCE/prints/model.gcode.3mf",
    printer_model: "X1C",
    printer_device_id: "source-device",
  };

  it("uses the recorded path for a reprint on the source printer", () => {
    expect(PrintHistoryPopup.getFileLocation(file, "SOURCE")).toMatchObject({
      path: "SOURCE/prints/model.gcode.3mf",
      size: 1234,
    });
  });

  it("removes the listing serial prefix from service paths", () => {
    expect(PrintHistoryPopup.getPrinterPath(file)).toBe("/prints/model.gcode.3mf");
  });

  it("only accepts a compatible printer location with matching filename and size", () => {
    const withLocation = {
      ...file,
      available_on: [{
        printer_serial: "TARGET",
        path: "cache/target.3mf",
        filename: "model.gcode.3mf",
        size: 1234,
      }],
    };
    expect(PrintHistoryPopup.isFileOnPrinter(withLocation, "TARGET")).toBe(true);
    expect(PrintHistoryPopup.isFileOnPrinter({
      ...withLocation,
      available_on: [{ ...withLocation.available_on[0], size: 999 }],
    }, "TARGET")).toBe(false);
  });
});

describe("history cache downloads", () => {
  const file = {
    filename: "model.gcode.3mf",
    type: "3mf",
    size: 1234,
    size_human: "1 KB",
    modified: "2026-12-01T10:00:00+00:00",
    printer_name: "source",
    printer_serial: "SOURCE",
    path: "SOURCE/prints/model.gcode.3mf",
    printer_model: "X1C",
    printer_device_id: "source-device",
  } satisfies FileCacheFile;

  it.each([
    ["print", "download_model_to_cache"],
    ["timelapse", "download_timelapse_to_cache"],
  ] as const)("uses the dedicated %s cache service", async (type, service) => {
    const callService = vi.fn(async () => ({}));
    const popup = new PrintHistoryPopup() as any;
    popup._hass = { callService, entities: {}, states: {} };

    await popup._requestFileDownload(file, type);

    expect(callService).toHaveBeenCalledWith(
      "bambu_lab",
      service,
      {
        device_id: "source-device",
        path: "/prints/model.gcode.3mf",
      },
      undefined,
      true
    );
  });

  it("treats an existing cached model as ready for cross-printer reprint", () => {
    const popup = new PrintHistoryPopup() as any;
    popup.device_serial = "TARGET";

    expect(popup._isPrintFileReady({ ...file, cached: true })).toBe(true);
    expect(popup._isPrintFileReady({ ...file, cached: false })).toBe(false);
  });

  it.each([
    ["print", "download_model_to_cache", { metadata_only: true }],
    ["timelapse", "download_timelapse_to_cache", { thumbnail_only: true }],
  ] as const)("requests only missing %s metadata", async (type, service, flag) => {
    const callService = vi.fn(async () => ({}));
    const fetchWithAuth = vi.fn(async () =>
      new Response(JSON.stringify(type === "print" ? { files: [] } : { videos: [] }))
    );
    const popup = new PrintHistoryPopup() as any;
    popup._hass = { callService, fetchWithAuth, entities: {}, states: {}, devices: {} };

    await popup._requestMissingMetadata(file, type);

    expect(callService).toHaveBeenCalledWith(
      "bambu_lab",
      service,
      {
        device_id: "source-device",
        path: "/prints/model.gcode.3mf",
        ...flag,
      }
    );
  });
});

describe("reprint upload behavior", () => {
  const selectedFile = {
    filename: "model.gcode.3mf",
    type: "3mf",
    size: 1234,
    size_human: "1 KB",
    modified: "2026-12-01T10:00:00+00:00",
    printer_name: "source",
    printer_serial: "SOURCE",
    path: "SOURCE/prints/model.gcode.3mf",
    printer_model: "X1C",
  } as any;

  it("prints a file already on the target printer without uploading it", async () => {
    const callService = vi.fn(async () => ({}));
    const fetchWithAuth = vi.fn();
    const popup = new PrintSettingsPopup() as any;
    popup.hass = { fetchWithAuth, callService };
    popup.device_id = "target-device";
    popup.selected_file = selectedFile;
    popup.file_on_target = true;
    popup.target_filepath = "prints/existing/model.gcode.3mf";

    await popup._startPrint();

    expect(fetchWithAuth).not.toHaveBeenCalled();
    expect(callService).toHaveBeenCalledWith(
      "bambu_lab",
      "print_project_file",
      expect.objectContaining({
        device_id: "target-device",
        filepath: "existing/model.gcode.3mf",
      })
    );
  });

  it("ensures a downloaded source file is uploaded for a different printer", async () => {
    const callService = vi.fn(async () => ({}));
    const fetchWithAuth = vi.fn(async () => new Response(JSON.stringify({ status: "ok" })));
    const popup = new PrintSettingsPopup() as any;
    popup.hass = { fetchWithAuth, callService };
    popup.device_id = "target-device";
    popup.device_serial = "TARGET";
    popup.selected_file = selectedFile;
    popup.file_on_target = false;

    await popup._startPrint();

    expect(fetchWithAuth).toHaveBeenCalledWith(
      "/api/bambu_lab/ensure_cache_file",
      expect.objectContaining({ method: "POST" })
    );
  });
});
