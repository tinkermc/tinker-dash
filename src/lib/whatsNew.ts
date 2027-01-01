// Release notes are saved when an update is installed, then shown once the app
// launches on the new version. This keeps "What's new" out of the pre-update
// prompt and shows it after the update actually finishes.
import { readPref, writePref } from "./prefs";

export type PendingWhatsNew = {
  version: string;
  notes: string;
};

const PENDING_WHATS_NEW_KEY = "tinker.pendingWhatsNew";

export function queueWhatsNew(version: string, notes?: string | null) {
  const text = notes?.trim();
  if (!version || !text) return;
  writePref<PendingWhatsNew | null>(PENDING_WHATS_NEW_KEY, { version, notes: text });
}

export function readPendingWhatsNew(): PendingWhatsNew | null {
  const pending = readPref<PendingWhatsNew | null>(PENDING_WHATS_NEW_KEY, null);
  if (!pending || !pending.version || !pending.notes?.trim()) return null;
  return pending;
}

export function clearPendingWhatsNew() {
  writePref<PendingWhatsNew | null>(PENDING_WHATS_NEW_KEY, null);
}
