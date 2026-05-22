import { useState, useEffect } from "react";

// Lightweight update modal — adapted from bayflix.app pattern.
// Detects the right installer format for the OS, asks main process to download/install.
export default function UpdateModal({ info, onClose }) {
  const [format, setFormat] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    window.electron?.detectUpdateFormat?.().then(setFormat);
    const h = window.electron?.onUpdateProgress?.((data) => {
      setProgress(data);
      if (data.status === "error") {
        setError(data.message || "Грешка при инсталация.");
        setInstalling(false);
      }
    });
    return () => {
      if (h) window.electron?.offUpdateProgress?.(h);
    };
  }, []);

  const downloadUrl = format && info?.assets?.[format];

  const install = async () => {
    if (!downloadUrl) return;
    setError(null);
    setInstalling(true);
    try {
      await window.electron.downloadAndInstallUpdate({ downloadUrl, format });
    } catch (e) {
      setError(e?.message || "Грешка.");
      setInstalling(false);
    }
  };

  const cancel = () => {
    window.electron?.cancelUpdate?.();
    setInstalling(false);
    setProgress(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🍌 Налична е нова версия</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <p>
            Текуща: <code>v{info.current}</code><br />
            Нова:&nbsp;&nbsp; <code>v{info.latest}</code>
          </p>

          {info.changelog && (
            <details className="changelog">
              <summary>Промени</summary>
              <pre>{info.changelog}</pre>
            </details>
          )}

          {progress && progress.percent != null && (
            <div className="progress-row">
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(progress.percent)}%` }}
                />
              </div>
              <span>{Math.round(progress.percent)}%</span>
            </div>
          )}

          {error && <div className="error-text">{error}</div>}

          {!downloadUrl && format && (
            <div className="warn-text">
              Няма установителен пакет за тази платформа в най-новата версия.
              <br />
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  window.electron?.openExternal(info.url);
                }}
              >
                Отвори страницата на release-а
              </a>
            </div>
          )}
        </div>

        <div className="modal-footer">
          {!installing ? (
            <>
              <button className="btn-secondary" onClick={onClose}>По-късно</button>
              <button
                className="btn-primary"
                disabled={!downloadUrl}
                onClick={install}
              >
                Изтегли и инсталирай
              </button>
            </>
          ) : (
            <button className="btn-secondary" onClick={cancel}>Отказ</button>
          )}
        </div>
      </div>
    </div>
  );
}
