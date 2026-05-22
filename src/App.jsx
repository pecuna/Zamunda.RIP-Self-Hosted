import { useState, useEffect, lazy, Suspense } from "react";
import Sidebar from "./components/Sidebar.jsx";
import WindowTitlebar from "./components/WindowTitlebar.jsx";
import UpdateModal from "./components/UpdateModal.jsx";
import { checkForUpdates } from "./utils/updates.js";
import { storage } from "./utils/storage.js";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"));
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"));

export default function App() {
  const [platform, setPlatform] = useState("linux");
  const [page, setPage] = useState(() => storage.get("startPage") || "home");
  const [updateInfo, setUpdateInfo] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  // ── Detect platform so the WindowTitlebar only renders on Win/Linux ────────
  useEffect(() => {
    window.electron?.getPlatform?.().then(setPlatform);
  }, []);

  // ── Auto-check for updates on startup (silently) ──────────────────────────
  useEffect(() => {
    if (storage.get("autoCheckUpdates", true) === false) return;
    let cancelled = false;
    (async () => {
      try {
        const info = await checkForUpdates();
        if (cancelled) return;
        if (info.hasUpdate) setUpdateInfo(info);
      } catch {
        // network fail / GitHub API down → silent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isWindowsLike = platform === "win32" || platform === "linux";

  return (
    <>
      {isWindowsLike && <WindowTitlebar />}

      <div
        className="app-root"
        style={{ paddingTop: isWindowsLike ? 32 : 0 }}
      >
        <Sidebar current={page} onNavigate={setPage} />

        <main className="app-main">
          {updateInfo && (
            <div
              className="update-banner"
              role="button"
              onClick={() => setShowUpdateModal(true)}
              title="Click for details"
            >
              🍌 New version <b>v{updateInfo.latest}</b> is available — click to install
            </div>
          )}

          <Suspense fallback={<div className="loading">Зареждане…</div>}>
            {page === "home" && <HomePage />}
            {page === "settings" && (
              <SettingsPage
                onCheckUpdate={async () => {
                  try {
                    const info = await checkForUpdates();
                    setUpdateInfo(info.hasUpdate ? info : null);
                    return info;
                  } catch (e) {
                    return { error: e.message };
                  }
                }}
              />
            )}
            {page === "about" && <AboutPage />}
          </Suspense>
        </main>
      </div>

      {showUpdateModal && updateInfo && (
        <UpdateModal
          info={updateInfo}
          onClose={() => setShowUpdateModal(false)}
        />
      )}
    </>
  );
}
