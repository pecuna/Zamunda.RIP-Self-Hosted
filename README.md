# ZamundaRIP — Desktop App

Offline desktop client for the **Zamunda.RIP** archive (Zamunda.NET + ArenaBG + Zelka.org). Cross-platform Electron app, ships with a full SQLite snapshot of the archive baked into the installer — works even if `zamunda.rip` disappears tomorrow.

## What it does

- Search ~450 000 torrents from the archive, fully offline, with FTS5 full-text search.
- Filter by source (Zamunda / ArenaBG / Zelka), Bulgarian audio, Bulgarian movies.
- Generate magnet links with up-to-date public trackers, open in your torrent client.
- Daily incremental sync from `zamunda.rip` to pull newly-revived torrents (KB-sized, not the whole archive).

## What it does NOT do

- No auto-reviver, validator, or any of the server-side daemons. Those stay on the live server.
- No browser-style page navigation — single window, no tabs.

## Platforms

| OS | Installer |
|----|-----------|
| Windows 10/11 | NSIS `.exe` |
| macOS (Intel + Apple Silicon) | `.dmg` |
| Linux | AppImage, .deb (Debian/Ubuntu), pacman (Arch) |

## Development

```bash
npm install
npm run fetch-db   # pull latest DB snapshot from zamunda.rip
npm run start      # dev — Vite build + Electron launch
```

## Building releases

```bash
npm run dist:win    # NSIS .exe
npm run dist:mac    # .dmg (Intel + ARM)
npm run dist:linux  # AppImage + .deb + pacman
npm run dist        # everything
```

CI (GitHub Actions) handles all three platforms on tag push. It pulls a fresh DB snapshot from `https://zamunda.rip/api/sync/snapshot.db.gz` before each build.

## License

GPL-3.0.
