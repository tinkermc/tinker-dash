// Tauri's OS plugin reads globals that only exist inside the desktop app.
// The site demo runs the same UI in a normal browser, where reporting "web"
// keeps native-only layout (window-control spacing) off.
import { isTauri } from "@tauri-apps/api/core";
import { platform as tauriPlatform } from "@tauri-apps/plugin-os";

export function getPlatform(): string {
  if (!isTauri()) return "web";
  try {
    return tauriPlatform();
  } catch {
    return "web";
  }
}
