import { useState, useEffect, useRef, useCallback } from "react";
import FilterBar from "../components/FilterBar.jsx";
import SearchResults from "../components/SearchResults.jsx";
import GhostModal from "../components/GhostModal.jsx";
import DonationModal from "../components/DonationModal.jsx";

const DEFAULT_FILTERS = {
  bgAudio: false,
  bgMovies: false,
  bgArena: false,
  zelka: false,
};

export default function HomePage() {
  const [stats, setStats] = useState(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showGhost, setShowGhost] = useState(false);
  const [showDonation, setShowDonation] = useState(false);
  const [showSyncToast, setShowSyncToast] = useState(null);

  const debounceRef = useRef(null);
  const lastQueryIdRef = useRef(0);

  // ── Initial stats load ────────────────────────────────────────────────────
  useEffect(() => {
    window.electron?.dbStats?.().then(setStats).catch(() => {});
  }, []);

  // ── Listen for sync progress events from main process ────────────────────
  useEffect(() => {
    const h = window.electron?.onSyncProgress?.((data) => {
      if (data.stage === "done") {
        setShowSyncToast(`✨ Синхронизирани ${data.count} нови записа`);
        // Refresh stats after sync
        window.electron?.dbStats?.().then(setStats).catch(() => {});
        setTimeout(() => setShowSyncToast(null), 4000);
      }
    });
    return () => {
      if (h) window.electron?.offSyncProgress?.(h);
    };
  }, []);

  // ── Debounced search ──────────────────────────────────────────────────────
  const runSearch = useCallback(
    (q, f) => {
      const myId = ++lastQueryIdRef.current;
      setLoading(true);
      window.electron
        ?.dbSearch?.({ q, ...f, limit: 50 })
        .then((res) => {
          // Drop stale responses
          if (myId !== lastQueryIdRef.current) return;
          setRows(res || []);
          setLoading(false);
        })
        .catch(() => {
          if (myId === lastQueryIdRef.current) {
            setRows([]);
            setLoading(false);
          }
        });
    },
    []
  );

  useEffect(() => {
    clearTimeout(debounceRef.current);
    const hasQuery = query.trim().length >= 2;
    const hasFilter = Object.values(filters).some(Boolean);
    if (!hasQuery && !hasFilter) {
      setRows([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      runSearch(query, filters);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, filters, runSearch]);

  const toggleFilter = (key) =>
    setFilters((f) => ({ ...f, [key]: !f[key] }));

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="page home-page">
      <div className="top-action-bar">
        <button className="save-btn" onClick={() => setShowGhost(true)}>
          <img src="./pirate.gif" alt="" className="save-icon" />
          Спаси банан
        </button>
        <button className="save-btn secondary" onClick={() => setShowDonation(true)}>
          ❤ Подкрепи
        </button>
      </div>

      <header className="page-header">
        <h1>🍌 Zamunda<span style={{ color: "var(--accent)" }}>RIP</span></h1>
        <p className="page-subtitle">Твоят вечен архив — офлайн</p>
      </header>

      {stats && (
        <section className="stats-bar">
          <Stat icon="bananas.png" label="Общо банани" value={stats.total} />
          <Stat icon="zamunda.png" label="Zamunda"     value={stats.zamunda} />
          <Stat icon="arenabg.png" label="ArenaBG"     value={stats.arena} />
          <Stat icon="zelka.png"   label="Zelka"       value={stats.zelka} />
          <Stat icon="magnet.gif"  label="Търсещи спасение" value={stats.ghosts} variant="red" />
          <Stat icon="flagbg.gif"  label="Спасени"     value={stats.revived} variant="green" />
        </section>
      )}

      <section className="search-area">
        <input
          className="search-box"
          type="text"
          placeholder="Обели банана — напиши име на филм, сериал, софтуер…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <FilterBar filters={filters} onToggle={toggleFilter} />
      </section>

      <SearchResults
        rows={rows}
        loading={loading}
        query={query}
        hasFilters={hasFilters}
      />

      {showSyncToast && (
        <div className="sync-toast">{showSyncToast}</div>
      )}

      {showGhost && <GhostModal onClose={() => setShowGhost(false)} />}
      {showDonation && <DonationModal onClose={() => setShowDonation(false)} />}
    </div>
  );
}

function Stat({ icon, label, value, variant }) {
  const cls = "stat-item" + (variant ? ` highlight-${variant}` : "");
  return (
    <div className={cls} data-label={label}>
      {icon && <img src={`./${icon}`} alt="" />}
      <div className="stat-text">
        <span className="stat-label">{label}</span>
        <span className="stat-count">
          {value?.toLocaleString?.("bg-BG") ?? "—"}
        </span>
      </div>
    </div>
  );
}
