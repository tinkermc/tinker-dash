import { useState, useEffect, type ComponentProps, type ComponentType } from "react";
import "./App.css";
import { AnimatePresence, motion } from "motion/react";
import { ConnectedHeader } from "./components/ConnectedHeader";
import { DirectionAwareContent } from "./components/DirectionAwareTabs";
import { CreateServerDialog, ImportServerDialog } from "./components/ServerDialogs";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/ui/components/ui/context-menu";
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
import { OnboardingFlow, type OnboardingCompletion } from "./pages/onboarding/App";
import type { ConnectionSettings, PageProps, TabId } from "./pages/types";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { TabBar } from "@/ui/components/TabBar";
import { Banner, OutlineCancel, TinkerDash } from "@/ui/index";
import TabCloseRightOutlineRounded from "@/ui/icons/TabCloseRightOutlineRounded";
import BrowserUpdatedRounded from "@/ui/icons/BrowserUpdatedRounded";
import WarningBold from "@/ui/icons/WarningBold";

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
const TAB_ORDER: TabId[] = [
  "Connection",
  "Server",
  "Mods",
  "Files",
  "World",
  "Players",
  "Console",
  "Backups",
  "Tinker",
];

type TabBarSelected = NonNullable<ComponentProps<typeof TabBar>["selected"]>;

const TAB_TO_SELECTED: Record<Exclude<TabId, "Connection">, TabBarSelected> = {
  Server: "server",
  Mods: "mods",
  Files: "files",
  World: "world",
  Players: "players",
  Console: "console",
  Backups: "backups",
  Tinker: "tinker",
};

export default function App() {
  const { connection, clients } = useAgent();

  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !readPref<boolean>(ONBOARDING_DONE_KEY, false),
  );

  // Re-open the tab you were on last time.
  const [tab, setTab] = useState<TabId>(() => {
    const saved = readPref<TabId>(LAST_TAB_KEY, "Connection");
    return saved === "Connection" || saved in pages ? saved : "Connection";
  });
  const [tabDirection, setTabDirection] = useState(0);
  const [dialog, setDialog] = useState<"create" | "import" | null>(null);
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

  const tabBarSelected: TabBarSelected =
    tab === "Connection"
      ? clients
        ? "connection-connected"
        : "connection-disconnected"
      : TAB_TO_SELECTED[tab];

  return (
    <UiContext.Provider
      value={{
        tab,
        tabDirection,
        chromeInAppLayout: !showOnboarding,
        navigate,
        openCreateServer: () => setDialog("create"),
        openImportServer: () => setDialog("import"),
        hasUpdate: Boolean(availableUpdate),
        updateVersion: availableUpdate?.version ?? null,
        isDownloadingUpdate,
        triggerUpdateNow,
      }}
    >

      <div
        id="app-content"
        className="flex flex-col overflow-y-auto overscroll-contain bg-[#0b0d10] no-scrollbar"
      >
            {showOnboarding ? (
              <OnboardingFlow onComplete={handleOnboardingComplete} />
            ) : (
              <div className="flex w-full flex-col h-full items-start bg-[#0b0d10]">
                <div className="sticky top-0 z-10 flex w-full flex-col items-start">
                  <ConnectedHeader />
                </div>
                <div className="flex w-full grow shrink-0 basis-0 flex-col items-center bg-[#0b0d10] px-6 py-12 mobile:px-4 mobile:pt-6">
                  <div className="flex w-full max-w-[1280px] flex-col items-center">
                    <div className="flex w-full flex-col items-center">
                      <TabBar selected={tabBarSelected} onNavigate={navigate} />
                    </div>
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
                  </div>
                </div>
              </div>
            )}
          </div>

      {/* Paint.NET-style 3-Option Update Modal */}
      <AnimatePresence>
        {showUpdateModal && availableUpdate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex w-full max-w-[440px] flex-col items-start rounded-2xl border border-solid border-[#1f242b] bg-[#111418] shadow-[0px_24px_64px_1px_#000000]"
            >
              {/* Header */}
              <div className="flex w-full flex-col gap-4 border-b border-solid border-[#1f242b] px-6 py-4">
                <div className="flex w-full items-center gap-3">
                  <div className="flex h-8 w-8 flex-none items-center justify-center rounded-[8px] bg-[#123321]">
                    <TinkerDash className="font-['Inter'] text-[18px] font-[400] leading-[27px] text-[#22c55e]" />
                  </div>
                  <h2 className="grow shrink-0 basis-0 font-['Inter'] text-[20px] font-[700] leading-[28px] text-[#ffffff]">
                    Update available (v{availableUpdate.version})
                  </h2>
                </div>
                <Banner
                  title="Updates are highly recommended"
                  icon={<WarningBold />}
                  description="Outdated versions of Tinker can be unstable, especially if your Tinker Agent is on a newer version. Data loss or major errors could occur if you do not update."
                  variant="error"
                />
              </div>

              {/* Body */}
              <div className="flex w-full flex-col items-start gap-4 px-6 py-5">
                {availableUpdate.body && (
                  <p className="max-h-36 w-full overflow-y-auto whitespace-pre-line font-['Inter'] text-[14px] leading-[20px] text-[#7a828e]">
                    {availableUpdate.body}
                  </p>
                )}

                {/* Action Buttons */}
                <div className="mt-1 flex w-full flex-col gap-2.5">
                  <PrimaryButton
                    onClick={triggerUpdateNow}
                    disabled={isDownloadingUpdate}
                    color="green"
                    icon={<BrowserUpdatedRounded />}
                    size="lg"
                    text={isDownloadingUpdate ? "Downloading update..." : "Update now"}
                  />

                  <PrimaryButton
                    onClick={handleUpdateWhenClosing}
                    disabled={isDownloadingUpdate}
                    color="gray-success"
                    icon={<TabCloseRightOutlineRounded />}
                    size="lg"
                    text="Update on Exit"
                  />

                  <div className="my-1 h-[1px] w-full bg-[#1f242b]" />

                  <PrimaryButton
                    onClick={handleSkipUpdate}
                    disabled={isDownloadingUpdate}
                    color="transparent-whitetext"
                    icon={<OutlineCancel />}
                    size="md"
                    text="Skip (not recommended)"
                  />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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