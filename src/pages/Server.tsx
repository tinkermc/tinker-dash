import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ConsoleServerHeader } from "@/ui/components/ConsoleServerHeader";
import { InputField } from "@/ui/components/InputField";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SectionCard } from "@/ui/components/SectionCard";
import { SelectField } from "@/ui/components/SelectField";
import { SettingRow } from "@/ui/components/SettingRow";
import { StatCard } from "@/ui/components/StatCard";
import { StatusPill } from "@/ui/components/StatusPill";
import { Switch } from "@/ui/components/Switch";
import { TabBar } from "@/ui/components/TabBar";
import OutlineLabel from "@/ui/icons/OutlineLabel";
import RoundAdd from "@/ui/icons/RoundAdd";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundFolderZip from "@/ui/icons/RoundFolderZip";
import RoundImage from "@/ui/icons/RoundImage";
import RoundManageAccounts from "@/ui/icons/RoundManageAccounts";
import RoundMemory from "@/ui/icons/RoundMemory";
import RoundPeople from "@/ui/icons/RoundPeople";
import RoundPlayArrow from "@/ui/icons/RoundPlayArrow";
import RoundRefresh from "@/ui/icons/RoundRefresh";
import RoundSettingsEthernet from "@/ui/icons/RoundSettingsEthernet";
import RoundShortText from "@/ui/icons/RoundShortText";
import RoundStop from "@/ui/icons/RoundStop";
import RoundTimer from "@/ui/icons/RoundTimer";
import RoundUpload from "@/ui/icons/RoundUpload";
import TopSpeed20Filled from "@/ui/icons/TopSpeed20Filled";
import Versions from "@/ui/icons/Versions";
import { ConnectedHeader } from "../components/ConnectedHeader";
import { inputClass, previewClass, textareaClass } from "../components/fields";
import { ServerGate, SoonBadge } from "../components/PageStates";
import { usePrompt } from "../components/PromptDialog";
import { ServerType, type ServerConfig } from "../gen/tinker/v1/server_pb";
import { useAgent } from "../lib/AgentContext";
import { DEFAULT_SERVER_ICON, errorMessage, serverTypeLabel } from "../lib/agent";
import { useHostStats, useNow, useSelectedServer, useServerStats } from "../lib/hooks";
import { formatDuration, formatGB } from "../lib/minecraft";
import { notify } from "../lib/notify";
import { useUi } from "../lib/UiContext";
import type { PageProps } from "./types";

type EditableKey =
  | "name"
  | "motd"
  | "difficulty"
  | "gamemode"
  | "maxPlayers"
  | "viewDistance"
  | "pvp"
  | "whitelist"
  | "onlineMode"
  | "allowFlight"
  | "memoryMb"
  | "port";
type ConfigPatch = Partial<Pick<ServerConfig, EditableKey>>;
type ToggleKey = "pvp" | "whitelist" | "onlineMode" | "allowFlight";

const SOFTWARE_OPTIONS = [
  { value: "vanilla", label: "Vanilla", type: ServerType.VANILLA },
  { value: "paper", label: "Paper", type: ServerType.PAPER },
  { value: "fabric", label: "Fabric", type: ServerType.FABRIC },
  { value: "neoforge", label: "NeoForge", type: ServerType.NEOFORGE },
] as const;

function softwareTypeKeyOf(type: ServerType | undefined): string {
  switch (type) {
    case ServerType.VANILLA:
      return "vanilla";
    case ServerType.PAPER:
      return "paper";
    case ServerType.FABRIC:
      return "fabric";
    case ServerType.NEOFORGE:
      return "neoforge";
    default:
      return "other";
  }
}

function softwareTypeFromKey(key: string): ServerType {
  switch (key) {
    case "vanilla":
      return ServerType.VANILLA;
    case "paper":
      return ServerType.PAPER;
    case "fabric":
      return ServerType.FABRIC;
    case "neoforge":
      return ServerType.NEOFORGE;
    default:
      return ServerType.OTHER;
  }
}

function memoryGbFromMb(mb: number): string {
  return String(Math.round((mb / 1024) * 10) / 10);
}

