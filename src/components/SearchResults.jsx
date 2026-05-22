import MagnetButton from "./MagnetButton.jsx";

const SOURCE_BADGES = {
  z: { label: "Zamunda", color: "var(--accent)" },
  arenabg: { label: "ArenaBG", color: "#9b59b6" },
  zelka: { label: "Zelka", color: "#2ecc71" },
};

export default function SearchResults({ rows, loading, query, hasFilters }) {
  if (loading) {
    return <div className="results-loading">Зареждане…</div>;
  }
  if (!rows.length) {
    if (query || hasFilters)
      return (
        <div className="empty-state">
          Няма резултати за тази заявка. Опитай с по-кратко или по-различно име.
        </div>
      );
    return (
      <div className="empty-state">
        Обелете банана, като напишете име или изберете филтър…
      </div>
    );
  }
  return (
    <ul className="results-list">
      {rows.map((row) => (
        <li key={row.id} className="torrent-card">
          <div className="torrent-meta">
            <div className="torrent-source">
              {(() => {
                const b = SOURCE_BADGES[row.source] || { label: row.source, color: "var(--text3)" };
                return (
                  <span className="source-badge" style={{ color: b.color }}>
                    {b.label}
                  </span>
                );
              })()}
              <span className="category-badge">{row.category}</span>
              {row.isBgAudio && <span className="bg-badge">БГ AUDIO</span>}
            </div>
            <div className="torrent-title">{row.title}</div>
            {row.description && (
              <div className="torrent-description">{row.description}</div>
            )}
          </div>
          <div className="torrent-actions">
            <div className="torrent-size">{row.size}</div>
            <MagnetButton link={row.link} />
          </div>
        </li>
      ))}
    </ul>
  );
}
