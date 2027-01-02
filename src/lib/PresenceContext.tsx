// Live cursor presence for users on the same Agent and selected server.
// The Agent relays all cursor positions; Dash never talks to another Dash.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Code, ConnectError } from "@connectrpc/connect";
import type { Cursor } from "../gen/tinker/v1/presence_pb";
import { authClient } from "../assets/auth";
import { useAgent } from "./AgentContext";
import { readPref, writePref } from "./prefs";

export type RemoteCursor = {
  clientId: string;
  username: string;
  color: string;
  master: boolean;
  serverId: string;
  x: number;
  y: number;
  activity: string;
  page: string;
  image: string;
  updatedAtMs: number;
};

type PresenceState = {
  cursors: RemoteCursor[];
  localEnabled: boolean;
  setLocalEnabled: (enabled: boolean) => void;
  // null until the Agent answers; false when live cursors are disabled on the Agent
  agentEnabled: boolean | null;
  setActivity: (activity: string) => void;
};

const LOCAL_ENABLED_KEY = "tinker.liveCursors";
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PresenceContext = createContext<PresenceState | null>(null);

function newClientId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to a simple random id
  }
  return `dash-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function toRemoteCursor(c: Cursor): RemoteCursor {
  return {
    clientId: c.clientId,
    username: c.username,
    color: c.color,
    master: c.master,
    serverId: c.serverId,
    x: c.x,
    y: c.y,
    activity: c.activity,
    page: c.page,
    image: c.image,
    updatedAtMs: Number(c.updatedAtMs),
  };
}

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { clients, status, selectedServer, can, principal } = useAgent();
  const { data: session } = authClient.useSession();
  const [clientId] = useState(newClientId);
  const [cursors, setCursors] = useState<RemoteCursor[]>([]);
  const [agentEnabled, setAgentEnabled] = useState<boolean | null>(null);
  const [localEnabled, setLocalEnabledState] = useState<boolean>(() =>
    readPref<boolean>(LOCAL_ENABLED_KEY, true),
  );
  const [activity, setActivityState] = useState("Connection");
  const activityRef = useRef(activity);
  const profileImage = session?.user?.image ?? "";
  const profileImageRef = useRef(profileImage);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const latestPos = useRef<{ x: number; y: number } | null>(null);
  const sendLatest = useRef<() => void>(() => {});

  const setLocalEnabled = useCallback((enabled: boolean) => {
    setLocalEnabledState(enabled);
    writePref(LOCAL_ENABLED_KEY, enabled);
  }, []);

  const setActivity = useCallback((next: string) => {
    setActivityState(next);
  }, []);

  const online = clients !== null && status === "connected";
  const canSee = can("servers.view") && !principal?.mustChangePassword;
  const serverId = selectedServer?.id ?? null;
  const active = online && canSee && localEnabled && Boolean(serverId);

  // Open one long-lived stream per selected server. The Agent sends a fresh
  // snapshot whenever another user moves, leaves, or changes the setting.
  useEffect(() => {
    if (!active || !clients || !serverId) {
      setCursors([]);
      setAgentEnabled(null);
      return;
    }
    let cancelled = false;
    const abort = new AbortController();
    setCursors([]);
    setAgentEnabled(null);
    (async () => {
      while (!cancelled) {
        try {
          for await (const msg of clients.presence.watchCursors(
            { serverId, clientId },
            { signal: abort.signal },
          )) {
            if (cancelled) return;
            setAgentEnabled(msg.enabled);
            setCursors(msg.enabled ? msg.cursors.map(toRemoteCursor) : []);
          }
        } catch (err) {
          if (cancelled) return;
          if (ConnectError.from(err).code === Code.Unimplemented) {
            setAgentEnabled(false);
            return;
          }
        }
        if (cancelled) return;
        await sleep(3000);
      }
    })();
    return () => {
      cancelled = true;
      abort.abort();
    };
  }, [active, clients, serverId, clientId]);

  // Send this window's pointer position through the Agent, throttled to ~30 Hz.
  // Positions are normalized to the page content wrapper (not the viewport) so
  // they stay anchored to the content when either side scrolls.
  useEffect(() => {
    if (!active || !clients || !serverId || agentEnabled !== true) {
      sendLatest.current = () => {};
      return;
    }
    const c = clients;
    let timer: number | null = null;
    let typingTimer: number | null = null;
    let typingUntil = 0;
    let pending: {
      x: number;
      y: number;
      activity: string;
      page: string;
      image: string;
    } | null = null;
    let sending = false;
    let disposed = false;

    const currentActivity = () =>
      performance.now() < typingUntil ? "typing…" : activityRef.current;

    const flush = () => {
      timer = null;
      if (disposed || sending || !pending) return;
      const next = pending;
      pending = null;
      sending = true;
      c.presence
        .updateCursor({
          serverId,
          clientId,
          x: next.x,
          y: next.y,
          activity: next.activity,
          page: next.page,
          image: next.image,
        })
        .catch(() => {
          // Stream snapshots carry the setting state; a dropped position will
          // simply be replaced by the next move.
        })
        .finally(() => {
          sending = false;
          if (!disposed && pending) queue();
        });
    };

    const schedule = () => {
      if (disposed || timer !== null) return;
      timer = window.setTimeout(flush, 33);
    };

    const queue = () => {
      if (!latestPos.current) return;
      pending = {
        x: latestPos.current.x,
        y: latestPos.current.y,
        activity: currentActivity(),
        page: activityRef.current,
        image: profileImageRef.current,
      };
      schedule();
    };

    const pageContent = document.getElementById("page-content");
    const scroller = document.getElementById("app-content");

    const recompute = () => {
      const point = lastPointer.current;
      if (!point) return;
      let x: number;
      let y: number;
      if (pageContent) {
        const rect = pageContent.getBoundingClientRect();
        const width = pageContent.offsetWidth || rect.width || 1;
        const height = pageContent.offsetHeight || rect.height || 1;
        x = (point.x - rect.left) / width;
        y = (point.y - rect.top) / height;
      } else {
        const width = window.innerWidth || 1;
        const height = window.innerHeight || 1;
        x = point.x / width;
        y = point.y / height;
      }
      latestPos.current = {
        x: Math.min(1, Math.max(0, x)),
        y: Math.min(1, Math.max(0, y)),
      };
      queue();
    };

    const onInput = () => {
      typingUntil = performance.now() + 1600;
      queue();
      if (typingTimer !== null) window.clearTimeout(typingTimer);
      typingTimer = window.setTimeout(() => {
        typingTimer = null;
        queue();
      }, 1600);
    };

    const onPointerMove = (event: PointerEvent) => {
      lastPointer.current = { x: event.clientX, y: event.clientY };
      recompute();
    };

    const onScrollOrResize = () => recompute();

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("input", onInput, { capture: true, passive: true });
    window.addEventListener("resize", onScrollOrResize);
    scroller?.addEventListener("scroll", onScrollOrResize, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onScrollOrResize) : null;
    if (pageContent) observer?.observe(pageContent);
    if (scroller) observer?.observe(scroller);
    recompute();
    sendLatest.current = recompute;
    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("input", onInput, { capture: true });
      window.removeEventListener("resize", onScrollOrResize);
      scroller?.removeEventListener("scroll", onScrollOrResize);
      observer?.disconnect();
      if (timer !== null) window.clearTimeout(timer);
      if (typingTimer !== null) window.clearTimeout(typingTimer);
      pending = null;
      sendLatest.current = () => {};
    };
  }, [active, clients, serverId, clientId, agentEnabled]);

  useEffect(() => {
    activityRef.current = activity;
    sendLatest.current();
  }, [activity]);

  useEffect(() => {
    profileImageRef.current = profileImage;
    sendLatest.current();
  }, [profileImage]);

  return (
    <PresenceContext.Provider
      value={{ cursors, localEnabled, setLocalEnabled, agentEnabled, setActivity }}
    >
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence(): PresenceState {
  const state = useContext(PresenceContext);
  if (!state) throw new Error("usePresence() must be used inside <PresenceProvider>");
  return state;
}
