// Persistent settings stored in userData/settings.json.
// Used for the things that should survive app updates and clean reinstalls.
// (Renderer-side preferences like accent color and start page live in
// localStorage via src/utils/storage.js — this file is for main-process state.)

const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");

let settingsPath = null;
let cache = null;

function ensureLoaded() {
  if (cache !== null) return;
  settingsPath = path.join(app.getPath("userData"), "settings.json");
  try {
    if (fs.existsSync(settingsPath)) {
      cache = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
    } else {
      cache = {};
    }
  } catch {
    cache = {};
  }
}

function persist() {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(cache, null, 2));
  } catch {}
}

function get(key) {
  ensureLoaded();
  return cache[key];
}

function set(key, value) {
  ensureLoaded();
  cache[key] = value;
  persist();
}

function all() {
  ensureLoaded();
  return { ...cache };
}

function register() {
  ipcMain.handle("settings-get", (_, key) => get(key));
  ipcMain.handle("settings-set", (_, { key, value }) => {
    set(key, value);
    return true;
  });
  ipcMain.handle("settings-all", () => all());
}

module.exports = { register, get, set, all };
