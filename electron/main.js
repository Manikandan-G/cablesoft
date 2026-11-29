const { app, BrowserWindow, ipcMain, dialog, Menu, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");
const {
  registerDatabaseHandlers,
  closeDatabaseConnection,
} = require("./handlers/databaseHandlers");
const {
  registerUpdater,
  scheduleStartupUpdateCheck,
} = require("./updater");

const isDev = !app.isPackaged;

// Ensure Windows taskbar and notifications use CableSoft's custom icon & identity
if (process.platform === "win32") {
  app.setAppUserModelId("com.cablesoft.management");
}

function getAppIconPath() {
  const iconFile = process.platform === "win32" ? "icon.ico" : "icon.png";
  const candidate = path.join(__dirname, "../assets", iconFile);
  if (fs.existsSync(candidate)) return candidate;
  return path.join(__dirname, "../assets/icon.png");
}

// Prevent multiple instances from contending on the same SQLite database
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

let mainWindow = null;

// Cache Bamini font as base64 once so offline/hidden print windows always render Tamil glyphs
let cachedBaminiFontBase64 = null;
function getBaminiFontBase64() {
  if (cachedBaminiFontBase64 !== null) return cachedBaminiFontBase64;
  const candidates = [
    path.join(__dirname, "../build/fonts/BAPC.TTF"),
    path.join(__dirname, "../public/fonts/BAPC.TTF"),
    path.join(__dirname, "../src/assets/fonts/BAPC.TTF"),
  ];
  for (const fontPath of candidates) {
    if (fs.existsSync(fontPath)) {
      cachedBaminiFontBase64 = fs.readFileSync(fontPath).toString("base64");
      return cachedBaminiFontBase64;
    }
  }
  cachedBaminiFontBase64 = "";
  return "";
}

function createWindow() {
  Menu.setApplicationMenu(null);

  const appIcon = nativeImage.createFromPath(getAppIconPath());

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    icon: appIcon.isEmpty() ? getAppIconPath() : appIcon,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  if (!appIcon.isEmpty() && typeof mainWindow.setIcon === "function") {
    mainWindow.setIcon(appIcon);
  }

  mainWindow.setMenuBarVisibility(false);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:3000");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../build/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function registerHandlers() {
  ipcMain.handle("app-version", () => app.getVersion());
  ipcMain.handle("system-platform", () => process.platform);

  // List installed OS printers
  ipcMain.handle("app-get-printers", async (event) => {
    try {
      const printers = await event.sender.getPrintersAsync();
      return {
        success: true,
        data: printers.map((p) => ({
          name: p.name,
          displayName: p.displayName || p.name,
          isDefault: Boolean(p.isDefault),
          status: p.status,
        })),
      };
    } catch (error) {
      console.error("Failed to list printers:", error);
      return { success: false, data: [], error: error.message };
    }
  });

  // Print or Save-as-PDF from generated HTML in a clean hidden window
  ipcMain.handle("app-print-html", async (event, htmlContent, options = {}) => {
    let printWin = null;
    try {
      const {
        destination = "system",
        deviceName = "",
        silent = false,
        landscape = false,
        pageSize = "A4",
        copies = 1,
        color = true,
        printBackground = true,
        marginsType = "default", // default | none | minimum | custom
        margins = { top: 10, right: 10, bottom: 10, left: 10 }, // mm
        title = "CableSoft_Report",
      } = options;

      // Inject embedded base64 Bamini font if placeholder is present
      const fontBase64 = getBaminiFontBase64();
      const finalHtml = fontBase64
        ? htmlContent.replace(
            /url\(["']?\/fonts\/BAPC\.TTF["']?\)/g,
            `url("data:font/truetype;base64,${fontBase64}")`
          )
        : htmlContent;

      printWin = new BrowserWindow({
        show: false,
        width: 900,
        height: 1100,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      });

      await printWin.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(finalHtml)}`
      );

      // Ensure fonts & layout settle before printing
      await printWin.webContents.executeJavaScript(
        "document.fonts ? document.fonts.ready.then(() => true) : true"
      );

      // Convert mm margins to inches for Electron APIs
      const mmToInches = (mm) => Math.max(0, Number(mm || 0)) / 25.4;
      const resolvedMargins =
        marginsType === "none"
          ? { marginType: "none" }
          : marginsType === "minimum"
          ? { marginType: "printableArea" }
          : marginsType === "custom"
          ? {
              marginType: "custom",
              top: mmToInches(margins.top),
              bottom: mmToInches(margins.bottom),
              left: mmToInches(margins.left),
              right: mmToInches(margins.right),
            }
          : { marginType: "default" };

      if (destination === "save-as-pdf") {
        const pdfMargins =
          marginsType === "none"
            ? { top: 0, bottom: 0, left: 0, right: 0 }
            : marginsType === "minimum"
            ? { top: 0.2, bottom: 0.2, left: 0.2, right: 0.2 }
            : marginsType === "custom"
            ? {
                top: mmToInches(margins.top),
                bottom: mmToInches(margins.bottom),
                left: mmToInches(margins.left),
                right: mmToInches(margins.right),
              }
            : { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 };

        const pdfBuffer = await printWin.webContents.printToPDF({
          landscape,
          pageSize,
          printBackground,
          margins: pdfMargins,
        });

        const safeName = `${String(title).replace(/[^a-z0-9_-]+/gi, "_")}_${
          new Date().toISOString().split("T")[0]
        }.pdf`;

        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
          title: "Save Print Output as PDF",
          defaultPath: path.join(app.getPath("documents"), safeName),
          filters: [{ name: "PDF Document", extensions: ["pdf"] }],
        });

        if (canceled || !filePath) {
          return { success: false, canceled: true };
        }

        fs.writeFileSync(filePath, pdfBuffer);
        return { success: true, filePath };
      }

      // Physical / OS printer output
      const printOptions = {
        silent: Boolean(silent && deviceName),
        printBackground,
        color,
        copies: Math.max(1, Number(copies) || 1),
        landscape,
        pageSize,
        margins: resolvedMargins,
      };
      if (deviceName) {
        printOptions.deviceName = deviceName;
      }

      return await new Promise((resolve) => {
        printWin.webContents.print(printOptions, (success, failureReason) => {
          if (success) {
            resolve({ success: true });
          } else {
            resolve({
              success: false,
              canceled: failureReason === "cancelled",
              error: failureReason || "Print failed",
            });
          }
        });
      });
    } catch (error) {
      console.error("Print HTML failed:", error);
      return { success: false, error: error.message };
    } finally {
      if (printWin && !printWin.isDestroyed()) {
        printWin.close();
      }
    }
  });

  // Direct current-window print fallback
  ipcMain.handle("app-print", (event, options = {}) => {
    return new Promise((resolve) => {
      event.sender.print(
        {
          silent: false,
          printBackground: true,
          ...options,
        },
        (success, failureReason) => {
          if (success) {
            resolve({ success: true });
          } else {
            resolve({ success: false, error: failureReason || "Print failed" });
          }
        }
      );
    });
  });

  await registerDatabaseHandlers();
  registerUpdater(() => mainWindow);
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  await registerHandlers();
  createWindow();
  scheduleStartupUpdateCheck();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on("before-quit", () => {
  closeDatabaseConnection();
});
