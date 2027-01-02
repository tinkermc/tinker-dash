// Draws other signed-in users' pointers over the whole Dash window.
import { createPortal } from "react-dom";
import { usePresence, type RemoteCursor } from "../lib/PresenceContext";

const colorHex: Record<string, string> = {
  gray: "#6b7280",
  blue: "#3b82f6",
  green: "#10b981",
  amber: "#d97706",
  red: "#ef4444",
  purple: "#8b5cf6",
};

function CursorMarker({ cursor }: { cursor: RemoteCursor }) {
  const color = colorHex[cursor.color] ?? colorHex.blue;
  const left = `${Math.min(100, Math.max(0, cursor.x * 100))}%`;
  const top = `${Math.min(100, Math.max(0, cursor.y * 100))}%`;
  return (
    <div
      className="absolute flex items-start"
      style={{
        left,
        top,
        transition: "left 70ms linear, top 70ms linear",
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
        <path
          d="M4.5 2.5 20 11.2l-6.8 1.7-2.9 6.6L4.5 2.5Z"
          fill={color}
          stroke="#0b0d10"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <div
        className="ml-[-2px] mt-[14px] max-w-[240px] truncate rounded-[8px] px-2 py-1 font-['Inter'] text-[12px] font-[600] leading-[16px] text-white shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
        style={{ backgroundColor: color }}
      >
        {cursor.username || "User"}
        {cursor.activity ? (
          <span className="ml-1 font-[400] text-white/80">{cursor.activity}</span>
        ) : null}
      </div>
    </div>
  );
}

export function LiveCursors() {
  const { cursors, localEnabled, agentEnabled } = usePresence();
  if (!localEnabled || agentEnabled !== true || cursors.length === 0) return null;
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none"
    >
      {cursors.map((cursor) => (
        <CursorMarker key={cursor.clientId} cursor={cursor} />
      ))}
    </div>,
    document.body,
  );
}
