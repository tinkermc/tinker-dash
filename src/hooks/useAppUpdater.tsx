import { useState, useEffect } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { check, Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { queueWhatsNew } from '../lib/whatsNew';

export function useAppUpdater() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [installOnClose, setInstallOnClose] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // 1. Check for updates on startup
  useEffect(() => {
    if (!isTauri()) return;
    async function checkForUpdates() {
      try {
        const availableUpdate = await check();
        if (!availableUpdate) return;

        setUpdate(availableUpdate);

        // Only pop up the modal if the user hasn't skipped this exact version
        const skippedVersion = localStorage.getItem('skipped_update_version');
        if (skippedVersion !== availableUpdate.version) {
          setShowModal(true);
        }
      } catch (err) {
        console.error('Failed to check for updates:', err);
      }
    }
    checkForUpdates();
  }, []);

  // 2. Intercept window close if "Update when I close" was chosen
  useEffect(() => {
    if (!isTauri() || !installOnClose || !update) return;

    const unlistenPromise = getCurrentWindow().onCloseRequested(async (event) => {
      // Prevent immediate close so the installer can launch cleanly
      event.preventDefault();
      queueWhatsNew(update.version, update.body);
      try {
        await update.install();
      } catch (err) {
        console.error('Install on close failed:', err);
      } finally {
        await getCurrentWindow().destroy();
      }
    });

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, [installOnClose, update]);

  // Option 1: Update Now
  const handleUpdateNow = async () => {
    if (!isTauri() || !update) return;
    setIsDownloading(true);
    queueWhatsNew(update.version, update.body);
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch (err) {
      console.error('Update failed:', err);
      setIsDownloading(false);
    }
  };

  // Option 2: Update When I Close
  const handleUpdateOnClose = async () => {
    if (!isTauri() || !update) return;
    setShowModal(false);
    setIsDownloading(true);
    try {
      // Download silently in the background now; install happens on window close
      await update.download();
      setInstallOnClose(true);
    } catch (err) {
      console.error('Background download failed:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  // Option 3: Skip (Not Recommended)
  const handleSkip = () => {
    if (!update) return;
    localStorage.setItem('skipped_update_version', update.version);
    setShowModal(false);
  };

  return {
    update,             // Truthy whenever an update exists (drives the green "1" badge)
    showModal,          // Controls the 3-option popup
    isDownloading,
    installOnClose,
    handleUpdateNow,
    handleUpdateOnClose,
    handleSkip,
  };
}