// Minecraft only accepts a 64x64 PNG server icon. Center-crop and resize
// whatever the user picks so it works without a separate image editor.
async function resizeIconToPng(file: File): Promise<Uint8Array> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 10 * 1024 * 1024) throw new Error("That image is larger than 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That image couldn't be read."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image resizing isn't available on this computer.");
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size) throw new Error("That image is empty.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      (image.naturalWidth - size) / 2,
      (image.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      64,
      64,
    );
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Couldn't convert that image to PNG."))),
        "image/png",
      );
    });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Server({ onNavigate }: PageProps) {
  const { clients, pending, startServer, stopServer, restartServer, info, can, refreshServers } = useAgent();
  const { server, status, console: live } = useSelectedServer();
  const { openCreateServer, openImportServer } = useUi();
  const stats = useHostStats();
  const { stats: serverStats, rescanStorage } = useServerStats(server?.id ?? null);
  const now = useNow(10_000);
  const [prompt, ask] = usePrompt();
  const [rescanBusy, setRescanBusy] = useState(false);

  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [iconBytes, setIconBytes] = useState<Uint8Array | null>(null);
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [iconBusy, setIconBusy] = useState(false);
  const [softwareBusy, setSoftwareBusy] = useState(false);
  const [perfBusy, setPerfBusy] = useState(false);
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  const [nameInput, setNameInput] = useState(server?.name ?? "");
  const [motdInput, setMotdInput] = useState("");
  const [difficulty, setDifficulty] = useState("easy");
  const [gamemode, setGamemode] = useState("survival");
  const [maxPlayersInput, setMaxPlayersInput] = useState("");
  const [viewDistanceInput, setViewDistanceInput] = useState("");
  const [pvp, setPvp] = useState(true);
  const [whitelist, setWhitelist] = useState(false);
  const [onlineMode, setOnlineMode] = useState(true);
  const [allowFlight, setAllowFlight] = useState(false);
  const [memoryInput, setMemoryInput] = useState(server ? memoryGbFromMb(server.memoryMb) : "");
  const [portInput, setPortInput] = useState(server ? String(server.port) : "");
  const [softwareType, setSoftwareType] = useState(softwareTypeKeyOf(server?.type));
  const [softwareVersion, setSoftwareVersion] = useState(server?.version ?? "");

  const running = server?.running ?? false;
  const action = server ? pending[server.id] : undefined;
  const busy = action !== undefined;
  const online = Object.values(live.state.players).filter((p) => p.online);
  const maxPlayers = live.state.maxPlayers ?? config?.maxPlayers ?? null;
  const hostTotalGb = stats ? formatGB(stats.memTotalBytes) : null;
  const canManage = can("servers.manage");
  const canDelete = can("servers.delete");
  const canViewServerStats = can("servers.stats.view");
  const canManageTitle = canManage ? undefined : "Your role needs the Manage server settings permission";
  const serverStatsTitle = canViewServerStats
    ? "This Minecraft server's Java process."
    : "Your role needs the View server stats permission.";
  const currentSoftwareKey = softwareTypeKeyOf(server?.type);
  const softwareChanged =
    softwareType !== currentSoftwareKey || softwareVersion.trim() !== (server?.version ?? "");
  const softwareChoiceValid = softwareType !== "other";
  const serverIcon = iconUrl ?? DEFAULT_SERVER_ICON;

  function syncFromConfig(cfg: ServerConfig) {
    setConfig(cfg);
    setNameInput(cfg.name);
    setMotdInput(cfg.motd);
    setDifficulty(cfg.difficulty || "easy");
    setGamemode(cfg.gamemode || "survival");
    setMaxPlayersInput(String(cfg.maxPlayers));
    setViewDistanceInput(String(cfg.viewDistance));
    setPvp(cfg.pvp);
    setWhitelist(cfg.whitelist);
    setOnlineMode(cfg.onlineMode);
    setAllowFlight(cfg.allowFlight);
    setMemoryInput(memoryGbFromMb(cfg.memoryMb));
    setPortInput(String(cfg.port));
  }

  async function savePatch(patch: ConfigPatch): Promise<ServerConfig | null> {
    if (!clients || !server || !canManage) return null;
    const res = await clients.servers.updateServerConfig({ serverId: server.id, ...patch });
    if (res.config) setConfig(res.config);
    return res.config ?? null;
  }

  // Load the config whenever the selected server or connection changes.
  useEffect(() => {
    let cancelled = false;
    setConfig(null);
    setIconBytes(null);
    if (!clients || !server) return;
    setNameInput(server.name);
    setMotdInput("");
    setDifficulty("easy");
    setGamemode("survival");
    setMaxPlayersInput("");
    setViewDistanceInput("");
    setPvp(true);
    setWhitelist(false);
    setOnlineMode(true);
    setAllowFlight(false);
    setMemoryInput(memoryGbFromMb(server.memoryMb));
    setPortInput(String(server.port));
    const id = server.id;
    (async () => {
      try {
        const res = await clients.servers.getServerConfig({ serverId: id });
        if (cancelled) return;
        if (res.config) syncFromConfig(res.config);
        setIconBytes(res.icon && res.icon.length > 0 ? res.icon : null);
      } catch (err) {
        if (!cancelled) notify.error("Couldn't load server settings", errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clients, server?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- reload on server/connection change

  // Keep the software picker in sync when the server changes or is updated.
  useEffect(() => {
    setSoftwareType(softwareTypeKeyOf(server?.type));
    setSoftwareVersion(server?.version ?? "");
  }, [server?.id, server?.type, server?.version]);

  // Turn the icon bytes into a displayable blob URL.
  useEffect(() => {
    if (!iconBytes || iconBytes.length === 0) {
      setIconUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([new Uint8Array(iconBytes)], { type: "image/png" }));
    setIconUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [iconBytes]);

  async function onRescanStorage() {
    if (!server || rescanBusy || !can("servers.storage.rewalk")) return;
    setRescanBusy(true);
    try {
      const size = await rescanStorage();
      notify.success("Storage rescanned", `${server.name} uses ${formatGB(size)} GB.`);
    } catch (err) {
      notify.error("Couldn't rescan storage", errorMessage(err));
    } finally {
      setRescanBusy(false);
    }
  }

  // ---- Identity & gameplay edits -------------------------------------------

  async function saveName() {
    if (!config || !clients || !server || !canManage) return;
    const next = nameInput.trim();
    if (next === config.name) {
      setNameInput(config.name);
      return;
    }
    if (!next || next.length > 64) {
      setNameInput(config.name);
      notify.error("Couldn't update server label", "Use 1 to 64 characters.");
      return;
    }
    try {
      const updated = await savePatch({ name: next });
      if (updated) setNameInput(updated.name);
      notify.success("Server label updated", `Now shown as ${updated?.name ?? next} inside Tinker.`);
      void refreshServers();
    } catch (err) {
      setNameInput(config.name);
      notify.error("Couldn't update server label", errorMessage(err));
    }
  }

  async function saveMotd() {
    if (!config || !clients || !server || !canManage) return;
    if (motdInput === config.motd) return;
    try {
      const updated = await savePatch({ motd: motdInput });
      if (updated) setMotdInput(updated.motd);
      notify.success("MOTD updated", "Players will see the new message after the next restart.");
    } catch (err) {
      setMotdInput(config.motd);
      notify.error("Couldn't update MOTD", errorMessage(err));
    }
  }

  async function changeDifficulty(next: string) {
    if (!config || !canManage) return;
    const previous = config.difficulty || "easy";
    setDifficulty(next);
    try {
      await savePatch({ difficulty: next });
      notify.success("Difficulty updated", `Set to ${next}.`);
    } catch (err) {
      setDifficulty(previous);
      notify.error("Couldn't change difficulty", errorMessage(err));
    }
  }

  async function changeGamemode(next: string) {
    if (!config || !canManage) return;
    const previous = config.gamemode || "survival";
    setGamemode(next);
    try {
      await savePatch({ gamemode: next });
      notify.success("Gamemode updated", `Set to ${next}.`);
    } catch (err) {
      setGamemode(previous);
      notify.error("Couldn't change gamemode", errorMessage(err));
    }
  }

  async function saveMaxPlayers() {
    if (!config || !canManage) return;
    const value = Number(maxPlayersInput);
    if (!Number.isInteger(value) || value < 1 || value > 1000) {
      setMaxPlayersInput(String(config.maxPlayers));
      notify.error("Couldn't update max players", "Use a whole number from 1 to 1000.");
      return;
    }
    if (value === config.maxPlayers) {
      setMaxPlayersInput(String(value));
      return;
    }
    try {
      const updated = await savePatch({ maxPlayers: value });
      if (updated) setMaxPlayersInput(String(updated.maxPlayers));
      notify.success("Max players updated", `Up to ${value} players can join.`);
    } catch (err) {
      setMaxPlayersInput(String(config.maxPlayers));
      notify.error("Couldn't update max players", errorMessage(err));
    }
  }

  async function saveViewDistance() {
    if (!config || !canManage) return;
    const value = Number(viewDistanceInput);
    if (!Number.isInteger(value) || value < 3 || value > 32) {
      setViewDistanceInput(String(config.viewDistance));
      notify.error("Couldn't update view distance", "Use a whole number from 3 to 32 chunks.");
      return;
    }
    if (value === config.viewDistance) {
      setViewDistanceInput(String(value));
      return;
    }
    try {
      const updated = await savePatch({ viewDistance: value });
      if (updated) setViewDistanceInput(String(updated.viewDistance));
      notify.success("View distance updated", `Set to ${value} chunks.`);
    } catch (err) {
      setViewDistanceInput(String(config.viewDistance));
      notify.error("Couldn't update view distance", errorMessage(err));
    }
  }

  function setToggleState(key: ToggleKey, value: boolean) {
    switch (key) {
      case "pvp":
        setPvp(value);
        break;
      case "whitelist":
        setWhitelist(value);
        break;
      case "onlineMode":
        setOnlineMode(value);
        break;
      case "allowFlight":
        setAllowFlight(value);
        break;
    }
  }

  async function changeToggle(key: ToggleKey, value: boolean, label: string) {
    if (!config || !canManage) return;
    const previous = config[key];
    setToggleState(key, value);
    try {
      await savePatch({ [key]: value } as ConfigPatch);
      notify.success(`${label} ${value ? "enabled" : "disabled"}`);
    } catch (err) {
      setToggleState(key, previous);
      notify.error(`Couldn't change ${label.toLowerCase()}`, errorMessage(err));
    }
  }

  async function saveMemory() {
    if (!config || !server || !canManage) return;
    const gb = Number(memoryInput);
    const maxGb = hostTotalGb ? Math.max(1, Math.floor(Number(hostTotalGb))) : null;
    if (!Number.isInteger(gb) || gb < 1 || (maxGb !== null && gb > maxGb)) {
      setMemoryInput(memoryGbFromMb(config.memoryMb));
      notify.error(
        "Couldn't update max memory",
        maxGb !== null ? `Use a whole number from 1 to ${maxGb} GB.` : "Use a whole number of at least 1 GB.",
      );
      return;
    }
    const memoryMb = gb * 1024;
    if (memoryMb === config.memoryMb) {
      setMemoryInput(memoryGbFromMb(memoryMb));
      return;
    }
    try {
      const updated = await savePatch({ memoryMb });
      if (updated) setMemoryInput(memoryGbFromMb(updated.memoryMb));
      notify.success(
        "Max memory updated",
        `${server.name} will use up to ${gb} GB (${memoryMb} MB) after the next restart.`,
      );
      void refreshServers();
    } catch (err) {
      setMemoryInput(memoryGbFromMb(config.memoryMb));
      notify.error("Couldn't update max memory", errorMessage(err));
    }
  }

  async function savePort() {
    if (!config || !server || !canManage) return;
    const value = Number(portInput);
    if (!Number.isInteger(value) || value < 1024 || value > 65535) {
      setPortInput(String(config.port));
      notify.error("Couldn't update port", "Use a whole number from 1024 to 65535.");
      return;
    }
    if (value === config.port) {
      setPortInput(String(value));
      return;
    }
    try {
      const updated = await savePatch({ port: value });
      if (updated) setPortInput(String(updated.port));
      notify.success("Port updated", `${server.name} will use port ${value} after the next restart.`);
      void refreshServers();
    } catch (err) {
      setPortInput(String(config.port));
      notify.error("Couldn't update port", errorMessage(err));
    }
  }

  // ---- Icon -----------------------------------------------------------------

  async function onIconSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !clients || !server || !canManage) return;
    setIconBusy(true);
    try {
      const bytes = await resizeIconToPng(file);
      await clients.servers.setServerIcon({ serverId: server.id, data: bytes });
      setIconBytes(bytes);
      setConfig((old) => (old ? { ...old, hasIcon: true } : old));
      notify.success("Server icon updated", "It will show on the server's multiplayer list after a restart.");
    } catch (err) {
      notify.error("Couldn't update server icon", errorMessage(err));
    } finally {
      setIconBusy(false);
    }
  }

  async function removeIcon() {
    if (!clients || !server || !canManage || iconBusy) return;
    setIconBusy(true);
    try {
      await clients.servers.deleteServerIcon({ serverId: server.id });
      setIconBytes(null);
      setConfig((old) => (old ? { ...old, hasIcon: false } : old));
      notify.success("Server icon removed");
    } catch (err) {
      notify.error("Couldn't remove server icon", errorMessage(err));
    } finally {
      setIconBusy(false);
    }
  }

  // ---- Software -------------------------------------------------------------

  function changeSoftware() {
    if (!clients || !server || !canManage || running || softwareBusy || !softwareChanged || !softwareChoiceValid) return;
    const nextType = softwareTypeFromKey(softwareType);
    const nextVersion = softwareVersion.trim();
    const typeLabel =
      SOFTWARE_OPTIONS.find((option) => option.value === softwareType)?.label ?? serverTypeLabel(nextType);
    ask({
      title: "Change server software?",
      description: `Download ${typeLabel} ${nextVersion || "latest"} for ${server.name}? Worlds, mods and settings stay, and the new software starts on the next launch.`,
      icon: <RoundRefresh />,
      confirmText: "Change software",
      confirmColor: "gray-warning",
      onConfirm: async () => {
        setSoftwareBusy(true);
        try {
          const res = await clients.servers.changeServerSoftware({
            serverId: server.id,
            type: nextType,
            version: nextVersion,
          });
          const updated = res.server;
          notify.success(
            "Server software updated",
            updated
              ? `${updated.name} is now ${serverTypeLabel(updated.type)} ${updated.version}. Start it when you're ready.`
              : "Start the server when you're ready.",
          );
          await refreshServers();
        } finally {
          setSoftwareBusy(false);
        }
      },
    });
  }

  // ---- Performance ----------------------------------------------------------

  async function onRunPerformanceTest() {
    if (!clients || !server || perfBusy || !canViewServerStats) return;
    setPerfBusy(true);
    try {
      const res = await clients.servers.getServerStats({ serverId: server.id });
      const s = res.stats;
      if (!s) throw new Error("The Agent didn't return any stats.");
      const parts: string[] = [];
      if (s.running) {
        parts.push(
          `CPU ${Math.round(s.cpuPercent)}%`,
          `memory ${formatGB(s.memRssBytes)} / ${formatGB(s.memLimitBytes)} GB`,
        );
      } else {
        parts.push("Server is stopped, so process CPU and memory weren't measured");
      }
      parts.push(
        `storage ${formatGB(s.storageUsedBytes)} GB`,
        `disk ${formatGB(s.diskFreeBytes)} GB free (${s.diskUsedPercent.toFixed(0)}% used)`,
      );
      notify.success("Performance test complete", parts.join(" · "));
    } catch (err) {
      notify.error("Performance test failed", errorMessage(err));
    } finally {
      setPerfBusy(false);
    }
  }

  // ---- Danger zone ----------------------------------------------------------

  function resetSettings() {
    if (!clients || !server || !canManage || running) return;
    ask({
      title: "Reset server settings?",
      description: `Restore server.properties to defaults for ${server.name}? Worlds, mods, name, memory and port stay.`,
      icon: <RoundRefresh />,
      tone: "danger",
      confirmText: "Reset settings",
      confirmColor: "gray-dangerous",
      onConfirm: async () => {
        const res = await clients.servers.resetServerConfig({ serverId: server.id });
        if (res.config) syncFromConfig(res.config);
        notify.success("Server settings reset", "Gameplay settings are back to Minecraft defaults.");
      },
    });
  }

  function deleteServer() {
    if (!clients || !server || !canDelete || running) return;
    const target = server;
    ask({
      title: `Delete ${target.name}?`,
      description: `Removes ${target.name}, its worlds, mods and backups from the server PC. This can't be undone.`,
      icon: <RoundDelete />,
      tone: "danger",
      confirmText: "Delete server",
      confirmColor: "red",
      typeToConfirm: {
        phrase: target.name,
        title: "Type the server name to confirm",
        helper: `Type ${target.name} exactly to delete it.`,
      },
      onConfirm: async () => {
        await clients.servers.deleteServer({ serverId: target.id });
        notify.success(`Deleted ${target.name}`, "Its server folder was removed from the server PC.");
        await refreshServers();
      },
    });
  }

  // Stopping or restarting kicks everyone, so ask first when people are online.
  function guarded(kind: "stop" | "restart") {
    if (!server || busy) return;
    if (kind === "stop" && !can("servers.stop")) return;
    if (kind === "restart" && !(can("servers.stop") && can("servers.start"))) return;
    const run = () => void (kind === "stop" ? stopServer(server.id) : restartServer(server.id));
    if (online.length === 0) {
      run();
      return;
    }
    ask({
      title: kind === "stop" ? `Stop ${server.name}?` : `Restart ${server.name}?`,
      description: `${online.length} player${online.length === 1 ? " is" : "s are"} online and will be disconnected. The world is saved first.`,
      icon: kind === "stop" ? <RoundStop /> : <RoundRefresh />,
      tone: "danger",
      confirmText: kind === "stop" ? "Stop server" : "Restart",
      confirmColor: kind === "stop" ? "red" : "gray-warning",
      typeToConfirm: {
        phrase: server.name,
        title: "Type the server name to confirm",
        helper: `Type ${server.name} exactly to ${kind === "stop" ? "stop" : "restart"} it.`,
      },
      onConfirm: run,
    });
  }

  const coreDisabled = !canManage || !config;

  return (
    <div className="flex w-full flex-col items-start bg-app min-h-full font-['Inter']">
      <PageShell
        className="h-auto w-full flex-none"
        header={<ConnectedHeader />}
        tabs={<TabBar selected="server" onNavigate={onNavigate} />}
        title="Server"
        subtitle={server ? `Control, configure and monitor ${server.name}.` : "Create a server or import one to get started."}
        actions={
          <>
            <PrimaryButton
              icon={<RoundManageAccounts />}
              text="Manage whitelist"
              color="gray"
              size="sm"
              onClick={() => onNavigate("Players")}
            />
            {can("servers.import") ? (
              <PrimaryButton icon={<RoundUpload />} text="Import server" size="sm" onClick={openImportServer} />
            ) : null}
            {can("servers.create") ? (
              <PrimaryButton icon={<RoundAdd />} text="Create server" size="sm" onClick={openCreateServer} />
            ) : null}
          </>
        }
      >
        <ServerGate>
          {server && (
            <>
              <div className="flex w-full flex-col items-start gap-5 rounded-2xl border border-solid border-stroke bg-panel-deep px-6 py-5 mobile:px-4">
                <div className="flex w-full items-center gap-4 mobile:flex-col mobile:items-start">
                  <div className="flex grow shrink-0 basis-0 items-center gap-3">
                    <ConsoleServerHeader
                      image={serverIcon}
                      name={server.name}
                      loader={serverTypeLabel(server.type)}
                      version={server.version || "unknown version"}
                      port={String(server.port)}
                      currentPlayers={running ? String(online.length) : "0"}
                      maxPlayers={maxPlayers !== null ? String(maxPlayers) : "?"}
                    />
                  </div>
                  <StatusPill variant={status.variant} label={status.label} />
                </div>
                <div className="w-full items-start gap-3 grid grid-cols-5 mobile:grid mobile:grid-cols-2">
                  <StatCard
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    icon={<RoundMemory />}
                    label="Server CPU"
                    value={canViewServerStats && running && serverStats ? `${Math.round(serverStats.cpuPercent)}%` : "—"}
                    title={serverStatsTitle}
                  />
                  <StatCard
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    icon={<RoundMemory />}
                    label="Server memory"
                    value={
                      canViewServerStats && running && serverStats
                        ? `${formatGB(serverStats.memRssBytes)} / ${formatGB(serverStats.memLimitBytes)} GB`
                        : "—"
                    }
                    title={
                      canViewServerStats && running && serverStats
                        ? `RSS of the server process vs its memory limit. Virtual memory: ${formatGB(serverStats.memVmsBytes)} GB.`
                        : serverStatsTitle
                    }
                  />
                  <StatCard
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    icon={<RoundFolderZip />}
                    label="Storage"
                    value={canViewServerStats && serverStats ? `${formatGB(serverStats.storageUsedBytes)} GB` : "—"}
                    title={
                      !canViewServerStats
                        ? "Your role needs the View server stats permission."
                        : serverStats
                          ? `Server folder usage. Disk is ${serverStats.diskUsedPercent.toFixed(0)}% full with ${formatGB(serverStats.diskFreeBytes)} GB free.`
                          : undefined
                    }
                  />
                  <StatCard
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    icon={<RoundPeople />}
                    label="Players"
                    value={running ? `${online.length} / ${maxPlayers ?? "?"}` : "—"}
                  />
                  <StatCard
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    icon={<RoundTimer />}
                    label="Uptime"
                    value={running && live.state.startedAt ? formatDuration(now - live.state.startedAt) : "—"}
                  />
                </div>
                <div className="flex w-full flex-wrap items-center gap-2">
                  <PrimaryButton
                    icon={<RoundPlayArrow />}
                    text={action === "starting" ? "Starting…" : "Start"}
                    disabled={running || busy || !can("servers.start")}
                    title={can("servers.start") ? undefined : "Your role needs the Start servers permission"}
                    onClick={() => {
                      if (!running && !busy && can("servers.start")) void startServer(server.id);
                    }}
                  />
                  <PrimaryButton
                    icon={<RoundRefresh />}
                    text={action === "restarting" ? "Restarting…" : "Restart"}
                    color="gray-warning"
                    disabled={!running || busy || !(can("servers.stop") && can("servers.start"))}
                    title={can("servers.stop") && can("servers.start") ? undefined : "Your role needs the Start and Stop servers permissions"}
                    onClick={() => {
                      if (running) guarded("restart");
                    }}
                  />
                  <PrimaryButton
                    icon={<RoundStop />}
                    text={action === "stopping" ? "Stopping…" : "Stop"}
                    color="red"
                    disabled={!running || busy || !can("servers.stop")}
                    title={can("servers.stop") ? undefined : "Your role needs the Stop servers permission"}
                    onClick={() => {
                      if (running) guarded("stop");
                    }}
                  />
                  <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e] pl-2">
                    Stop saves the world and shuts down. If it's stuck after 60s, the Agent force-stops it.
                  </span>
                </div>
              </div>

              <div className="w-full items-start gap-6 grid grid-cols-3 mobile:grid mobile:grid-cols-1">
                <SectionCard title="Identity" description="MOTD is public to anyone with IP.">
                  <div className="flex w-full flex-col items-start gap-4 px-5 py-5 mobile:px-4">
                    <InputField
                      required={true}
                      title="Server label"
                      labelIcon={<OutlineLabel />}
                      helperText="Only shown inside Tinker."
                      input={
                        <input
                          className={inputClass}
                          value={nameInput}
                          type="text"
                          disabled={coreDisabled}
                          title={canManageTitle}
                          onChange={(event) => setNameInput(event.target.value)}
                          onBlur={() => void saveName()}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") event.currentTarget.blur();
                          }}
                        />
                      }
                    />
                    <InputField
                      title="MOTD"
                      labelIcon={<RoundShortText />}
                      helperText="Two lines, up to 59 characters each."
                      input={
                        <textarea
                          className={`h-16 ${textareaClass}`}
                          placeholder="Message of the day"
                          value={motdInput}
                          disabled={coreDisabled}
                          title={canManageTitle}
                          onChange={(event) => setMotdInput(event.target.value)}
                          onBlur={() => void saveMotd()}
                        />
                      }
                    />
                    <InputField
                      title="Icon"
                      labelIcon={<RoundImage />}
                      helperText="64×64 PNG. Tinker crops and resizes your image for you."
                      input={
                        <div className="flex items-center gap-3">
                          <div className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-xl border border-solid border-stroke bg-app">
                            {iconUrl ? (
                              <img className="h-16 w-16 object-contain" src={iconUrl} alt="" />
                            ) : (
                              <RoundImage className="text-[24px] text-[#7a828e]" />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <PrimaryButton
                              icon={<RoundUpload />}
                              text={iconBusy ? "Uploading…" : "Upload icon"}
                              color="gray"
                              size="sm"
                              disabled={!canManage || iconBusy}
                              title={canManageTitle}
                              onClick={() => {
                                if (canManage && !iconBusy) iconInputRef.current?.click();
                              }}
                            />
                            {config?.hasIcon || iconUrl ? (
                              <PrimaryButton
                                icon={<RoundDelete />}
                                text="Remove"
                                color="gray-dangerous"
                                size="sm"
                                disabled={!canManage || iconBusy}
                                title={canManageTitle}
                                onClick={() => {
                                  if (canManage && !iconBusy) void removeIcon();
                                }}
                              />
                            ) : null}
                          </div>
                          <input
                            ref={iconInputRef}
                            className="hidden"
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(event) => void onIconSelected(event)}
                          />
                        </div>
                      }
                    />
                  </div>
                </SectionCard>
                <SectionCard title="Software" description="Changing these requires a restart.">
                  <div className="flex w-full flex-col items-start gap-4 px-5 py-5 mobile:px-4">
                    <SelectField
                      label="Loader"
                      placeholder={serverTypeLabel(server.type)}
                      helperText=""
                      value={softwareType}
                      onValueChange={setSoftwareType}
                      disabled={!canManage || softwareBusy}
                    >
                      <SelectField.Item value="vanilla">Vanilla</SelectField.Item>
                      <SelectField.Item value="paper">Paper (plugins)</SelectField.Item>
                      <SelectField.Item value="fabric">Fabric (mods)</SelectField.Item>
                      <SelectField.Item value="neoforge">NeoForge (mods)</SelectField.Item>
                      {softwareType === "other" ? (
                        <SelectField.Item value="other">Other (imported)</SelectField.Item>
                      ) : null}
                    </SelectField>
                    <InputField
                      title="Minecraft version"
                      labelIcon={<Versions />}
                      helperText="Empty = newest release."
                      input={
                        <input
                          className={inputClass}
                          placeholder="Latest"
                          value={softwareVersion}
                          disabled={!canManage || softwareBusy}
                          title={canManageTitle}
                          onChange={(event) => setSoftwareVersion(event.target.value)}
                        />
                      }
                    />
                    <InputField
                      title="Java runtime"
                      helperText="Detected on the server PC."
                      input={
                        <input
                          className={inputClass}
                          value={config?.javaVersion || "Not detected"}
                          type="text"
                          readOnly
                        />
                      }
                    />
                    <PrimaryButton
                      icon={<RoundRefresh />}
                      text={softwareBusy ? "Changing…" : "Change software"}
                      color="gray-warning"
                      size="sm"
                      disabled={!canManage || running || !softwareChanged || !softwareChoiceValid || softwareBusy}
                      title={
                        !canManage
                          ? "Your role needs the Manage server settings permission"
                          : running
                            ? "Stop the server before changing its software"
                            : !softwareChoiceValid
                              ? "Choose Vanilla, Paper, Fabric or NeoForge first"
                              : !softwareChanged
                                ? "Choose a different loader or version first"
                                : undefined
                      }
                      onClick={changeSoftware}
                    />
                  </div>
                </SectionCard>
                <SectionCard title="Resources & network" description="Memory and the port players connect to.">
                  <div className="flex w-full flex-col items-start gap-4 px-5 py-5 mobile:px-4">
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <PrimaryButton
                        icon={<TopSpeed20Filled />}
                        text={perfBusy ? "Testing…" : "Run Performance Test"}
                        disabled={!canViewServerStats || perfBusy}
                        title={
                          canViewServerStats
                            ? "Measure the server's CPU, memory, storage and disk right now."
                            : "Your role needs the View server stats permission"
                        }
                        onClick={() => void onRunPerformanceTest()}
                      />
                      <PrimaryButton
                        icon={<RoundRefresh />}
                        text={rescanBusy ? "Rescanning…" : "Rescan storage"}
                        color="gray"
                        size="sm"
                        disabled={!can("servers.storage.rewalk") || rescanBusy}
                        title={
                          can("servers.storage.rewalk")
                            ? "Recalculate how much disk space this server folder uses."
                            : "Your role needs the Rescan storage permission"
                        }
                        onClick={() => void onRescanStorage()}
                      />
                    </div>
                    <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                      {canViewServerStats && serverStats
                        ? `${server.name} uses ${formatGB(serverStats.storageUsedBytes)} GB. The disk has ${formatGB(serverStats.diskFreeBytes)} GB free (${serverStats.diskUsedPercent.toFixed(0)}% used).`
                        : "Storage usage isn't available for your role."}
                    </span>
                    <InputField
                      required={true}
                      title="Max memory"
                      labelIcon={<RoundMemory />}
                      helperText={`${hostTotalGb ? `${info?.hostname} has ${hostTotalGb} GB. ` : ""}6–10 GB is plenty for most modpacks. Too much can hurt performance.`}
                      input={
                        <input
                          className={inputClass}
                          value={memoryInput}
                          disabled={coreDisabled}
                          title={canManageTitle}
                          onChange={(event) => setMemoryInput(event.target.value.replace(/\D/g, ""))}
                          onBlur={() => void saveMemory()}
                          type="number"
                          min={1}
                        />
                      }
                      trailing={
                        <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#7a828e]">GB</span>
                      }
                    />
                    <InputField
                      required={true}
                      title="Port"
                      labelIcon={<RoundSettingsEthernet />}
                      helperText="Recommended value is 25565 (Minecraft's default)"
                      input={
                        <input
                          className={inputClass}
                          value={portInput}
                          type="number"
                          disabled={coreDisabled}
                          title={canManageTitle}
                          onChange={(event) => setPortInput(event.target.value.replace(/\D/g, ""))}
                          onBlur={() => void savePort()}
                          min={1024}
                          max={65535}
                        />
                      }
                    />
                  </div>
                </SectionCard>
              </div>

              <SectionCard
                title="Gameplay"
                description="The most-used server.properties settings. Changes apply after the next restart; edit the rest in Files."
              >
                <div className="w-full items-start gap-4 border-b border-solid border-stroke px-5 py-5 grid grid-cols-4 mobile:px-4 mobile:grid mobile:grid-cols-1">
                  <SelectField
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    label="Difficulty"
                    placeholder="—"
                    helperText=""
                    value={difficulty}
                    onValueChange={(value) => void changeDifficulty(value)}
                    disabled={coreDisabled}
                  >
                    <SelectField.Item value="peaceful">Peaceful</SelectField.Item>
                    <SelectField.Item value="easy">Easy</SelectField.Item>
                    <SelectField.Item value="normal">Normal</SelectField.Item>
                    <SelectField.Item value="hard">Hard</SelectField.Item>
                  </SelectField>
                  <SelectField
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    label="Gamemode"
                    placeholder="—"
                    helperText=""
                    value={gamemode}
                    onValueChange={(value) => void changeGamemode(value)}
                    disabled={coreDisabled}
                  >
                    <SelectField.Item value="survival">Survival</SelectField.Item>
                    <SelectField.Item value="creative">Creative</SelectField.Item>
                    <SelectField.Item value="adventure">Adventure</SelectField.Item>
                    <SelectField.Item value="spectator">Spectator</SelectField.Item>
                  </SelectField>
                  <InputField
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    required={true}
                    title="Max players"
                    input={
                      <input
                        className={inputClass}
                        value={maxPlayersInput}
                        placeholder="—"
                        disabled={coreDisabled}
                        title={canManageTitle}
                        onChange={(event) => setMaxPlayersInput(event.target.value.replace(/\D/g, ""))}
                        onBlur={() => void saveMaxPlayers()}
                        type="number"
                        min={1}
                        max={1000}
                      />
                    }
                  />
                  <InputField
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    required={true}
                    title="View distance"
                    input={
                      <input
                        className={inputClass}
                        value={viewDistanceInput}
                        placeholder="—"
                        disabled={coreDisabled}
                        title={canManageTitle}
                        onChange={(event) => setViewDistanceInput(event.target.value.replace(/\D/g, ""))}
                        onBlur={() => void saveViewDistance()}
                        type="number"
                        min={3}
                        max={32}
                      />
                    }
                    trailing={<span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#7a828e]">chunks</span>}
                  />
                </div>
                <div className="w-full items-start grid grid-cols-2 mobile:grid mobile:grid-cols-1">
                  <SettingRow
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    title="PvP"
                    description="Players can damage each other."
                    control={
                      <Switch
                        checked={pvp}
                        disabled={coreDisabled}
                        onCheckedChange={(checked) => void changeToggle("pvp", checked, "PvP")}
                      />
                    }
                    divider={true}
                  />
                  <SettingRow
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    title="Whitelist"
                    description="Only whitelisted players can join."
                    control={
                      <Switch
                        checked={whitelist}
                        disabled={coreDisabled}
                        onCheckedChange={(checked) => void changeToggle("whitelist", checked, "Whitelist")}
                      />
                    }
                    divider={true}
                  />
                  <SettingRow
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    title="Online mode"
                    description="Verify accounts with Mojang. Keep on unless you know why."
                    control={
                      <Switch
                        checked={onlineMode}
                        disabled={coreDisabled}
                        onCheckedChange={(checked) => void changeToggle("onlineMode", checked, "Online mode")}
                      />
                    }
                  />
                  <SettingRow
                    className="h-auto grow shrink-0 basis-0 self-stretch"
                    title="Allow flight"
                    description="Stops modded jetpacks from kicking players."
                    control={
                      <Switch
                        checked={allowFlight}
                        disabled={coreDisabled}
                        onCheckedChange={(checked) => void changeToggle("allowFlight", checked, "Allow flight")}
                      />
                    }
                  />
                </div>
              </SectionCard>
              <div className="w-full items-start gap-6 grid grid-cols-2 mobile:grid mobile:grid-cols-1">
                <SectionCard
                  className={previewClass}
                  title="Startup"
                  description="What happens when the server PC boots or the server crashes."
                  headerAction={<SoonBadge />}
                >
                  <SettingRow
                    title="Start with Agent"
                    description="Start this server automatically when Tinker Agent starts."
                    control={<Switch checked={false} disabled={true} />}
                    divider={true}
                  />
                  <SettingRow
                    title="Auto-restart on crash"
                    description="Restart up to 3 times, then stop and notify you."
                    control={<Switch checked={false} disabled={true} />}
                  />
                </SectionCard>
                <SectionCard
                  title="Danger zone"
                  description="These can't be undone. Make a backup first."
                  variant="danger"
                >
                  <SettingRow
                    title="Reset server settings"
                    description={`Restore server.properties to ${serverTypeLabel(server.type)} defaults. Worlds and mods stay.`}
                    control={
                      <PrimaryButton
                        icon={<RoundRefresh />}
                        text="Reset"
                        color="gray-dangerous"
                        size="sm"
                        disabled={!canManage || !config || running}
                        title={
                          !canManage
                            ? "Your role needs the Manage server settings permission"
                            : running
                              ? "Stop the server before resetting its settings"
                              : undefined
                        }
                        onClick={resetSettings}
                      />
                    }
                    divider={true}
                  />
                  <SettingRow
                    title="Delete server"
                    description={`Removes ${server.name}, its worlds, mods and backups from the server PC.`}
                    control={
                      <PrimaryButton
                        icon={<RoundDelete />}
                        text="Delete"
                        color="red"
                        size="sm"
                        disabled={!canDelete || running}
                        title={
                          !canDelete
                            ? "Your role needs the Delete servers permission"
                            : running
                              ? "Stop the server before deleting it"
                              : undefined
                        }
                        onClick={deleteServer}
                      />
                    }
                  />
                </SectionCard>
              </div>
            </>
          )}
        </ServerGate>
      </PageShell>
      {prompt}
    </div>
  );
}

export default Server;
