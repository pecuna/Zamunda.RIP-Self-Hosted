// SQLite-backed offline archive + incremental sync against zamunda.rip.
//
// On first launch, copies the bundled DB (shipped via electron-builder's
// extraResources) to userData/archive.db so we can write to it.
// All search/stats queries port the semantics of the FastAPI handlers from
// /home/banan/zamunda/portal/main.py — same FTS5 syntax, same filter logic.

const { ipcMain, app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const https = require("https");
const Database = require("better-sqlite3");
const settings = require("./settings");

const SYNC_ENDPOINT = "https://zamunda.rip/api/sync/changes";

// Mirror the live API: ghost & revived counts only consider these categories.
// Anything outside this list (software, games, etc.) isn't counted as a
// "ghost in need of saving" because auto_reviver doesn't target it.
const ALLOWED_GHOST_CATS = [
  "Филми/HD", "Видео/HD", "Филми/SD", "Филми/DVD-R", "Филми/БГ",
  "Анимации/Аниме", "Филми/Русия", "Филми/Документални", "Клипове",
  "Blu-ray", "Филми/3D", "Сериали", "Сериали/HD", "Сериали/Русия",
  "Музика", "Музика/DVD-R", "Музика/DTS", "Музика/Lossless", "Музика/Hi-Res/Vinyl",
  "Спорт/TV", "Спорт/HD", "Книги/Комикси",
];
const SOURCE_TRACKERS_URL =
  "https://raw.githubusercontent.com/ngosang/trackerslist/master/trackers_best.txt";
const FALLBACK_TRACKERS = [
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://tracker.openbittorrent.com:6969/announce",
];

let db = null;
let dbPath = null;
let cachedTrackers = null;

// ── Resolve the bundled DB path ─────────────────────────────────────────────
// In packaged builds:
//   process.resourcesPath = .../Resources/  (Mac/Linux) or  .../resources/  (Win)
//   electron-builder put extraResources files directly under that path.
// In dev:
//   project_root/resources/zamunda_archive.db (populated by `npm run fetch-db`)
function getBundledDbPath() {
  const candidates = [
    path.join(process.resourcesPath || "", "zamunda_archive.db"),
    path.join(__dirname, "..", "..", "resources", "zamunda_archive.db"),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function ensureSchema() {
  // Safety net: if no bundled DB existed (dev with empty resources/),
  // create the minimum schema so the UI doesn't crash on queries.
  db.exec(`
    CREATE TABLE IF NOT EXISTS magnets (
      external_id INTEGER PRIMARY KEY,
      title TEXT,
      link TEXT,
      source TEXT,
      description TEXT,
      category TEXT,
      is_bgaudio INTEGER DEFAULT 0,
      is_bgsubs INTEGER DEFAULT 0,
      size TEXT,
      is_ghost INTEGER DEFAULT 0,
      last_updated TEXT DEFAULT '2026-05-22 00:00:00'
    );
    CREATE INDEX IF NOT EXISTS idx_magnets_last_updated ON magnets(last_updated);
    CREATE INDEX IF NOT EXISTS idx_magnets_source ON magnets(source);
    CREATE INDEX IF NOT EXISTS idx_magnets_category ON magnets(category);
  `);
  // FTS5 virtual table is created only if missing. If it's already in the
  // bundled DB (server snapshot), this is a no-op.
  try {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS magnets_search USING fts5(
        title, description, content='magnets', content_rowid='external_id'
      );
    `);
  } catch (e) {
    // Some snapshots use a different FTS configuration — that's fine.
  }
}

function initializeDb() {
  dbPath = path.join(app.getPath("userData"), "archive.db");
  if (!fs.existsSync(dbPath)) {
    const src = getBundledDbPath();
    if (src) {
      console.log(`First launch: copying bundled DB ${src} → ${dbPath}`);
      fs.copyFileSync(src, dbPath);
    } else {
      console.warn("No bundled DB found — creating empty schema.");
    }
  }
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("cache_size = -8000");
  ensureSchema();
  console.log(`DB open: ${dbPath}`);
}

// ── Trackers (fetched once per session, fall back to bundled list) ──────────

function loadTrackers() {
  return new Promise((resolve) => {
    https
      .get(SOURCE_TRACKERS_URL, { timeout: 5000 }, (res) => {
        if (res.statusCode !== 200) {
          cachedTrackers = FALLBACK_TRACKERS;
          resolve();
          return;
        }
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => {
          const list = body
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
          cachedTrackers = list.length ? list.slice(0, 10) : FALLBACK_TRACKERS;
          resolve();
        });
      })
      .on("error", () => {
        cachedTrackers = FALLBACK_TRACKERS;
        resolve();
      });
  });
}

function getTrackers() {
  return cachedTrackers || FALLBACK_TRACKERS;
}

function buildMagnet(linkOrHash, title) {
  // The `link` field in the DB is the raw magnet (or sometimes just a hash).
  // Re-extract the hash and rebuild with fresh trackers — same logic as
  // clean_and_build_magnet() in main.py.
  if (!linkOrHash) return "";
  let hash = null;
  if (linkOrHash.length === 40 && /^[A-Za-z0-9]+$/.test(linkOrHash)) {
    hash = linkOrHash;
  } else {
    const m = linkOrHash.match(/\b([A-Fa-f0-9]{40}|[A-Za-z2-7]{32})\b/);
    if (m) hash = m[1];
    else if (linkOrHash.startsWith("magnet:?xt=urn:btih:")) {
      hash = linkOrHash.replace("magnet:?xt=urn:btih:", "").split("&")[0];
    }
  }
  if (!hash) return "";
  let out = `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(title || "")}`;
  for (const tr of getTrackers()) {
    out += `&tr=${encodeURIComponent(tr)}`;
  }
  return out;
}

// ── Formatting helpers (mirror main.py's format_bytes + get_display_category)

const DISPLAY_CAT_NAMES = {
  "Филми/HD": "Филми/HD",
  "Филми/SD": "Филми/SD",
  "Филми/БГ": "Филми/БГ",
  "Анимации/Аниме": "Анимации",
  "Филми/Русия": "Филми/Русия",
  "Филми/Документални": "Документални",
  // Most categories pass through unchanged — this map is used by the FastAPI
  // version to shorten some Bulgarian display names. The renderer can render
  // raw values directly if it wants.
};

function formatSize(size) {
  if (size == null) return "0 B";
  // Server often stores the already-formatted string ("1.45 GB")
  if (typeof size === "string" && !/^\d+$/.test(size.trim())) return size;
  let n = Number(size);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const labels = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1024 && i < labels.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(2)} ${labels[i]}`;
}

// ── Search (port of cached_search_logic from main.py) ────────────────────────

function search(opts) {
  if (!db) return [];
  const {
    q = "",
    bgAudio = false,
    bgMovies = false,
    bgArena = false,
    zelka = false,
    offset = 0,
    limit = 20,
  } = opts || {};

  const effLimit = Math.max(1, Math.min(50, limit | 0));
  const effOffset = Math.max(0, Math.min(50000, offset | 0));

  // Always prefix columns with m. — when we JOIN magnets_search (FTS5)
  // some bundled snapshots also expose 'category' / 'source' columns on the
  // FTS table, so an unqualified reference fails with "ambiguous column name".
  const whereParts = ["m.link LIKE '%btih:%'"];
  const params = [];

  const extras = [];
  if (bgAudio) extras.push("(m.is_bgaudio = 1 AND m.source != 'zelka')");
  if (bgMovies) extras.push("(m.category = 'Филми/БГ' AND m.source != 'zelka')");
  if (bgArena) extras.push("LOWER(TRIM(m.source)) = 'arenabg'");
  if (zelka) extras.push("m.source = 'zelka'");
  if (extras.length) whereParts.push(`(${extras.join(" OR ")})`);

  let sql;
  if (q && q.trim()) {
    // FTS5 sanitization — same as main.py
    const cleanQ = q.trim().replace(/[\W_]+/g, " ");
    const words = cleanQ.split(/\s+/).filter(Boolean).slice(0, 5);
    const sanitized = words
      .map((w) => w.replace(/[*"'`()[\]{}]/g, ""))
      .filter(
        (w) =>
          w.length >= 2 && !["AND", "OR", "NOT"].includes(w.toUpperCase())
      )
      .map((w) => `${w}*`);

    if (sanitized.length === 0) return [];
    const matchTerm = sanitized.join(" ");

    sql = `
      SELECT m.external_id, m.title, m.category, m.is_bgaudio, m.link,
             m.size, m.description, m.source, m.is_ghost
      FROM magnets m
      JOIN magnets_search ms ON ms.rowid = m.external_id
      WHERE ms.magnets_search MATCH ?
        AND ${whereParts.join(" AND ")}
      ORDER BY m.external_id DESC
      LIMIT ? OFFSET ?`;
    params.push(matchTerm, effLimit, effOffset);
  } else {
    sql = `
      SELECT m.external_id, m.title, m.category, m.is_bgaudio, m.link,
             m.size, m.description, m.source, m.is_ghost
      FROM magnets m
      WHERE ${whereParts.join(" AND ")}
      ORDER BY m.external_id DESC
      LIMIT ? OFFSET ?`;
    params.push(effLimit, effOffset);
  }

  let rows = [];
  try {
    rows = db.prepare(sql).all(...params);
  } catch (e) {
    console.error("search error:", e.message);
    return [];
  }

  return rows.map((r) => ({
    id: r.external_id,
    title: r.title,
    category: DISPLAY_CAT_NAMES[r.category] || r.category,
    isBgAudio: !!r.is_bgaudio,
    link: buildMagnet(r.link, r.title),
    size: formatSize(r.size),
    description: r.description || "",
    source: r.source,
    isGhost: !!r.is_ghost,
  }));
}

function stats() {
  if (!db) return { total: 0, zamunda: 0, arena: 0, zelka: 0, ghosts: 0, revived: 0 };
  try {
    const total = db.prepare("SELECT count(*) AS c FROM magnets").get().c;
    const arena = db
      .prepare("SELECT count(*) AS c FROM magnets WHERE source = 'arenabg'")
      .get().c;
    const zelka = db
      .prepare("SELECT count(*) AS c FROM magnets WHERE source = 'zelka'")
      .get().c;

    // Match live API: only count ghosts inside ALLOWED_GHOST_CATS.
    const placeholders = ALLOWED_GHOST_CATS.map(() => "?").join(",");
    const ghosts = db
      .prepare(
        `SELECT count(*) AS c FROM magnets
         WHERE is_ghost = 1 AND category IN (${placeholders})`
      )
      .get(...ALLOWED_GHOST_CATS).c;

    // Revived = approved entries in pending_revivals. Local snapshot has this
    // table from the server dump; it doesn't update incrementally (sync only
    // touches the magnets table), so the number lags reality by the sync window.
    let revived = 0;
    try {
      revived = db
        .prepare(
          "SELECT count(id) AS c FROM pending_revivals WHERE status = 'approved'"
        )
        .get().c;
    } catch {
      // pending_revivals may not exist on a fresh empty DB
    }

    return {
      total,
      zamunda: total - arena - zelka,
      arena,
      zelka,
      ghosts,
      revived,
    };
  } catch (e) {
    console.error("stats error:", e.message);
    return { total: 0, zamunda: 0, arena: 0, zelka: 0, ghosts: 0, revived: 0 };
  }
}

function randomGhost() {
  if (!db) return null;
  try {
    const placeholders = ALLOWED_GHOST_CATS.map(() => "?").join(",");
    const row = db
      .prepare(
        `SELECT external_id, title, size, category
         FROM magnets
         WHERE is_ghost = 1
           AND category IN (${placeholders})
         ORDER BY RANDOM()
         LIMIT 1`
      )
      .get(...ALLOWED_GHOST_CATS);
    if (!row) return null;
    return {
      id: row.external_id,
      title: row.title,
      size: formatSize(row.size),
      category: DISPLAY_CAT_NAMES[row.category] || row.category,
    };
  } catch (e) {
    return null;
  }
}

// ── Incremental sync against /api/sync/changes ──────────────────────────────

function syncFromServer(onProgress) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error("DB not initialized"));

    const since = settings.get("lastSyncedAt") || "2026-05-22 00:00:00";
    const url = `${SYNC_ENDPOINT}?since=${encodeURIComponent(since)}`;
    onProgress?.({ stage: "connecting", since });

    const req = https.get(
      url,
      { headers: { "Accept-Encoding": "gzip", "User-Agent": "ZamundaRIP-Desktop" } },
      (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const serverTs = res.headers["x-sync-timestamp"];
        const stream =
          res.headers["content-encoding"] === "gzip"
            ? res.pipe(zlib.createGunzip())
            : res;

        const insertStmt = db.prepare(`
          INSERT INTO magnets
            (external_id, title, category, is_bgaudio, link, size,
             description, source, is_ghost, last_updated)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(external_id) DO UPDATE SET
            title = excluded.title,
            category = excluded.category,
            is_bgaudio = excluded.is_bgaudio,
            link = excluded.link,
            size = excluded.size,
            description = excluded.description,
            source = excluded.source,
            is_ghost = excluded.is_ghost,
            last_updated = excluded.last_updated
        `);
        const txInsert = db.transaction((rows) => {
          for (const r of rows) {
            insertStmt.run(
              r.id,
              r.title || "",
              r.cat || "",
              r.bg ? 1 : 0,
              r.link || "",
              String(r.size ?? ""),
              r.desc || "",
              r.src || "",
              r.ghost ? 1 : 0,
              r.upd || serverTs || ""
            );
          }
        });

        let buffer = "";
        let batch = [];
        let count = 0;

        stream.on("data", (chunk) => {
          buffer += chunk.toString("utf-8");
          const lines = buffer.split("\n");
          buffer = lines.pop();
          for (const line of lines) {
            if (!line) continue;
            try {
              batch.push(JSON.parse(line));
              count++;
            } catch (e) {
              // skip malformed line
            }
          }
          if (batch.length >= 500) {
            txInsert(batch);
            batch = [];
            onProgress?.({ stage: "syncing", count });
          }
        });

        stream.on("end", () => {
          if (buffer.trim()) {
            try {
              batch.push(JSON.parse(buffer));
              count++;
            } catch {}
          }
          if (batch.length) txInsert(batch);
          if (serverTs) settings.set("lastSyncedAt", serverTs);
          settings.set("lastSyncRunAt", new Date().toISOString());
          onProgress?.({ stage: "done", count });
          resolve({ count, serverTs });
        });

        stream.on("error", reject);
      }
    );
    req.on("error", reject);
    req.setTimeout(30000, () => {
      req.destroy(new Error("Sync timed out"));
    });
  });
}

// ── Auto-sync triggered on app start ────────────────────────────────────────

async function maybeAutoSync(getMainWindow) {
  const intervalHours = settings.get("syncIntervalHours") ?? 24;
  if (intervalHours <= 0) return;
  const lastRun = settings.get("lastSyncRunAt");
  if (lastRun) {
    const hoursSince = (Date.now() - new Date(lastRun).getTime()) / 36e5;
    if (hoursSince < intervalHours) return;
  }
  const sendProgress = (data) => {
    const w = getMainWindow?.();
    if (w && !w.isDestroyed()) w.webContents.send("sync-progress", data);
  };
  try {
    await syncFromServer(sendProgress);
  } catch (e) {
    console.error("auto-sync failed:", e.message);
  }
}

// ── IPC registration ────────────────────────────────────────────────────────

function register(getMainWindow) {
  initializeDb();
  // Kick off trackers fetch (non-blocking) + auto-sync after the window
  // is loaded. We deliberately don't block app startup on the network.
  loadTrackers().catch(() => {});
  setTimeout(() => maybeAutoSync(getMainWindow), 3000);

  ipcMain.handle("db-ready", () => db !== null);
  ipcMain.handle("db-stats", () => stats());
  ipcMain.handle("db-search", (_, opts) => search(opts));
  ipcMain.handle("db-random-ghost", () => randomGhost());
  ipcMain.handle("db-last-sync", () => settings.get("lastSyncRunAt") || null);

  ipcMain.handle("db-sync-now", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const sendProgress = (data) => {
      if (win && !win.isDestroyed()) win.webContents.send("sync-progress", data);
    };
    try {
      const r = await syncFromServer(sendProgress);
      return { ok: true, count: r.count, serverTs: r.serverTs };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });
}

module.exports = { register };
