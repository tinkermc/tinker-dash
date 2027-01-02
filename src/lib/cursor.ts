// Shared helpers for drawing remote cursors and their fallback avatars.
import type { RemoteCursor } from "./PresenceContext";

const CURSOR_COLOR_HEX: Record<string, string> = {
  gray: "#6b7280",
  blue: "#3b82f6",
  green: "#10b981",
  amber: "#d97706",
  red: "#ef4444",
  purple: "#8b5cf6",
};

export function cursorColorHex(color: string): string {
  return CURSOR_COLOR_HEX[color] ?? CURSOR_COLOR_HEX.blue;
}

export function cursorInitial(username: string): string {
  const trimmed = username.trim();
  return (trimmed ? Array.from(trimmed)[0] : "?").toUpperCase();
}

// Older Agents don't send the page field, so fall back to the page-shaped
// activity label when one is available.
export function cursorPage(cursor: Pick<RemoteCursor, "page" | "activity">): string {
  const page = cursor.page.trim();
  if (page) return page;
  const activity = cursor.activity.trim();
  if (!activity || activity.startsWith("typing")) return "";
  return activity;
}
