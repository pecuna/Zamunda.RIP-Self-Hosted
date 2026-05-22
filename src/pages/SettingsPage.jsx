import { useState, useEffect } from "react";
import { storage } from "../utils/storage.js";

const SYNC_INTERVAL_OPTIONS = [
  { value: 24,    label: "Веднъж дневно (препоръчано)" },
  { value: 12,    label: "Веднъж на 12 часа" },
  { value: 168,   label: "Веднъж седмично" },
  { value: 0,     label: "Изключено (само ръчно)" },
];

export default function SettingsPage({ onCheckUpdate }) {
  const [version, setVersion] = useState("");
  const [autoCheck, setAutoCheck] = useState(storage.get("autoCheckUpdates", true));
  const [syncInterval, setSyncInterval] = useState(storage.get("syncIntervalHours", 24));
  const [lastSync, setLastSync] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [checkResult, setCheckResult] = useState(null);

  useEffect(() => {
    window.electron?.getAppVersion?.().then(setVersion);
    window.electron?.dbLastSync?.().then(setLastSync).catch(() => {});
  }, []);

  const updateAutoCheck = (v) => {
    setAutoCheck(v);
    storage.set("autoCheckUpdates", v);
  };

  const updateSyncInterval = (v) => {
    setSyncInterval(v);
    storage.set("syncIntervalHours", v);
  };

  const handleCheckUpdate = async () => {
    const info = await onCheckUpdate();
    setCheckResult(info);
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await window.electron?.dbSyncNow?.();
      const t = await window.electron?.dbLastSync?.();
      setLastSync(t);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="page">
      <h1>Настройки</h1>

      <section className="settings-section">
        <h2>Синхронизация с архива</h2>
        <p className="muted">
          Приложението работи 100% офлайн. При синхронизация изтегляме само
          новите спасени банани от <code>zamunda.rip</code> — обикновено
          няколко килобайта на ден.
        </p>

        <div className="form-row">
          <label>Честота:</label>
          <select
            value={syncInterval}
            onChange={(e) => updateSyncInterval(Number(e.target.value))}
          >
            {SYNC_INTERVAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <span>Последна:</span>
          <code>{lastSync || "никога"}</code>
        </div>

        <button
          className="btn-primary"
          onClick={handleSyncNow}
          disabled={syncing}
        >
          {syncing ? "Синхронизиране…" : "Синхронизирай сега"}
        </button>
      </section>

      <section className="settings-section">
        <h2>Актуализации</h2>
        <div className="form-row">
          <label>
            <input
              type="checkbox"
              checked={autoCheck}
              onChange={(e) => updateAutoCheck(e.target.checked)}
            />
            &nbsp;Автоматична проверка при стартиране
          </label>
        </div>
        <button className="btn-secondary" onClick={handleCheckUpdate}>
          Провери за нова версия
        </button>
        {checkResult && (
          <div className="muted" style={{ marginTop: 8 }}>
            {checkResult.error
              ? `Грешка: ${checkResult.error}`
              : checkResult.hasUpdate
              ? `Налична е нова версия: v${checkResult.latest}`
              : `Имаш най-новата версия (v${checkResult.current}).`}
          </div>
        )}
      </section>

      <section className="settings-section">
        <h2>За приложението</h2>
        <div className="form-row">
          <span>Версия:</span>
          <code>v{version}</code>
        </div>
      </section>
    </div>
  );
}
