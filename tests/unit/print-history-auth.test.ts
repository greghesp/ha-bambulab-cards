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
    path_exists: true,
    remote_path: "/prints/model.gcode.3mf",
    printer_model: "X1C",
    printer_device_id: "source-device",
    slice_info_path_exists: true,
  };

  it("uses the recorded path for a reprint on the source printer", () => {
    expect(PrintHistoryPopup.getFileLocation(file, "SOURCE")).toMatchObject({
      path: "SOURCE/prints/model.gcode.3mf",
      size: 1234,
    });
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
    path_exists: true,
    remote_path: "/prints/model.gcode.3mf",
    printer_model: "X1C",
    printer_device_id: "source-device",
    slice_info_path_exists: true,
  } satisfies FileCacheFile;

  it.each([
    ["print", "bambu_lab/download_model_to_cache"],
    ["timelapse", "bambu_lab/download_timelapse_to_cache"],
  ] as const)("subscribes to the %s cache command and waits for terminal events", async (type, command) => {
    const unsubscribe = vi.fn();
    const subscribeMessage = vi.fn(async () => unsubscribe);
    const popup = new PrintHistoryPopup() as any;
    popup._hass = { connection: { subscribeMessage } };

    await popup._requestFileDownload(file, type);

    expect(subscribeMessage).toHaveBeenCalledWith(
      expect.any(Function),
      {
        type: command,
        serial: "SOURCE",
        path: "/prints/model.gcode.3mf",
      }
    );
    expect(popup._pendingDownloads.has(`${type}:${file.path}`)).toBe(true);
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it.each([
    ["print", "files", "_refreshFiles"],
    ["timelapse", "videos", "_refreshTimelapseFiles"],
  ] as const)("refreshes %s history and uses path_exists after completion", async (type, collection, refreshMethod) => {
    let listener;
    const unsubscribe = vi.fn();
    const subscribeMessage = vi.fn(async (callback) => {
      listener = callback;
      return unsubscribe;
    });
    const refreshedFile = { ...file, path_exists: true };
    const fetchWithAuth = vi.fn(async () => new Response(JSON.stringify({
      [collection]: [refreshedFile],
      total_size_bytes: refreshedFile.size,
    })));
    const popup = new PrintHistoryPopup() as any;
    popup._selectedPrinter = "all";
    popup._hass = {
      connection: { subscribeMessage },
      fetchWithAuth,
      devices: {},
    };
    const refresh = vi.spyOn(popup, refreshMethod);
    const requestUpdate = vi.spyOn(popup, "requestUpdate");

    await popup._requestFileDownload({ ...file, path_exists: false }, type);
    listener({ status: "progress", progress: 42 });
    expect(popup._downloadProgress.get(`${type}:${file.path}`)).toBe(42);
    expect(requestUpdate).toHaveBeenCalled();
    listener({ status: "progress", progress: 75 });
    expect(popup._downloadProgress.get(`${type}:${file.path}`)).toBe(75);
    listener({ status: "complete" });

    await vi.waitFor(() => expect(refresh).toHaveBeenCalledWith(false));
    await vi.waitFor(() => expect(popup._pendingDownloads.size).toBe(0));
    const refreshedFiles = type === "print" ? popup._allFiles : popup._allTimelapseFiles;
    expect(refreshedFiles[0].path_exists).toBe(true);
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it.each(["print", "timelapse"] as const)("restores %s controls and reports errors", async (type) => {
    let listener;
    const unsubscribe = vi.fn();
    const popup = new PrintHistoryPopup() as any;
    popup._hass = {
      connection: {
        subscribeMessage: vi.fn(async (callback) => {
          listener = callback;
          return unsubscribe;
        }),
      },
    };

    await popup._requestFileDownload(file, type);
    listener({ status: "error", message: "download failed" });

    expect(popup._pendingDownloads.size).toBe(0);
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(type === "print" ? popup._error : popup._timelapseError).toBe("download failed");
  });

  it.each([
    ["_refreshFiles", "_loading", { files: [] }],
    ["_refreshTimelapseFiles", "_timelapseLoading", { videos: [] }],
  ] as const)(
    "keeps the popup expanded during a silent %s",
    async (refreshMethod, loadingProperty, body) => {
      let resolveFetch: (response: Response) => void;
      const response = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      const popup = new PrintHistoryPopup() as any;
      popup._hass = {
        devices: {},
        fetchWithAuth: vi.fn(() => response),
      };

      const refresh = popup[refreshMethod](false);

      expect(popup[loadingProperty]).toBe(false);
      resolveFetch!(new Response(JSON.stringify(body)));
      await refresh;
      expect(popup[loadingProperty]).toBe(false);
    }
  );

  it.each(["hide", "disconnectedCallback"] as const)(
    "unsubscribes and cancels local state on %s",
    async (lifecycleMethod) => {
      const unsubscribe = vi.fn();
      const popup = new PrintHistoryPopup() as any;
      popup._hass = {
        connection: {
          subscribeMessage: vi.fn(async () => unsubscribe),
        },
      };

      await popup._requestFileDownload(file, "print");
      popup[lifecycleMethod]();

      expect(unsubscribe).toHaveBeenCalledOnce();
      expect(popup._pendingDownloads.size).toBe(0);
      expect(popup._downloadOperations.size).toBe(0);
    }
  );

  it("renders an available timelapse thumbnail before the video is cached", async () => {
    const popup = new PrintHistoryPopup() as any;
    popup._hass = {
      devices: {},
      connection: {
        subscribeEvents: vi.fn(async () => vi.fn()),
      },
    };
    popup._show = true;
    popup._activeTab = 1;
    popup._timelapseFiles = [{
      ...file,
      filename: "timelapse.mp4",
      type: "timelapse",
      path_exists: false,
      thumbnail_path: "SOURCE/timelapse.jpg",
    }];
    popup._thumbnailUrls.set("SOURCE/timelapse.jpg", "blob:timelapse-thumbnail");
    document.body.appendChild(popup);

    await popup.updateComplete;

    const thumbnail = popup.renderRoot.querySelector(
      'img[alt="timelapse.mp4"]'
    );
    expect(thumbnail).not.toBeNull();
    expect(thumbnail?.getAttribute("src")).toBe("blob:timelapse-thumbnail");
    popup.remove();
  });

  it.each([
    ["print", 0, "_files", "Delete print"],
    ["timelapse", 1, "_timelapseFiles", "Delete timelapse"],
  ] as const)(
    "only renders a %s delete button for a cached file",
    async (_type, activeTab, collection, ariaLabel) => {
      const popup = new PrintHistoryPopup() as any;
      popup._hass = {
        devices: {},
        connection: {
          subscribeEvents: vi.fn(async () => vi.fn()),
        },
      };
      popup._show = true;
      popup._activeTab = activeTab;
      popup[collection] = [
        {
          ...file,
          path: `${file.path}.cached`,
          filename: "cached.gcode.3mf",
          path_exists: true,
        },
        {
          ...file,
          path: `${file.path}.remote`,
          filename: "remote.gcode.3mf",
          path_exists: false,
        },
      ];
      document.body.appendChild(popup);

      await popup.updateComplete;

      const deleteButtons = popup.renderRoot.querySelectorAll(
        `.print-history-delete-btn[aria-label="${ariaLabel}"]`
      );
      expect(deleteButtons).toHaveLength(1);
      expect(popup.renderRoot.querySelector(".print-history-clear-btn")).not.toBeNull();
      popup.remove();
    }
  );

  it.each([
    ["print", 0, "_files"],
    ["timelapse", 1, "_timelapseFiles"],
  ] as const)(
    "hides the %s clear cache button when no files are deletable",
    async (_type, activeTab, collection) => {
      const popup = new PrintHistoryPopup() as any;
      popup._hass = {
        devices: {},
        connection: {
          subscribeEvents: vi.fn(async () => vi.fn()),
        },
      };
      popup._show = true;
      popup._activeTab = activeTab;
      popup[collection] = [{ ...file, path_exists: false }];
      document.body.appendChild(popup);

      await popup.updateComplete;

      expect(popup.renderRoot.querySelector(".print-history-clear-btn")).toBeNull();
      popup.remove();
    }
  );

  it("uses reprint readiness separately from local cache state", () => {
    const popup = new PrintHistoryPopup() as any;
    popup.device_serial = "TARGET";

    expect(popup._isPrintFileReady({
      ...file,
      reprint_ready: true,
      slice_info_path: "SOURCE/prints/model.slice_info.config",
    })).toBe(true);
    expect(popup._isPrintFileReady({
      ...file,
      reprint_ready: false,
      slice_info_path: "SOURCE/prints/model.slice_info.config",
    })).toBe(false);
    expect(popup._isPrintFileReady({
      ...file,
      reprint_ready: true,
      slice_info_path: null,
    })).toBe(false);
    expect(popup._isPrintFileReady({
      ...file,
      path_exists: false,
      reprint_ready: true,
      slice_info_path: "SOURCE/prints/model.slice_info.config",
    })).toBe(false);
  });

  it("allows a printer to reprint its own model regardless of cache state", () => {
    const popup = new PrintHistoryPopup() as any;
    popup.device_serial = "SOURCE";

    expect(popup._isPrintFileReady({
      ...file,
      reprint_ready: true,
      slice_info_path: "SOURCE/prints/model.slice_info.config",
      path_exists: false,
    })).toBe(true);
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
    const closeListener = vi.fn();
    popup.addEventListener("close", closeListener);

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
    expect(popup.style.display).toBe("none");
    expect(closeListener).toHaveBeenCalledOnce();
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
