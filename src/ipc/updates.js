// Auto-update download + install IPC.
// Adapted from bayflix.app/src/ipc/player.js (only the update-related handlers).

const { ipcMain, app, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const https = require("https");
const os = require("os");

let abortController = null;

function detectFormat() {
  if (process.platform === "win32") return "exe";
  if (process.platform === "darwin") return "dmg";
  // Linux — heuristic. We could check for /etc/debian_version etc., but the
  // AppImage path works on any distro so it's the safest default.
  return "appimage";
}

function downloadToFile(url, destPath, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    const request = (u, hops = 0) => {
      if (hops > 5) return reject(new Error("Too many redirects"));
      const req = https.get(u, { signal }, (res) => {
        if (
          (res.statusCode === 301 || res.statusCode === 302) &&
          res.headers.location
        ) {
          res.resume();
          return request(res.headers.location, hops + 1);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const total = parseInt(res.headers["content-length"] || "0", 10);
        let downloaded = 0;
        res.on("data", (chunk) => {
          downloaded += chunk.length;
          if (onProgress)
            onProgress({
              progress: downloaded,
              total,
              percent: total ? (downloaded / total) * 100 : 0,
              status: "downloading",
            });
        });
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
      });
      req.on("error", reject);
    };
    request(url);
  });
}

function installFile(filePath, format) {
  if (format === "exe") {
    // Run the NSIS installer silently. /D sets installation directory.
    spawn(filePath, ["/S"], { detached: true, stdio: "ignore" }).unref();
    setTimeout(() => app.quit(), 500);
  } else if (format === "dmg") {
    // Open the DMG — user drags app to Applications manually
    shell.openPath(filePath);
    setTimeout(() => app.quit(), 1000);
  } else if (format === "appimage") {
    // Make executable + open the file manager to its location.
    try {
      fs.chmodSync(filePath, 0o755);
    } catch {}
    shell.showItemInFolder(filePath);
    setTimeout(() => app.quit(), 1000);
  } else if (format === "deb") {
    shell.openPath(filePath);
    setTimeout(() => app.quit(), 1000);
  }
}

function register(getMainWindow) {
  ipcMain.handle("detect-update-format", () => detectFormat());

  ipcMain.handle(
    "download-and-install-update",
    async (_, { downloadUrl, format }) => {
      if (!downloadUrl) throw new Error("No download URL");
      abortController = new AbortController();

      const ext = (format || detectFormat()) === "exe" ? ".exe"
                : format === "dmg" ? ".dmg"
                : format === "deb" ? ".deb"
                : ".AppImage";

      const destPath = path.join(
        os.tmpdir(),
        `zamundarip-update-${Date.now()}${ext}`
      );

      const sendProgress = (data) => {
        const w = getMainWindow();
        if (w && !w.isDestroyed())
          w.webContents.send("update-progress", data);
      };

      try {
        await downloadToFile(
          downloadUrl,
          destPath,
          sendProgress,
          abortController.signal
        );
        sendProgress({ status: "installing", percent: 100 });
        installFile(destPath, format || detectFormat());
        return { ok: true };
      } catch (e) {
        sendProgress({ status: "error", message: e.message });
        return { ok: false, error: e.message };
      }
    }
  );

  ipcMain.handle("cancel-update", () => {
    try {
      abortController?.abort();
    } catch {}
  });
}

module.exports = { register };
