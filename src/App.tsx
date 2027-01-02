import { useState, useEffect, useLayoutEffect, type ComponentType } from "react";
import "./App.css";
import { AppSidebar } from "./components/AppSidebar";
import { UpdateDialog } from "./components/UpdateDialog";
import { WhatsNewDialog } from "./components/WhatsNewDialog";
import { ThemeDialog } from "./components/ThemeDialog";
import { SiteHeader } from "./components/SiteHeader";
import { LinuxWindowControls } from "./components/LinuxWindowControls";
import { DirectionAwareContent } from "./components/DirectionAwareTabs";
import { CreateServerDialog, ImportServerDialog } from "./components/ServerDialogs";
import { ForcedPasswordChange } from "./components/ForcedPasswordChange";
import { LiveCursors } from "./components/LiveCursors";
import { ContextMenuProvider } from "@/ui/components/ContextMenu";
import { SidebarInset, SidebarProvider } from "@/ui/components/ui/sidebar";
import { TooltipProvider } from "@/ui/components/ui/tooltip";
import { useAgent } from "./lib/AgentContext";
import { usePresence } from "./lib/PresenceContext";
import { loadAutoConnect, saveAutoConnect } from "./lib/agent";
import { Toaster, notify } from "./lib/notify";
import { readPref, writePref } from "./lib/prefs";
import { clearPendingWhatsNew, queueWhatsNew, readPendingWhatsNew } from "./lib/whatsNew";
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
import { OnboardingFlow, type OnboardingCompletion } from "./pages/onboarding/App";
import type { ConnectionSettings, PageProps, TabId } from "./pages/types";

import { isTauri } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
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
const ONBOARDING_DONE_KEY = "tinker.onboardingDone";
const STREAMER_MODE_KEY = "tinker.streamerMode";
const TAB_ORDER: TabId[] = [
  "Connection",
  "Tinker",
  "Server",
  "Console",
  "Players",
  "Mods",
  "Files",
  "World",
  "Backups",
];

