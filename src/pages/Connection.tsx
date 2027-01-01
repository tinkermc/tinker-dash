"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/ui/components/Badge";
import PlusBadge from "@/ui/components/PlusBadge";
import PlusSparkle from "@/ui/icons/PlusSparkle";
import { InputField } from "@/ui/components/InputField";
import { Loader } from "@/ui/components/Loader";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SectionCard } from "@/ui/components/SectionCard";
import { SettingRow } from "@/ui/components/SettingRow";
import { StatCard } from "@/ui/components/StatCard";
import { StatusPill } from "@/ui/components/StatusPill";
import { Switch } from "@/ui/components/Switch";
import { TabBar } from "@/ui/components/TabBar";
import BaselineHelp from "@/ui/icons/BaselineHelp";
import OutlineCancel from "@/ui/icons/OutlineCancel";
import RoundAdd from "@/ui/icons/RoundAdd";
import RoundCheckCircleOutline from "@/ui/icons/RoundCheckCircleOutline";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundFolderZip from "@/ui/icons/RoundFolderZip";
import RoundLogIn from "@/ui/icons/RoundLogIn";
import RoundLogOut from "@/ui/icons/RoundLogOut";
import RoundMemory from "@/ui/icons/RoundMemory";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundSettingsEthernet from "@/ui/icons/RoundSettingsEthernet";
import RoundStarFilled from "@/ui/icons/RoundStarFilled";
import RoundTimer from "@/ui/icons/RoundTimer";
import RoundWifi from "@/ui/icons/RoundWifi";
import TopSpeed20Filled from "@/ui/icons/TopSpeed20Filled";
import { ConnectedHeader } from "../components/ConnectedHeader";
import { ShellDialog } from "../components/Modal";
import { TokenDialog } from "../components/TokenDialog";
import { useAgent } from "../lib/AgentContext";
import { usePresence } from "../lib/PresenceContext";
import { agentId, errorMessage, isUnauthenticated, loginToAgent, type AgentConnection } from "../lib/agent";
import { useHostStats, useNow } from "../lib/hooks";
import { connectionKind, formatDuration, formatGB, timeAgo } from "../lib/minecraft";
import type { ConnectionPageProps } from "./types";
import { notify } from "../lib/notify";
import PlugDisconnected16Filled from "@/ui/icons/PlugDisconnected16Filled";
import { OutlineInfo } from "@/ui/index";

type Message = { tone: "busy" | "ok" | "error"; text: string };

function UserLoginDialog({
  open,
  onClose,
  onLogin,
}: {
  open: boolean;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<void>;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUsername("");
    setPassword("");
    setBusy(false);
    setError(null);
  }, [open]);

  async function submit() {
    if (busy) return;
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onLogin(cleanUsername, password);
      onClose();
    } catch (err) {
      setError(isUnauthenticated(err) ? "That username or password didn't work." : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      icon={<RoundLogIn />}
      title="Sign in with a user account"
      description="Use an account an administrator created for you in the Tinker tab."
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton
            icon={<RoundLogIn />}
            text={busy ? "Signing in…" : "Sign in"}
            disabled={busy}
            onClick={() => void submit()}
          />
        </>
      }
    >
      <div className="flex w-full flex-col gap-1.5">
        <span className="font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#c4c9d1]">Username</span>
        <input
          autoFocus
          className="h-10 w-full rounded-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus:border-brand"
          placeholder="Your username"
          autoComplete="username"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            if (error) setError(null);
          }}
        />
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <span className="font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#c4c9d1]">Password</span>
        <input
          className="h-10 w-full rounded-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus:border-brand"
          placeholder="Your password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submit();
          }}
        />
      </div>
      {error ? (
        <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#fca5a5]">{error}</span>
      ) : null}
    </ShellDialog>
  );
}

const kindBadge = {
  "This PC": "gray",
  "Local network": "gray",
  Tailscale: "blue",
  Internet: "amber",
} as const;

function osName(os: string): string {
  if (os === "linux") return "Linux";
  if (os === "darwin") return "macOS";
  if (os === "windows") return "Windows";
  return os;
}

