// -- ZamundaRIP main process entry point --------------------------------------
// Responsible for: window creation, IPC registration, single-instance lock.
// All heavy IPC logic lives in src/ipc/.

const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  Notification,
} = require("electron");
const path = require("path");

// -- RAM / performance flags --------------------------------------------------
app.commandLine.appendSwitch("js-flags", "--max-old-space-size=256 --expose-gc");
app.commandLine.appendSwitch("disk-cache-size", String(40 * 1024 * 1024));

// -- Startup benchmark --------------------------------------------------------
const _t0 = Date.now();
const _bench = (label) =>
  console.log(`[boot] ${label}: +${Date.now() - _t0}ms`);

// -- Sub-modules --------------------------------------------------------------
const dbIpc = require("./src/ipc/db");
const settingsIpc = require("./src/ipc/settings");
const windowIpc = require("./src/ipc/window");
const updatesIpc = require("./src/ipc/updates");

// -- Module-level state -------------------------------------------------------
let mainWindow = null;
const getMainWindow = () => mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#0a0a0a",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
    frame: process.platform !== "win32",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
      spellcheck: false,
      additionalArguments: ["--js-flags=--max-old-space-size=256 --expose-gc"],
    },
  });

  mainWindow.loadFile(path.join(__dirname, "dist/index.html"));

  mainWindow.webContents.once("did-finish-load", () => {
    _bench("renderer loaded");
  });

  // Push maximize state into the renderer so the titlebar icon updates.
  mainWindow.on("maximize", () => {
    if (!mainWindow.isDestroyed())
      mainWindow.webContents.send("window-maximized", true);
  });
  mainWindow.on("unmaximize", () => {
    if (!mainWindow.isDestroyed())
      mainWindow.webContents.send("window-maximized", false);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
    app.quit();
  });
}

// -- Register IPC modules -----------------------------------------------------
// Settings first so dbIpc can read settings.get() during its initialization.
settingsIpc.register();
dbIpc.register(getMainWindow);
windowIpc.register(getMainWindow);
updatesIpc.register(getMainWindow);

// -- Open external links in the system browser, never inside the app ----------
// Returns { ok, error } so the renderer can fall back to clipboard copy if
// Windows has no default handler (typical case: magnet link with no torrent
// client registered, or web-based torrent clients).
ipcMain.handle("open-external", async (_, url) => {
  if (typeof url !== "string") return { ok: false, error: "invalid-url" };
  if (!/^(https?|magnet):/i.test(url)) return { ok: false, error: "scheme-blocked" };
  try {
    await shell.openExternal(url);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
});

// -- App version --------------------------------------------------------------
ipcMain.handle("get-app-version", () => app.getVersion());
ipcMain.handle("get-platform", () => process.platform);

// -- Desktop notifications ----------------------------------------------------
ipcMain.handle(
  "show-notification",
  (_event, { title, body, silent = false }) => {
    try {
      if (!Notification.isSupported()) return;
      new Notification({
        title: String(title),
        body: String(body),
        silent,
      }).show();
    } catch {}
  }
);

ipcMain.handle("quit-app", () => app.quit());

// -- Single-instance lock -----------------------------------------------------
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    _bench("app ready");
    createWindow();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("activate", () => {
    if (mainWindow === null) createWindow();
  });
}