export default function App() {
  const { connection, can, principal } = useAgent();
  const { setActivity } = usePresence();

  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !readPref<boolean>(ONBOARDING_DONE_KEY, false),
  );
  const [streamerMode, setStreamerMode] = useState<boolean>(() =>
    readPref<boolean>(STREAMER_MODE_KEY, false),
  );

  // Re-open the tab you were on last time.
  const [tab, setTab] = useState<TabId>(() => {
    const saved = readPref<TabId>(LAST_TAB_KEY, "Connection");
    return saved === "Connection" || saved in pages ? saved : "Connection";
  });
  const [tabDirection, setTabDirection] = useState(0);
  const [dialog, setDialog] = useState<"create" | "import" | null>(null);
  const [showThemes, setShowThemes] = useState(false);

  // Tell live-cursor viewers which tab we're looking at.
  useEffect(() => {
    setActivity(tab === "Connection" ? "Connection" : tab);
  }, [tab, setActivity]);
  const [connectionSettings, setConnectionSettings] = useState<ConnectionSettings>(() => ({
    address: connection?.address ?? "",
    port: connection?.port ?? "7122",
    token: connection?.token ?? "",
    allowSelfSignedCertificates: false,
    autoConnect: loadAutoConnect(),
  }));

  useEffect(() => {
    if (!connection) return;
    setConnectionSettings((prev) => ({
      ...prev,
      address: connection.address,
      port: connection.port,
      token: connection.token,
      autoConnect: loadAutoConnect(),
    }));
  }, [connection]);

  // --- Updater State ---
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(true);
  const [installOnClose, setInstallOnClose] = useState(false);
  const [isDownloadingUpdate, setIsDownloadingUpdate] = useState(false);
  const [whatsNew, setWhatsNew] = useState<{ version: string; notes: string } | null>(null);

  // Sync window maximize/fullscreen class
  useEffect(() => {
    if (!isTauri()) return;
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

  // Blur text effect
  useEffect(() => {
    const toggle = (e: FocusEvent) => document.body.classList.toggle("window-blurred", e.type === "blur");
    window.addEventListener("focus", toggle);
    window.addEventListener("blur", toggle);
    return () => {
      window.removeEventListener("focus", toggle);
      window.removeEventListener("blur", toggle);
    };
  }, []);

  // Streamer mode: keep sensitive text blurred even while the window is focused.
  useLayoutEffect(() => {
    document.body.classList.toggle("streamer-mode", streamerMode);
    return () => document.body.classList.remove("streamer-mode");
  }, [streamerMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Ctrl + Tab (and ensure Shift/Alt/Meta aren't also held, if desired)
      if (event.ctrlKey && event.key === "Tab") {
        event.preventDefault(); // Stops the browser/webview from shifting focus
        setTab((currentTab) => {
          const currentIndex = TAB_ORDER.indexOf(currentTab);
          const nextIndex = (currentIndex + 1) % TAB_ORDER.length;
          return TAB_ORDER[nextIndex];
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    // Clean up the listener when the component unmounts
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []); // Add `hello` here if it relies on component state/props

  // 1. Check for updates on app launch
  useEffect(() => {
    if (!isTauri()) return;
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

  // Show "What's new" once after an update has actually been installed.
  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    (async () => {
      try {
        const currentVersion = await getVersion();
        if (!active) return;
        const pending = readPendingWhatsNew();
        if (!pending) return;
        clearPendingWhatsNew();
        if (pending.version === currentVersion) {
          setWhatsNew({ version: pending.version, notes: pending.notes });
        }
      } catch (err) {
        console.error("Failed to load what's new notes:", err);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // 2. Intercept window close if "Update when I close the app" was selected
  useEffect(() => {
    if (!isTauri() || !installOnClose || !availableUpdate) return;

    const appWindow = getCurrentWindow();
    const unlistenPromise = appWindow.onCloseRequested(async (event) => {
      event.preventDefault();
      queueWhatsNew(availableUpdate.version, availableUpdate.body);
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
    if (!isTauri() || !availableUpdate || isDownloadingUpdate) return;
    setIsDownloadingUpdate(true);
    // Save the notes before installing: the installer can close the app before
    // downloadAndInstall() resolves on some platforms.
    queueWhatsNew(availableUpdate.version, availableUpdate.body);
    try {
      await availableUpdate.downloadAndInstall();
      await relaunch();
    } catch (err) {
      console.error("Update failed:", err);
      setIsDownloadingUpdate(false);
    }
  };

  const handleUpdateWhenClosing = async () => {
    if (!isTauri() || !availableUpdate || isDownloadingUpdate) return;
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
    const prevIdx = TAB_ORDER.indexOf(tab);
    const nextIdx = TAB_ORDER.indexOf(next);
    setTabDirection(
      prevIdx !== -1 && nextIdx !== -1 && nextIdx !== prevIdx
        ? nextIdx > prevIdx
          ? 1
          : -1
        : 0,
    );
    setTab(next);
    writePref(LAST_TAB_KEY, next);
  };

  const updateConnectionSettings = (settings: ConnectionSettings) => {
    setConnectionSettings(settings);
    saveAutoConnect(settings.autoConnect);
  };

  const updateStreamerMode = (enabled: boolean) => {
    setStreamerMode(enabled);
    writePref(STREAMER_MODE_KEY, enabled);
  };

  const handleOnboardingComplete = (options?: OnboardingCompletion) => {
    writePref(ONBOARDING_DONE_KEY, true);
    setShowOnboarding(false);
    if (options?.tab) {
      navigate(options.tab);
    }
    if (options?.openCreateServer) {
      setDialog("create");
    }
  };

  return (
    <ContextMenuProvider>
      <TooltipProvider>
      <UiContext.Provider
        value={{
          tab,
          tabDirection,
          chromeInAppLayout: !showOnboarding,
          navigate,
          openCreateServer: () => {
            if (can("servers.create")) setDialog("create");
            else notify.error("You don't have permission", "Your role needs the Create servers permission.");
          },
          openImportServer: () => {
            if (can("servers.import")) setDialog("import");
            else notify.error("You don't have permission", "Your role needs the Import servers permission.");
          },
          openThemes: () => setShowThemes(true),
          hasUpdate: Boolean(availableUpdate),
          updateVersion: availableUpdate?.version ?? null,
          isDownloadingUpdate,
          triggerUpdateNow,
          streamerMode,
          setStreamerMode: updateStreamerMode,
        }}
      >
        {showOnboarding ? (
          <div
            id="app-content"
            className="flex h-full flex-col overflow-y-auto overscroll-contain bg-app no-scrollbar"
          >
            <OnboardingFlow onComplete={handleOnboardingComplete} />
          </div>
        ) : principal?.mustChangePassword ? (
          <div id="app-content" className="h-full overflow-y-auto overscroll-contain bg-app no-scrollbar">
            <ForcedPasswordChange />
          </div>
        ) : (
          <SidebarProvider className="h-full overflow-hidden bg-app">
            <AppSidebar activeTab={tab} onNavigate={navigate} />
            <SidebarInset className="flex h-full min-w-0 flex-col overflow-hidden bg-app">
              <SiteHeader currentTab={tab} />
              <div
                id="app-content"
                className="flex-1 overflow-y-auto overscroll-contain bg-app no-scrollbar"
              >
                <div
                  id="page-content"
                  className="relative mx-auto flex w-full max-w-[1280px] flex-col items-center px-6 py-8 mobile:px-4 mobile:pt-6"
                >
                  <DirectionAwareContent activeKey={tab} direction={tabDirection}>
                    {tab === "Connection" ? (
                      <Connection
                        onNavigate={navigate}
                        settings={connectionSettings}
                        onSettingsChange={updateConnectionSettings}
                      />
                    ) : Page ? (
                      <Page onNavigate={navigate} />
                    ) : null}
                  </DirectionAwareContent>
                  <LiveCursors />
                </div>
              </div>
            </SidebarInset>
          </SidebarProvider>
        )}

      {/* Paint.NET-style 3-Option Update Modal */}
      <UpdateDialog
        open={showUpdateModal && availableUpdate !== null}
        version={availableUpdate?.version ?? ""}
        isDownloading={isDownloadingUpdate}
        onUpdateNow={triggerUpdateNow}
        onUpdateOnExit={handleUpdateWhenClosing}
        onSkip={handleSkipUpdate}
      />

      <WhatsNewDialog
        open={whatsNew !== null && !showOnboarding}
        version={whatsNew?.version ?? ""}
        notes={whatsNew?.notes ?? "No update notes found >:("}
        onClose={() => setWhatsNew(null)}
      />

      <CreateServerDialog
        open={dialog === "create"}
        onClose={() => setDialog(null)}
        onImportInstead={() => setDialog("import")}
      />
      <ImportServerDialog open={dialog === "import"} onClose={() => setDialog(null)} />
      <ThemeDialog open={showThemes} onClose={() => setShowThemes(false)} />
      <Toaster />
      <LinuxWindowControls />
      </UiContext.Provider>
      </TooltipProvider>
    </ContextMenuProvider>
  );
}
