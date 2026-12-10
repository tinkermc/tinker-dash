import { useState, useEffect, type ComponentType } from "react";
import "./App.css";
import { CreateServerDialog, ImportServerDialog } from "./components/ServerDialogs";
import { useAgent } from "./lib/AgentContext";
import { loadAutoConnect, saveAutoConnect } from "./lib/agent";
import { Toaster } from "./lib/notify";
import { readPref, writePref } from "./lib/prefs";
import { UiContext } from "./lib/UiContext";
import Connection from "./pages/Connection";
import Server from "./pages/Server";
import Mods from "./pages/Mods";
import Files from "./pages/Files";
import Players from "./pages/Players";
import Console from "./pages/Console";
import Backups from "./pages/Backups";
import World from "./pages/World";
import Tinker from "./pages/Tinker";
import type { ConnectionSettings, PageProps, TabId } from "./pages/types";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

const pages: Record<Exclude<TabId, "Connection">, ComponentType<PageProps>> = {
  Server,
  Mods,
  Files,
  World,
  Players,
  Console,
  Backups,
  Tinker,
};

const LAST_TAB_KEY = "tinker.lastTab";
const SKIPPED_UPDATE_KEY = "tinker.skippedUpdateVersion";

export default function App() {
  const { connection } = useAgent();

  // Re-open the tab you were on last time.
  const [tab, setTab] = useState<TabId>(() => {
    const saved = readPref<TabId>(LAST_TAB_KEY, "Connection");
    return saved === "Connection" || saved in pages ? saved : "Connection";
  });
  const [dialog, setDialog] = useState<"create" | "import" | null>(null);
  const [connectionSettings, setConnectionSettings] = useState<ConnectionSettings>(() => ({
    address: connection?.address ?? "",
    port: connection?.port ?? "7122",
    token: connection?.token ?? "",
    allowSelfSignedCertificates: false,
    autoConnect: loadAutoConnect(),
  }));

  // --- Updater State ---
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [installOnClose, setInstallOnClose] = useState(false);
  const [isDownloadingUpdate, setIsDownloadingUpdate] = useState(false);

  // Sync window maximize/fullscreen class
  useEffect(() => {
    const appWindow = getCurrentWindow();
    let unlisten: (() => void) | undefined;

    const syncWindowState = async () => {
      const [isMax, isFull] = await Promise.all([
        appWindow.isMaximized(),
        appWindow.isFullscreen(),
      ]);
      document.body.classList.toggle("is-maximized", isMax || isFull);
    };

    syncWindowState();
    appWindow.onResized(syncWindowState).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, []);

  // 1. Check for updates on app launch
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const update = await check();
        if (!update || !active) return;

        setAvailableUpdate(update);
        const skippedVersion = readPref<string>(SKIPPED_UPDATE_KEY, "");
        if (skippedVersion !== update.version) {
          setShowUpdateModal(true);
        }
      } catch (err) {
        console.error("Failed to check for updates:", err);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // 2. Intercept window close if "Update when I close the app" was selected
  useEffect(() => {
    if (!installOnClose || !availableUpdate) return;

    const appWindow = getCurrentWindow();
    const unlistenPromise = appWindow.onCloseRequested(async (event) => {
      event.preventDefault();
      try {
        await availableUpdate.install();
      } catch (err) {
        console.error("Failed to install update on close:", err);
      } finally {
        await appWindow.destroy();
      }
    });

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, [installOnClose, availableUpdate]);

  // Updater Action Handlers
  const triggerUpdateNow = async () => {
    if (!availableUpdate || isDownloadingUpdate) return;
    setIsDownloadingUpdate(true);
    try {
      await availableUpdate.downloadAndInstall();
      await relaunch();
    } catch (err) {
      console.error("Update failed:", err);
      setIsDownloadingUpdate(false);
    }
  };

  const handleUpdateWhenClosing = async () => {
    if (!availableUpdate || isDownloadingUpdate) return;
    setShowUpdateModal(false);
    setIsDownloadingUpdate(true);
    try {
      await availableUpdate.download();
      setInstallOnClose(true);
    } catch (err) {
      console.error("Background update download failed:", err);
    } finally {
      setIsDownloadingUpdate(false);
    }
  };

  const handleSkipUpdate = () => {
    if (!availableUpdate) return;
    writePref(SKIPPED_UPDATE_KEY, availableUpdate.version);
    setShowUpdateModal(false);
  };

  const Page = tab === "Connection" ? null : pages[tab];

  const navigate = (next: TabId) => {
    setTab(next);
    writePref(LAST_TAB_KEY, next);
    document.getElementById("app-content")?.scrollTo({ top: 0 });
  };

  const updateConnectionSettings = (settings: ConnectionSettings) => {
    setConnectionSettings(settings);
    saveAutoConnect(settings.autoConnect);
  };

  return (
    <UiContext.Provider
      value={{
        tab,
        navigate,
        openCreateServer: () => setDialog("create"),
        openImportServer: () => setDialog("import"),
        hasUpdate: Boolean(availableUpdate),
        updateVersion: availableUpdate?.version ?? null,
        isDownloadingUpdate,
        triggerUpdateNow,
      }}
    >
      <div id="app-content" className="h-full min-h-0 overflow-y-auto overscroll-contain">
        {tab === "Connection" ? (
          <Connection
            onNavigate={navigate}
            settings={connectionSettings}
            onSettingsChange={updateConnectionSettings}
          />
        ) : Page ? (
          <Page onNavigate={navigate} />
        ) : null}
      </div>

      {/* Paint.NET-style 3-Option Update Modal */}
      {showUpdateModal && availableUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-neutral-800 bg-neutral-900 p-6 text-neutral-100 shadow-2xl">
            <h2 className="text-lg font-semibold">
              Update Available (v{availableUpdate.version})
            </h2>
            {availableUpdate.body && (
              <p className="mt-2 max-h-36 overflow-y-auto whitespace-pre-line text-sm text-neutral-400">
                {availableUpdate.body}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={triggerUpdateNow}
                disabled={isDownloadingUpdate}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {isDownloadingUpdate ? "Downloading update..." : "Update now"}
              </button>

              <button
                onClick={handleUpdateWhenClosing}
                disabled={isDownloadingUpdate}
                className="w-full rounded-lg bg-neutral-800 px-4 py-2.5 text-sm font-medium text-neutral-200 transition hover:bg-neutral-700 disabled:opacity-50"
              >
                Update when I close the app
              </button>

              <button
                onClick={handleSkipUpdate}
                disabled={isDownloadingUpdate}
                className="w-full rounded-lg px-4 py-2 text-xs font-medium text-neutral-400 transition hover:bg-neutral-800/60 hover:text-neutral-200 disabled:opacity-50"
              >
                Skip (not recommended)
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateServerDialog
        open={dialog === "create"}
        onClose={() => setDialog(null)}
        onImportInstead={() => setDialog("import")}
      />
      <ImportServerDialog open={dialog === "import"} onClose={() => setDialog(null)} />
      <Toaster />
    </UiContext.Provider>
  );
}
