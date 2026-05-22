import { useState, useEffect } from "react";

// Read-only ghost modal — shows a random ghost from the local DB with a button
// that deep-links to zamunda.rip's live site for revival (since the offline app
// can't submit to /api/revive without network + would conflict with the daily sync).
export default function GhostModal({ onClose }) {
  const [ghost, setGhost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.electron
      ?.dbRandomGhost?.()
      .then((g) => {
        setGhost(g);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const helpRevive = () => {
    if (!ghost) return;
    // Deep-link to the live site with this ghost's metadata so its
    // openGhostModalWithTorrent() handler can open the modal pre-filled.
    const params = new URLSearchParams({
      revive: String(ghost.id),
      t: ghost.title || "",
      c: ghost.category || "",
      s: ghost.size || "",
    });
    window.electron?.openExternal(`https://zamunda.rip/?${params.toString()}`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            <img src="./love.gif" alt="" className="modal-title-icon" />
            Операция "Мадагаскар"
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <p>
            Този банан е загубил своя хеш. Помогни ни да го намерим,
            за да бъде достъпен отново!
          </p>

          {loading ? (
            <div className="loading">🔍 Търсим пострадал банан…</div>
          ) : !ghost ? (
            <div>
              🎉 Всички призраци в локалната ти база са вече спасени или чакат
              проверка!
            </div>
          ) : (
            <>
              <div className="ghost-info">
                <div className="ghost-label">Заглавие:</div>
                <div className="ghost-value">{ghost.title}</div>
                <div className="row-info">
                  <div>
                    <div className="ghost-label">Категория:</div>
                    <div className="ghost-value">{ghost.category}</div>
                  </div>
                  <div>
                    <div className="ghost-label">Размер:</div>
                    <div className="ghost-value size-tag">{ghost.size}</div>
                  </div>
                </div>
              </div>

              <p className="muted" style={{ marginTop: 14 }}>
                💡 <b>Имаш стар .torrent файл?</b> Отвори го в qBittorrent /
                Deluge → десен бутон → <em>Copy Magnet Link</em> и го
                изпрати чрез сайта на zamunda.rip.
              </p>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Затвори</button>
          {ghost && (
            <button className="btn-primary" onClick={helpRevive}>
              Помогни в zamunda.rip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
