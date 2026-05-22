#!/usr/bin/env node
// Pulls the latest archive DB snapshot from zamunda.rip into resources/.
// Used by `npm run fetch-db` during local dev (CI does the same step inline).

const https = require("https");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const URL = "https://zamunda.rip/api/sync/snapshot.db.gz";
const OUT_DIR = path.join(__dirname, "..", "resources");
const OUT_FILE = path.join(OUT_DIR, "zamunda_archive.db");

fs.mkdirSync(OUT_DIR, { recursive: true });

console.log(`Downloading ${URL} ...`);

const file = fs.createWriteStream(OUT_FILE);
const gunzip = zlib.createGunzip();

let downloaded = 0;
let total = 0;
let lastPrint = 0;

const request = (url, hops = 0) => {
  if (hops > 5) {
    console.error("Too many redirects.");
    process.exit(1);
  }
  https
    .get(url, { headers: { "Accept-Encoding": "gzip" } }, (res) => {
      if (
        (res.statusCode === 301 || res.statusCode === 302) &&
        res.headers.location
      ) {
        res.resume();
        return request(res.headers.location, hops + 1);
      }
      if (res.statusCode !== 200) {
        console.error(`HTTP ${res.statusCode}`);
        process.exit(1);
      }

      total = parseInt(res.headers["content-length"] || "0", 10);

      res.on("data", (chunk) => {
        downloaded += chunk.length;
        const now = Date.now();
        if (now - lastPrint > 250) {
          lastPrint = now;
          const mb = (downloaded / 1024 / 1024).toFixed(1);
          const pct = total ? ((downloaded / total) * 100).toFixed(1) : "?";
          process.stdout.write(`\r  ${mb} MB downloaded (${pct}%)        `);
        }
      });

      // Pipe through gunzip → file
      res.pipe(gunzip).pipe(file);

      file.on("finish", () => {
        process.stdout.write("\n");
        const sizeMB = (fs.statSync(OUT_FILE).size / 1024 / 1024).toFixed(1);
        console.log(`✅ Wrote ${OUT_FILE} (${sizeMB} MB uncompressed)`);
      });
    })
    .on("error", (e) => {
      console.error("Request failed:", e.message);
      process.exit(1);
    });
};

request(URL);