function Connection({ onNavigate, settings, onSettingsChange }: ConnectionPageProps) {
  const {
    clients,
    info,
    connection,
    status,
    connectionError,
    connectedAt,
    latencyMs,
    principal,
    connect,
    disconnect,
    signOut,
    logout,
    login,
    savedAgents,
    saveCurrentAgent,
    forgetSavedAgent,
    can,
  } = useAgent();
  const { localEnabled, setLocalEnabled, agentEnabled } = usePresence();
  const stats = useHostStats();
  const now = useNow(15_000);
  const [message, setMessage] = useState<Message | null>(null);
  const [tokenPrompt, setTokenPrompt] = useState<{ target: AgentConnection; error: string | null } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const connected = status === "connected";
  const lost = status === "lost";
  const busy = message?.tone === "busy";
  const currentId = clients && connection ? agentId(connection) : null;
  const hostName = info?.hostname || connection?.address || "your Agent";
  const live = connected && stats !== null;
  const canViewHostStats = can("host.stats.view");
  const hostStatsTitle = canViewHostStats ? undefined : "Your role needs the View host stats permission.";
  const agentUptimeSeconds = stats?.agentUptimeSeconds ?? info?.agentUptimeSeconds;
  const hostUptimeSeconds = stats?.hostUptimeSeconds ?? info?.hostUptimeSeconds;

  // `typed` is what's in the box right now (for Enter, which can beat React's update).
  function readForm(typed: { address?: string; port?: string } = {}): AgentConnection | null {
    const address = (typed.address ?? settings.address).trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const port = (typed.port ?? settings.port).trim() || "7122";
    if (!address) {
      setMessage({ tone: "error", text: "Enter the Agent's address, like 192.168.1.50." });
      return null;
    }
    if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
      setMessage({ tone: "error", text: "The port must be a number between 1 and 65535." });
      return null;
    }
    return { address, port, token: settings.token.trim() };
  }

  // Returns true when connected. Asks for the token when it's missing or wrong.
  async function attempt(target: AgentConnection, fromTokenWindow = false): Promise<boolean> {
    if (!target.token) {
      setTokenPrompt({ target, error: null });
      return false;
    }
    setMessage({ tone: "busy", text: `Connecting to ${target.address}…` });
    try {
      const answer = await connect(target);

      onSettingsChange({ ...settings, address: target.address, port: target.port, token: target.token });
      setMessage({ tone: "ok", text: `Connected to ${answer.hostname || target.address}` });
      notify.success(`Connected to ${answer.hostname}`, "This agent has Tinker Basic.",
        <div className="flex grow shrink-0 basis-0 flex-col items-start gap-2 px-2 py-2 flex-row justify-center">
          <PrimaryButton text="Disconnect" icon={<PlugDisconnected16Filled />} size="md" color="red" onClick={() => {
            disconnect()
          }} />
          <PrimaryButton text="View info" icon={<OutlineInfo />} size="md" color="gray" onClick={() => {
            onNavigate("Connection")
          }} />
        </div>
      )
      setTokenPrompt(null);
      return true;
    } catch (err) {
      if (isUnauthenticated(err)) {
        setMessage(null);
        setTokenPrompt({
          target: { ...target, token: "" },
          error: fromTokenWindow || target.token ? "That token didn't work. Copy it again from the server PC." : null,
        });
        notify.error(`The token did not not work. Copy it again from the server PC`)
      } else if (fromTokenWindow) {
        setMessage(null);
        setTokenPrompt({ target, error: errorMessage(err) });
      } else {
        setMessage({ tone: "error", text: errorMessage(err) });
      }
      return false;
    }
  }

  function onConnectClick(typed: { address?: string; port?: string } = {}) {
    if (busy) return;
    const target = readForm(typed);
    if (target) void attempt(target);
  }

  function connectSaved(target: AgentConnection) {
    onSettingsChange({ ...settings, address: target.address, port: target.port, token: target.token });
    void attempt({ address: target.address, port: target.port, token: target.token });
  }

  async function submitUserLogin(username: string, password: string) {
    const address = settings.address.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const port = settings.port.trim() || "7122";
    if (!address) throw new Error("Enter the Agent's address first.");
    if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
      throw new Error("The port must be a number between 1 and 65535.");
    }
    const targetId = `${address}:${port}`;
    if (clients && connection && agentId(connection) === targetId) {
      await login(username, password);
    } else {
      const sessionToken = await loginToAgent(address, port, username, password);
      await connect({ address, port, token: sessionToken });
    }
    onSettingsChange({ ...settings, address, port });
    setMessage({ tone: "ok", text: `Signed in as ${username}` });
  }

  const pill = connected
    ? { variant: "connected" as const, label: "Connected" }
    : lost
      ? { variant: "connecting" as const, label: "Reconnecting…" }
      : status === "connecting"
        ? { variant: "connecting" as const, label: "Connecting…" }
        : { variant: "disconnected" as const, label: "Not connected" };

  const cardTitle = connected
    ? `Connected to ${hostName}`
    : lost
      ? `Reconnecting to ${hostName}…`
      : status === "connecting"
        ? "Connecting…"
        : "Not connected";

  const cardDetail =
    clients && connection
      ? [
          `${connection.address}:${connection.port}`,
          info ? `Agent v${info.agentVersion} on ${osName(info.os)}` : null,
          lost && connectionError ? connectionError : connectedAt ? `Connected ${timeAgo(connectedAt, now)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : connectionError ?? "Enter your Agent's address below, then press Connect.";

  // The line next to the Connect button.
  const statusLine: Message | null =
    message ??
    (connected
      ? { tone: "ok", text: latencyMs !== null ? `Connected · ${latencyMs} ms` : "Connected" }
      : lost && connectionError
        ? { tone: "error", text: connectionError }
        : !clients && connectionError
          ? { tone: "error", text: connectionError }
          : null);

  return (
    <div className="flex w-full flex-col items-start rounded-[4px] bg-app min-h-full font-['Inter']">
      <PageShell
        className="h-auto w-full flex-none"
        header={<ConnectedHeader />}
        tabs={
          <TabBar selected={clients ? "connection-connected" : "connection-disconnected"} onNavigate={onNavigate} />
        }
        title="Connection"
        subtitle="Manage the Tinker Agent this app talks to."
        actions={<StatusPill variant={pill.variant} label={pill.label} />}
      >
        <div className="flex w-full flex-col items-start gap-4 rounded-xl border border-solid border-stroke bg-panel px-5 py-5 mobile:px-4">
          <div className="flex w-full items-center gap-3">
            <div
              className={
                connected
                  ? "flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-solid border-brand/50 bg-success-soft"
                  : lost || status === "connecting"
                    ? "flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-solid border-warning/50 bg-warning-soft"
                    : "flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-solid border-stroke-strong bg-hover"
              }
            >
              <RoundWifi
                className={`font-['Inter'] text-[22px] font-[400] leading-[24px] ${
                  connected ? "text-[#86efac]" : lost || status === "connecting" ? "text-[#fcd34d]" : "text-[#9ca3af]"
                }`}
              />
            </div>
            <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
              <span className="font-['Inter'] text-[18px] font-[700] leading-[26px] text-[#ffffff]">{cardTitle}</span>
              <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">{cardDetail}</span>
            </div>
            {clients ? (
              <PrimaryButton
                icon={<PlugDisconnected16Filled />}
                text="Disconnect"
                color="red"
                size="sm"
                onClick={() => {
                  disconnect();
                  setMessage({ tone: "ok", text: "Disconnected. Your address and token are still saved." });
                }}
              />
            ) : null}
          </div>
          <div className="w-full items-start gap-2 grid grid-cols-4 mobile:grid mobile:grid-cols-2">
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<TopSpeed20Filled />}
              label="Latency"
              value={connected && latencyMs !== null ? `${latencyMs} ms` : "—"}
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundSettingsEthernet />}
              label="Connection"
              value={clients && connection ? connectionKind(connection.address) : "—"}
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundSettingsEthernet />}
              label="Agent version"
              value={info && clients ? `v${info.agentVersion}` : "—"}
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundTimer />}
              label="Agent uptime"
              value={connected && agentUptimeSeconds !== undefined ? formatDuration(Number(agentUptimeSeconds) * 1000) : "—"}
              title="How long the Tinker Agent process has been running."
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundTimer />}
              label="Host uptime"
              value={connected && hostUptimeSeconds !== undefined ? formatDuration(Number(hostUptimeSeconds) * 1000) : "—"}
              title="How long the server PC has been up."
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundMemory />}
              label="Host CPU"
              value={live ? `${Math.round(stats.cpuPercent)}%` : "—"}
              title={canViewHostStats ? "The whole server PC." : hostStatsTitle}
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundMemory />}
              label="Host memory"
              value={live ? `${formatGB(stats.memUsedBytes)} / ${formatGB(stats.memTotalBytes)} GB` : "—"}
              title={canViewHostStats ? "The whole server PC." : hostStatsTitle}
            />
            <StatCard
              className="h-auto grow shrink-0 basis-0 self-stretch"
              icon={<RoundFolderZip />}
              label="Storage"
              value={
                live && stats.diskTotalBytes > 0n
                  ? `${formatGB(stats.diskUsedBytes)} / ${formatGB(stats.diskTotalBytes)} GB`
                  : "—"
              }
              title={
                !canViewHostStats
                  ? hostStatsTitle
                  : live && stats.diskPath
                    ? `${stats.diskPath} · ${stats.diskUsedPercent.toFixed(0)}% used`
                    : undefined
              }
            />
          </div>
        </div>
        <div className="w-full items-start gap-6 grid grid-cols-2 mobile:grid mobile:grid-cols-1">
          <SectionCard
            title="Tinker Agent address"
            description="The PC running Tinker Agent. The installer prints it at the end."
          >
            <div className="flex w-full flex-col items-start gap-4 px-5 py-5 mobile:px-4">
              <div className="flex w-full items-start mobile:flex-col mobile:gap-3">
                <InputField
                  className="min-w-0 grow shrink basis-0 mobile:w-full"
                  required={true}
                  title="Address"
                  input={
                    <input
                      className="h-10 min-w-[0px] grow shrink-0 basis-0 rounded-l-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus:border-brand"
                      placeholder="192.168.1.xxx"
                      value={settings.address}
                      type="text"
                      spellCheck={false}
                      onChange={(event) => onSettingsChange({ ...settings, address: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") onConnectClick({ address: event.currentTarget.value });
                      }}
                    />
                  }
                />
                <InputField
                  className="h-auto w-32 flex-none mobile:w-full"
                  required={true}
                  title="Port"
                  input={
                    <input
                      className="h-10 w-28 flex-none rounded-r-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus:border-brand mobile:grow mobile:shrink-0 mobile:basis-0"
                      placeholder="7122"
                      value={settings.port}
                      type="text"
                      inputMode="numeric"
                      onChange={(event) => onSettingsChange({ ...settings, port: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") onConnectClick({ port: event.currentTarget.value });
                      }}
                    />
                  }
                />
              </div>
              <div className="flex w-full flex-wrap items-center gap-3 border-t border-solid border-stroke pt-4">
                <PrimaryButton
                  icon={<RoundLogIn />}
                  text={busy ? "Connecting…" : clients ? "Reconnect" : "Connect"}
                  disabled={busy}
                  onClick={() => onConnectClick()}
                />
                {statusLine ? (
                  <div className="flex min-w-0 items-center gap-1">
                    {statusLine.tone === "busy" ? (
                      <Loader className="text-[14px] text-[#9ca3af]" />
                    ) : statusLine.tone === "ok" ? (
                      <RoundCheckCircleOutline className="font-['Inter'] text-[14px] font-[400] leading-[16px] text-[#86efac]" />
                    ) : (
                      <OutlineCancel className="font-['Inter'] text-[14px] font-[400] leading-[16px] text-[#fca5a5]" />
                    )}
                    <span
                      className={`font-['Inter'] text-[12px] font-[500] leading-[16px] ${
                        statusLine.tone === "busy"
                          ? "text-[#9ca3af]"
                          : statusLine.tone === "ok"
                            ? "text-[#86efac]"
                            : "text-[#fca5a5]"
                      }`}
                    >
                      {statusLine.text}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Security & network" description="How Dash reaches the Agent.">
            <SettingRow
              title="Allow self-signed certificates"
              description="Coming soon. The Agent doesn't use HTTPS yet, so there's no certificate to check."
              control={<Switch checked={false} disabled={true} />}
              divider={true}
            />
            <SettingRow
              title="Connection Tunnel"
              description="Use Tinker outside your home network without Tailscale or port forwarding."
              badge={
                <PlusBadge icon={<PlusSparkle />}>
                  Tunnel
                </PlusBadge>
              }
              control={<Switch checked={false} disabled={true} />}
              divider={true}
            />
            <SettingRow
              title="Live cursors"
              description={
                agentEnabled === false
                  ? "Turned off on this Agent. An administrator can enable it in the Tinker tab."
                  : "Show other users' pointers on the selected server. Cursor positions are relayed through the Agent."
              }
              control={
                <Switch
                  checked={localEnabled}
                  onCheckedChange={(enabled: boolean) => setLocalEnabled(enabled)}
                />
              }
              divider={true}
            />
            <SettingRow
              title="Auto connect"
              description="When Tinker opens, connect to this Agent with your saved token."
              control={
                <Switch
                  checked={settings.autoConnect}
                  onCheckedChange={(autoConnect: boolean) => onSettingsChange({ ...settings, autoConnect })}
                />
              }
            />
          </SectionCard>
        </div>
        <SectionCard
          title="Saved Agents"
          description="Switch between server PCs you've connected to before."
          headerAction={
            <PrimaryButton
              icon={<RoundAdd />}
              text={currentId && savedAgents.some((a) => a.id === currentId) ? `Update ${hostName}` : `Save ${hostName}`}
              color="gray"
              size="sm"
              disabled={!clients}
              onClick={() => {
                if (!clients) return;
                saveCurrentAgent();
                setMessage({ tone: "ok", text: `Saved ${hostName}` });
              }}
            />
          }
        >
          {savedAgents.length === 0 ? (
            <div className="flex w-full px-5 py-4">
              <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#7a828e]">
                Nothing saved yet. Connect to an Agent, then press Save Current Agent.
              </span>
            </div>
          ) : (
            savedAgents.map((saved, index) => {
              const kind = connectionKind(saved.address);
              const isCurrent = saved.id === currentId;
              return (
                <SettingRow
                  key={saved.id}
                  title={saved.name}
                  description={[
                    saved.id,
                    kind,
                    saved.agentVersion ? `Agent v${saved.agentVersion}` : null,
                    !isCurrent && saved.lastConnectedAt ? `Last connected ${timeAgo(saved.lastConnectedAt, now)}` : null,
                    saved.masterToken ? "Master key saved" : saved.token ? "User session saved" : "Signed out",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  badge={
                    isCurrent ? <Badge label="Current" variant="green" /> : <Badge label={kind} variant={kindBadge[kind]} />
                  }
                  control={
                    <>
                      <PrimaryButton
                        icon={<RoundDelete />}
                        text="Forget"
                        color="gray-dangerous"
                        size="sm"
                        onClick={() => forgetSavedAgent(saved.id)}
                      />
                      {isCurrent ? null : (
                        <PrimaryButton
                          icon={<RoundLogIn />}
                          text="Connect"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            if (!busy) connectSaved(saved);
                          }}
                        />
                      )}
                    </>
                  }
                  divider={index < savedAgents.length - 1}
                />
              );
            })
          )}
        </SectionCard>
        <div className="w-full items-start gap-6 grid grid-cols-2 mobile:grid mobile:grid-cols-1">
          <SectionCard title="Account" description="How you're signed in to this Agent.">
            <SettingRow
              title={
                clients
                  ? principal?.master
                    ? "Signed in with the master key"
                    : `Signed in as ${principal?.user?.username ?? "user"}`
                  : "Not signed in"
              }
              description={
                clients
                  ? principal?.master
                    ? `Full access to every server on ${hostName}. Your permanent master key (TINKER_TOKEN) is saved under Saved Agents.`
                    : `${principal?.permissions.length ?? 0} permissions on ${hostName}${connection?.masterToken ? ". Your master key is still saved on this computer." : "."}`
                  : settings.token.trim()
                    ? "Your token is saved. Press Connect to sign in again."
                    : "Press Connect and paste the token from your server PC."
              }
              badge={
                clients ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {principal?.master ? (
                      <Badge label="Administrator" icon={<RoundStarFilled />} variant="amber" />
                    ) : (
                      (principal?.roles ?? []).slice(0, 2).map((role) => (
                        <Badge key={role.id} label={role.name} variant="gray" />
                      ))
                    )}
                  </div>
                ) : undefined
              }
              control={
                <>
                  {!clients || principal?.master ? (
                    <PrimaryButton
                      icon={<RoundLogIn />}
                      text="Sign in as user"
                      color="gray"
                      size="sm"
                      disabled={busy}
                      onClick={() => setLoginOpen(true)}
                    />
                  ) : null}
                  <PrimaryButton
                    icon={<RoundLogOut />}
                    text={clients && !principal?.master && connection?.masterToken ? "Sign out user" : "Sign out"}
                    color="gray"
                    size="sm"
                    disabled={!clients}
                    onClick={() => {
                      if (!clients) return;
                      if (principal && !principal.master) {
                        void logout()
                          .then(() =>
                            setMessage({
                              tone: "ok",
                              text: connection?.masterToken
                                ? "Signed out. You're using the saved master key again."
                                : "Signed out. The session was cleared from this computer.",
                            }),
                          )
                          .catch((err) => setMessage({ tone: "error", text: errorMessage(err) }));
                        return;
                      }
                      signOut();
                      onSettingsChange({ ...settings, token: "" });
                      setMessage({ tone: "ok", text: "Signed out. The master key was removed from this computer." });
                    }}
                  />
                </>
              }
            />
          </SectionCard>
          <SectionCard title="Help" description="Stuck connecting? Start here.">
            <SettingRow
              title="Can't connect?"
              description="Check the Agent, address, firewall and token step by step."
              control={
                <PrimaryButton
                  icon={<RoundSearch />}
                  text="Troubleshooting guide"
                  color="gray"
                  size="sm"
                  onClick={() => setHelpOpen(true)}
                />
              }
            />
          </SectionCard>
        </div>
      </PageShell>

      <TokenDialog
        open={tokenPrompt !== null}
        error={tokenPrompt?.error}
        onClose={() => setTokenPrompt(null)}
        onSubmit={async (token) => {
          if (!tokenPrompt) return;
          const ok = await attempt({ ...tokenPrompt.target, token }, true);
          if (!ok) throw new Error("not connected");
        }}
      />

      <UserLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onLogin={submitUserLogin}
      />

      <ShellDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        icon={<BaselineHelp />}
        title="Can't connect?"
        description="Go through these in order. Most problems are the first two."
        className="w-[560px]"
        footer={<PrimaryButton icon={null} text="Close" color="gray" onClick={() => setHelpOpen(false)} />}
      >
        {[
          ["Is the Agent running?", "On the server PC, run: systemctl status tinker-agent — it should say “active (running)”."],
          ["Is the address right?", "Use the server PC's local IP, like 192.168.1.50. On the server PC, run: hostname -I"],
          ["Is the port open?", "On the server PC, run: sudo ufw allow from 192.168.0.0/16 to any port 7122 proto tcp"],
          ["Is the token right?", "On the server PC, run: sudo cat /etc/tinker-agent.env and copy the TINKER_TOKEN value."],
          ["Same network?", "This computer and the server PC need to be on the same Wi-Fi, or both on Tailscale."],
        ].map(([title, body], index) => (
          <div key={title} className="flex w-full items-start gap-3">
            <div className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-solid border-brand/50 bg-success-soft">
              <span className="font-['Inter'] text-[12px] font-[700] leading-[16px] text-[#86efac]">{index + 1}</span>
            </div>
            <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
              <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">{title}</span>
              <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#9ca3af]">{body}</span>
            </div>
          </div>
        ))}
      </ShellDialog>
    </div>
  );
}

export default Connection;
