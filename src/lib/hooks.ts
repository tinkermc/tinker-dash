// Ready-made hooks for pages. Each one handles loading, live updates and
// cleanup, so pages only have to show the data.
import { useCallback, useEffect, useState } from "react";
import type { WatchHostStatsResponse } from "../gen/tinker/v1/agent_pb";
import type { Server, ServerStats } from "../gen/tinker/v1/server_pb";
import { useAgent } from "./AgentContext";
import { errorMessage } from "./agent";
import { useServerConsole } from "./ConsoleContext";
import { serverStatus } from "./status";

// The selected server, its status pill, and its live console.
// The real Subframe pages use this. (useServers/useConsole below are the
// simpler hooks the Agent test page uses.)
export function useSelectedServer() {
  const { selectedServer, pending } = useAgent();
  const console = useServerConsole();
  const status = serverStatus(selectedServer, selectedServer ? pending[selectedServer.id] : undefined, console.state);
  return { server: selectedServer, status, console };
}

// The current time, updated every `everyMs`, for "3m ago" style labels.
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

// The list of servers. Call refresh() after creating/importing/starting one.
export function useServers() {
  const { clients } = useAgent();
  const [servers, setServers] = useState<Server[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!clients) return;
    try {
      const res = await clients.servers.listServers({});
      setServers(res.servers);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [clients]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { servers, error, refresh };
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Live CPU, RAM, disk and uptime of the server PC, updated every second.
export function useHostStats() {
  const { clients, status, can } = useAgent();
  const [stats, setStats] = useState<WatchHostStatsResponse | null>(null);
  const allowed = can("host.stats.view");
  const online = clients !== null && status === "connected";

  useEffect(() => {
    setStats(null);
    if (!clients || !online || !allowed) return;
    let cancelled = false;
    const stop = new AbortController();
    (async () => {
      while (!cancelled) {
        try {
          for await (const s of clients.agent.watchHostStats({}, { signal: stop.signal })) {
            if (cancelled) return;
            setStats(s);
          }
        } catch {
          // stream ended: page closed, permission changed, or Agent went away
        }
        if (cancelled) return;
        await sleep(3000);
      }
    })();
    return () => {
      cancelled = true;
      stop.abort();
    };
  }, [clients, online, allowed]);

  return stats;
}

// Live per-server process stats (CPU, memory, storage and disk). Streams while
// the server is selected and the user has the View server stats permission.
export function useServerStats(serverId: string | null) {
  const { clients, status, can } = useAgent();
  const [stats, setStats] = useState<ServerStats | null>(null);
  const allowed = can("servers.stats.view");
  const online = clients !== null && status === "connected";

  useEffect(() => {
    setStats(null);
    if (!clients || !online || !allowed || !serverId) return;
    let cancelled = false;
    const stop = new AbortController();
    let hasStats = false;
    // Fetch one quick snapshot while the live stream warms up its CPU sample.
    void clients.servers
      .getServerStats({ serverId })
      .then((res) => {
        if (cancelled || hasStats || !res.stats) return;
        hasStats = true;
        setStats(res.stats);
      })
      .catch(() => {
        // the live stream handles errors and retries
      });
    (async () => {
      while (!cancelled) {
        try {
          for await (const msg of clients.servers.watchServerStats(
            { serverId, intervalMs: 1000 },
            { signal: stop.signal },
          )) {
            if (cancelled) return;
            if (msg.stats) {
              hasStats = true;
              setStats(msg.stats);
            }
          }
        } catch {
          // stream ended: page closed, server switched, or Agent went away
        }
        if (cancelled) return;
        await sleep(3000);
      }
    })();
    return () => {
      cancelled = true;
      stop.abort();
    };
  }, [clients, online, allowed, serverId]);

  const rescanStorage = useCallback(async () => {
    if (!clients || !serverId) throw new Error("No server selected.");
    if (!can("servers.storage.rewalk")) throw new Error("Your role needs the Rescan storage permission.");
    const res = await clients.servers.rewalkServerStorage({ serverId });
    setStats((old) => (old ? { ...old, storageUsedBytes: res.storageUsedBytes } : old));
    return res.storageUsedBytes;
  }, [clients, serverId, can]);

  return { stats, rescanStorage };
}

// Live console lines for one server (keeps the last 1000).
export function useConsole(serverId: string | null) {
  const { clients } = useAgent();
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    setLines([]);
    if (!clients || !serverId) return;
    const stop = new AbortController();
    (async () => {
      try {
        for await (const msg of clients.servers.watchConsole({ serverId }, { signal: stop.signal })) {
          setLines((old) => [...old.slice(-999), msg.line]);
        }
      } catch {
        // stream ended
      }
    })();
    return () => stop.abort();
  }, [clients, serverId]);

  return lines;
}