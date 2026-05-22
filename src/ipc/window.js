// Window control IPC handlers for the custom titlebar on Win/Linux.
const { ipcMain } = require("electron");

function register(getMainWindow) {
  ipcMain.handle("window-minimize", () => {
    const w = getMainWindow();
    if (w && !w.isDestroyed()) w.minimize();
  });

  ipcMain.handle("window-toggle-maximize", () => {
    const w = getMainWindow();
    if (!w || w.isDestroyed()) return;
    if (w.isMaximized()) w.unmaximize();
    else w.maximize();
  });

  ipcMain.handle("window-close", () => {
    const w = getMainWindow();
    if (w && !w.isDestroyed()) w.close();
  });

  ipcMain.handle("window-is-maximized", () => {
    const w = getMainWindow();
    return w && !w.isDestroyed() ? w.isMaximized() : false;
  });
}

module.exports = { register };
