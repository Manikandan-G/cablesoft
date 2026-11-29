const { app, ipcMain } = require("electron");
const { autoUpdater } = require("electron-updater");

let updaterState = {
  status: "idle", // idle | checking | available | not-available | downloading | downloaded | error | dev-mode
  currentVersion: app.getVersion(),
  availableVersion: null,
  releaseNotes: null,
  percent: 0,
  bytesPerSecond: 0,
  transferred: 0,
  total: 0,
  error: null,
  manual: false,
};

let getWindowRef = () => null;
let initialized = false;

function broadcastStatus(patch) {
  updaterState = { ...updaterState, ...patch };
  const win = getWindowRef();
  if (win && !win.isDestroyed()) {
    win.webContents.send("updater-status", updaterState);
  }
}

function registerUpdater(getMainWindow) {
  if (initialized) return;
  initialized = true;
  getWindowRef = getMainWindow;

  // Let the user explicitly confirm downloading & installing updates
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on("checking-for-update", () => {
    broadcastStatus({
      status: "checking",
      error: null,
    });
  });

  autoUpdater.on("update-available", (info) => {
    broadcastStatus({
      status: "available",
      availableVersion: info?.version || null,
      releaseNotes:
        typeof info?.releaseNotes === "string" ? info.releaseNotes : null,
      percent: 0,
      error: null,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    broadcastStatus({
      status: "not-available",
      availableVersion: info?.version || app.getVersion(),
      error: null,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    broadcastStatus({
      status: "downloading",
      percent: Math.round(progress?.percent || 0),
      bytesPerSecond: progress?.bytesPerSecond || 0,
      transferred: progress?.transferred || 0,
      total: progress?.total || 0,
      error: null,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    broadcastStatus({
      status: "downloaded",
      availableVersion: info?.version || updaterState.availableVersion,
      percent: 100,
      error: null,
    });
  });

  autoUpdater.on("error", (err) => {
    console.error("AutoUpdater error:", err);
    broadcastStatus({
      status: "error",
      error: err?.message || "Update check failed",
    });
  });

  // IPC: Return current updater state
  ipcMain.handle("updater-get-status", () => ({
    success: true,
    data: updaterState,
  }));

  // IPC: Check for updates (manual or silent)
  ipcMain.handle("updater-check", async (_event, { manual = true } = {}) => {
    if (!app.isPackaged) {
      broadcastStatus({
        status: "dev-mode",
        manual,
        error: null,
      });
      return {
        success: true,
        data: updaterState,
      };
    }

    try {
      updaterState.manual = Boolean(manual);
      await autoUpdater.checkForUpdates();
      return { success: true, data: updaterState };
    } catch (err) {
      console.error("Manual update check failed:", err);
      broadcastStatus({
        status: "error",
        manual,
        error: err?.message || "Could not reach GitHub Releases",
      });
      return { success: false, error: err?.message || "Update check failed" };
    }
  });

  // IPC: Download the available update
  ipcMain.handle("updater-download", async () => {
    if (!app.isPackaged) {
      return { success: false, error: "Updates are only available in installed builds" };
    }
    try {
      broadcastStatus({ status: "downloading", percent: 0, error: null });
      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (err) {
      console.error("Update download failed:", err);
      broadcastStatus({
        status: "error",
        error: err?.message || "Failed to download update",
      });
      return { success: false, error: err?.message || "Download failed" };
    }
  });

  // IPC: Quit and install the downloaded update
  ipcMain.handle("updater-install", () => {
    if (!app.isPackaged) {
      return { success: false, error: "Updates are only available in installed builds" };
    }
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true);
    });
    return { success: true };
  });
}

function scheduleStartupUpdateCheck() {
  if (!app.isPackaged) return;
  // Delay slightly so startup UI & SQLite initialization finish first
  setTimeout(() => {
    updaterState.manual = false;
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn("Background update check skipped:", err?.message || err);
    });
  }, 5000);
}

module.exports = {
  registerUpdater,
  scheduleStartupUpdateCheck,
};
