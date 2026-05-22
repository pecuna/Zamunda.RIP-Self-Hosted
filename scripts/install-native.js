#!/usr/bin/env node
// Postinstall hook: after `npm install`, npm runs better-sqlite3's own install
// script which fetches a prebuild for the host Node.js ABI. That binary won't
// load inside Electron because Electron uses a different Node ABI.
//
// This script downloads the *Electron* prebuild from better-sqlite3's GitHub
// releases and overwrites the wrong .node file. Runs on the current platform
// and arch — works on Linux/macOS CI as well as developer machines.
//
// Uses the system `tar` binary (built into Windows 10+, macOS, and Linux) so
// it has no npm dependencies beyond what's already in node_modules.

const fs = require("fs");
const path = require("path");
const https = require("https");
const os = require("os");
const { spawn } = require("child_process");

const pkg = require(path.join(__dirname, "..", "package.json"));
const bs3Pkg = require(path.join(
  __dirname, "..", "node_modules", "better-sqlite3", "package.json"
));

const electronVersion = (pkg.devDependencies?.electron || "").replace(/^[\^~]/, "");
const bs3Version = bs3Pkg.version;

// Electron major → Node ABI (NODE_MODULE_VERSION).
const ELECTRON_ABI = {
  30: 123, 31: 125, 32: 128, 33: 130, 34: 132,
  35: 133, 36: 135, 37: 136, 38: 137, 39: 138,
  40: 143,
};

const electronMajor = parseInt(electronVersion.split(".")[0], 10);
const abi = ELECTRON_ABI[electronMajor];
if (!abi) {
  console.error(`[install-native] No ABI mapping for Electron ${electronMajor}.`);
  process.exit(1);
}

const plat = { win32: "win32", darwin: "darwin", linux: "linux" }[process.platform];
const arch = { x64: "x64", arm64: "arm64", ia32: "ia32" }[process.arch];
if (!plat || !arch) {
  console.error(`[install-native] Unsupported platform/arch: ${process.platform}/${process.arch}`);
  process.exit(1);
}

const tarball = `better-sqlite3-v${bs3Version}-electron-v${abi}-${plat}-${arch}.tar.gz`;
const url = `https://github.com/WiseLibs/better-sqlite3/releases/download/v${bs3Version}/${tarball}`;
const targetDir = path.join(__dirname, "..", "node_modules", "better-sqlite3", "build", "Release");
// Drop the tarball INTO the target dir so we can pass tar a basename (no
// Windows drive-letter colon → no GNU-tar "Cannot connect to host" misparse).
const tmpName = `bs3-prebuild-${Date.now()}.tar.gz`;
const tmpPath = path.join(targetDir, tmpName);

console.log(`[install-native] Fetching ${tarball}`);
console.log(`[install-native]   from ${url}`);

fs.mkdirSync(targetDir, { recursive: true });
try { fs.unlinkSync(path.join(targetDir, "better_sqlite3.node")); } catch {}

function download(u, dest, hops = 0) {
  if (hops > 5) return Promise.reject(new Error("Too many redirects"));
  return new Promise((resolve, reject) => {
    const req = https.get(
      u,
      {
        headers: {
          "User-Agent": "zamundarip-install-native",
          Accept: "application/octet-stream",
        },
      },
      (res) => {
        if (
          (res.statusCode === 301 || res.statusCode === 302 ||
           res.statusCode === 307 || res.statusCode === 308) &&
          res.headers.location
        ) {
          res.resume();
          download(res.headers.location, dest, hops + 1).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${u}`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
        file.on("error", reject);
      }
    );
    req.setTimeout(45000, () => req.destroy(new Error("download timeout")));
    req.on("error", reject);
  });
}

function extract(tarBasename, outDir) {
  return new Promise((resolve, reject) => {
    // cwd into outDir + pass tarball as a relative basename. Avoids GNU tar's
    // "C:" host-name misparse on Windows.
    const proc = spawn("tar", ["-xzf", tarBasename, "--strip-components=2"], {
      cwd: outDir,
      stdio: ["ignore", "inherit", "inherit"],
    });
    proc.on("error", reject);
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`tar exit ${code}`))));
  });
}

(async () => {
  try {
    await download(url, tmpPath);
    const tmpSize = fs.statSync(tmpPath).size;
    console.log(`[install-native] Downloaded ${(tmpSize / 1024).toFixed(0)} KB`);
    await extract(tmpName, targetDir);
    try { fs.unlinkSync(tmpPath); } catch {}
    const out = path.join(targetDir, "better_sqlite3.node");
    if (!fs.existsSync(out)) {
      throw new Error(`No .node file present after extraction at ${out}`);
    }
    const sz = (fs.statSync(out).size / 1024).toFixed(0);
    console.log(`[install-native] ✓ Installed ${out} (${sz} KB)`);
  } catch (e) {
    console.error(`[install-native] FAILED: ${e.message}`);
    console.error(`[install-native] URL was: ${url}`);
    process.exit(1);
  }
})();
