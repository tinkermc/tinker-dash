import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getPlatform } from "../lib/platform";

/**
 * Custom window controls for Linux.
 *
 * The decorum plugin's Linux controls rely on system icon themes and dconf,
 * which makes them render inconsistently across desktop environments. We draw
 * our own controls with the same markup/CSS as the Windows decorum buttons so
 * the titlebar stays consistent across platforms.
 */
export function LinuxWindowControls() {
  const isLinux = getPlatform() === "linux";
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isLinux) return;

    const appWindow = getCurrentWindow();
    let active = true;
    let unlisten: (() => void) | undefined;

    const syncMaximized = async () => {
      try {
        const maximized = await appWindow.isMaximized();
        if (active) setIsMaximized(maximized);
      } catch {
        // Ignore; the window state will sync on the next resize event.
      }
    };

    syncMaximized();
    appWindow
      .onResized(syncMaximized)
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});

    return () => {
      active = false;
      unlisten?.();
    };
  }, [isLinux]);

  if (!isLinux) return null;

  const appWindow = getCurrentWindow();

  return (
    <div data-tauri-decorum-tb>
      <button
        id="decorum-tb-minimize"
        className="decorum-tb-btn"
        type="button"
        aria-label="Minimize"
        title="Minimize"
        onClick={() => {
          void appWindow.minimize();
        }}
      />
      <button
        id="decorum-tb-maximize"
        className="decorum-tb-btn"
        type="button"
        aria-label={isMaximized ? "Restore" : "Maximize"}
        title={isMaximized ? "Restore" : "Maximize"}
        onClick={() => {
          void appWindow.toggleMaximize();
        }}
      />
      <button
        id="decorum-tb-close"
        className="decorum-tb-btn"
        type="button"
        aria-label="Close"
        title="Close"
        onClick={() => {
          void appWindow.close();
        }}
      />
    </div>
  );
}
