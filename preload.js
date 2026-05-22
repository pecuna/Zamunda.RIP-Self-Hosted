const { contextBridge, ipcRenderer, webFrame } = require("electron");

contextBridge.exposeInMainWorld("electron", {
  // -- App / platform -----------------------------------------------------
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  quitApp: () => ipcRenderer.invoke("quit-app"),

  // -- External links / notifications ------------------------------------
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
  showNotification: ({ title, body, silent }) =>
    ipcRenderer.invoke("show-notification", { title, body, silent }),

  // -- Window controls (custom titlebar on Win/Linux) --------------------
  windowMinimize: () => ipcRenderer.invoke("window-minimize"),
  windowToggleMaximize: () => ipcRenderer.invoke("window-toggle-maximize"),
  windowClose: () => ipcRenderer.invoke("window-close"),
  windowIsMaximized: () => ipcRenderer.invoke("window-is-maximized"),
  onWindowMaximize: (cb) => {
    const h = (_, v) => cb(v);
    ipcRenderer.on("window-maximized", h);
    return h;
  },
  offWindowMaximize: (h) => ipcRenderer.removeListener("window-maximized", h),

  // -- DB / search (all SQLite queries go through main process) ----------
  dbReady: () => ipcRenderer.invoke("db-ready"),
  dbSearch: (args) => ipcRenderer.invoke("db-search", args),
  dbStats: () => ipcRenderer.invoke("db-stats"),
  dbRandomGhost: () => ipcRenderer.invoke("db-random-ghost"),
  dbSyncNow: () => ipcRenderer.invoke("db-sync-now"),
  dbLastSync: () => ipcRenderer.invoke("db-last-sync"),
  onSyncProgress: (cb) => {
    const h = (_, data) => cb(data);
    ipcRenderer.on("sync-progress", h);
    return h;
  },
  offSyncProgress: (h) => ipcRenderer.removeListener("sync-progress", h),

  // -- Settings (persistent prefs in userData) ---------------------------
  settingsGet: (key) => ipcRenderer.invoke("settings-get", key),
  settingsSet: (key, value) =>
    ipcRenderer.invoke("settings-set", { key, value }),
  settingsAll: () => ipcRenderer.invoke("settings-all"),

  // -- Auto-updater ------------------------------------------------------
  detectUpdateFormat: () => ipcRenderer.invoke("detect-update-format"),
  downloadAndInstallUpdate: (args) =>
    ipcRenderer.invoke("download-and-install-update", args),
  cancelUpdate: () => ipcRenderer.invoke("cancel-update"),
  onUpdateProgress: (cb) => {
    const h = (_, data) => cb(data);
    ipcRenderer.on("update-progress", h);
    return h;
  },
  offUpdateProgress: (h) => ipcRenderer.removeListener("update-progress", h),

  // -- Zoom (font size accessibility) ------------------------------------
  setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
});
