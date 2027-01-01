import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Checkbox } from "@/ui/components/Checkbox";
import {
  ContextMenu,
  type ContextMenuEntry,
} from "@/ui/components/ContextMenu";
import { EmptyState } from "@/ui/components/EmptyState";
import { IconButton } from "@/ui/components/IconButton";
//import { Switch } from "@/ui/components/Switch";
import { LogEntry } from "@/ui/components/LogEntry";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { SelectField } from "@/ui/components/SelectField";
import { StatusPill } from "@/ui/components/StatusPill";
import { TabBar } from "@/ui/components/TabBar";
import FolderOpenRounded from "@/ui/icons/FolderOpenRounded";
import OutlineContentCopy from "@/ui/icons/OutlineContentCopy";
import RoundAdd from "@/ui/icons/RoundAdd";
import RoundArrowBack from "@/ui/icons/RoundArrowBack";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundDownload from "@/ui/icons/RoundDownload";
import RoundModeEditOutline from "@/ui/icons/RoundModeEditOutline";
import RoundPlayArrow from "@/ui/icons/RoundPlayArrow";
import RoundRemoveRedEye from "@/ui/icons/RoundRemoveRedEye";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundTerminal from "@/ui/icons/RoundTerminal";
import PlusSparkle from "@/ui/icons/PlusSparkle";
import { ConnectedHeader } from "../components/ConnectedHeader";
import { ServerGate } from "../components/PageStates";
import { usePrompt } from "../components/PromptDialog";
import { useAgent } from "../lib/AgentContext";
import { errorMessage } from "../lib/agent";
import { postAiTask } from "../lib/ai";
import type { ConsoleLine } from "../lib/ConsoleContext";
import { copyText, downloadText, revealInFolder } from "../lib/external";
import { useSelectedServer, useServerStats } from "../lib/hooks";
import { formatClock, formatGB } from "../lib/minecraft";
import { notify } from "../lib/notify";
import { readPref, writePref } from "../lib/prefs";
import type { PageProps } from "./types";
import { isTauri } from "@tauri-apps/api/core";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

// plugin-http bypasses webview CORS in the app; the browser demo uses normal fetch.
const aiFetch = isTauri() ? tauriFetch : fetch;

type Filter = "all" | "info" | "warn" | "error";

type CommandGenResult = {
  command: string;
  explanation: string;
  assumptions: string[];
  needs_missing_plugin: string | null;
  accuracy: number | null;
};

// Buttons under the command box. A trailing "…" means "fill in the rest".
const QUICK_COMMANDS = [
  "save-all",
  "list",
  "time set day",
  "weather clear",
  "say …",
  "whitelist add …",
];

const HISTORY_KEY = "tinker.console.history";
const GENERATION_HISTORY_KEY = "tinker.console.genHistory";
const CUSTOM_KEY = "tinker.console.quickCommands";
const DETAILED_KEY = "tinker.console.detailedTimestamps";

function timestampFor(
  line: ConsoleLine,
  detailed: boolean,
): string | undefined {
  if (detailed) return `[${formatClock(line.at, true)}]`;
  if (line.time) return `[${line.time}]`;
  if (line.source) return `[${formatClock(line.at)}]`;
  return undefined; // stack-trace lines: no timestamp, like the real log
}

function Console({ onNavigate }: PageProps) {
  const { startServer, pending, can } = useAgent();
  const { server, status, console: live } = useSelectedServer();
  const { stats: serverStats } = useServerStats(server?.id ?? null);
  const canViewServerStats = can("servers.stats.view");

  const [filter, setFilter] = useState<Filter>("all");
  const [detailed, setDetailed] = useState(() => readPref(DETAILED_KEY, false));
  const [query, setQuery] = useState("");

  //command
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>(() =>
    readPref<string[]>(HISTORY_KEY, []),
  );
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);

  //command gen
  const [generationHistory, setGenerationHistory] = useState<string[]>(() =>
    readPref<string[]>(GENERATION_HISTORY_KEY, []),
  );

  const [custom, setCustom] = useState<string[]>(() =>
    readPref<string[]>(CUSTOM_KEY, []),
  );

  const [atBottom, setAtBottom] = useState(true);
  const [highlightQuick, setHighlightQuick] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const commandRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const quickCommandsRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const running = server?.running ?? false;
  const online = Object.values(live.state.players).filter(
    (p) => p.online,
  ).length;
  const q = query.trim().toLowerCase();

  const visible = useMemo(
    () =>
      live.lines.filter(
        (line) =>
          line.id > live.clearedBefore &&
          (filter === "all" || line.level === filter) &&
          (!q || line.raw.toLowerCase().includes(q)),
      ),
    [live.lines, live.clearedBefore, filter, q],
  );

  // Stay pinned to the newest line unless the user scrolled up.
  useLayoutEffect(() => {
    const el = logRef.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  }, [visible, atBottom]);

  // Ctrl+F / Cmd+F jumps to "Find in logs".
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(
    () => () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    },
    [],
  );

  function jumpToLatest() {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAtBottom(true);
  }

  async function submit(text: string) {
    const cmd = text.trim().replace(/^\//, "");
    if (!cmd) return;
    if (!can("servers.command")) {
      notify.error("You don't have permission", "Your role needs the Send commands permission.");
      return;
    }
    if (!running) {
      notify.error(
        "The server isn't running",
        "Start it first, then send commands.",
      );
      return;
    }
    setHistory((old) => {
      const next = [...old.filter((c) => c !== cmd), cmd].slice(-50);
      writePref(HISTORY_KEY, next);
      return next;
    });
    setHistoryIndex(null);
    setCommand("");
    jumpToLatest();
    try {
      await live.send(cmd);
    } catch (err) {
      notify.error("Command not sent", errorMessage(err));
    }
  }

  function runQuick(item: string) {
    if (item.endsWith("…")) {
      setCommand(item.slice(0, -1));
      commandRef.current?.focus();
    } else {
      void submit(item);
    }
  }

  function addQuickCommand() {
    ask({
      title: "Add a quick command",
      description:
        "It's saved on this computer and shows up next to the others. Right-click it for options.",
      icon: <RoundTerminal />,
      confirmText: "Add",
      confirmIcon: <RoundAdd />,
      input: {
        title: "Command",
        placeholder: "e.g. gamerule keepInventory true",
        required: true,
        helper: "End it with … to fill the box instead of sending right away.",
      },
      onConfirm: (value) => {
        const cmd = value.replace(/^\//, "");
        setCustom((old) => {
          const next = [...old.filter((c) => c !== cmd), cmd];
          writePref(CUSTOM_KEY, next);
          return next;
        });
      },
    });
  }

  function restoreQuickCommand(cmd: string, index: number) {
    setCustom((old) => {
      if (old.includes(cmd)) return old;
      const next = [...old];
      if (index >= 0 && index <= next.length) next.splice(index, 0, cmd);
      else next.push(cmd);
      writePref(CUSTOM_KEY, next);
      return next;
    });
  }

  function viewQuickCommands() {
    quickCommandsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setHighlightQuick(true);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightQuick(false);
      highlightTimerRef.current = null;
    }, 1600);
  }

  function removeQuickCommand(cmd: string) {
    const index = custom.indexOf(cmd);
    setCustom((old) => {
      const next = old.filter((c) => c !== cmd);
      writePref(CUSTOM_KEY, next);
      return next;
    });
    notify.success({
      title: "Removed quick command",
      description: cmd,
      actions: [
        {
          label: "Undo",
          icon: <RoundArrowBack />,
          color: "green",
          onClick: () => {
            restoreQuickCommand(cmd, index);
            notify.success("Restored quick command", cmd);
          },
        },
        {
          label: "View",
          icon: <RoundRemoveRedEye />,
          color: "gray",
          onClick: viewQuickCommands,
        },
      ],
    });
  }

  async function copyLog() {
    try {
      await copyText(visible.map((l) => l.raw).join("\n"));
      notify.success(
        `Copied ${visible.length} line${visible.length === 1 ? "" : "s"}`,
      );
    } catch (err) {
      notify.error("Couldn't copy", errorMessage(err));
    }
  }

  async function downloadLog() {
    if (!server) return;
    const stamp = formatClock(Date.now(), true).replace(/[: ]/g, "-");
    const fileName = `${server.id}-console-${stamp}.txt`;
    try {
      const path = await downloadText(fileName, visible.map((l) => l.raw).join("\n"));
      notify.success({
        title: "Log downloaded",
        description: `${fileName} was downloaded.`,
        actions: path
          ? [
              {
                label: "Show in folder",
                icon: <FolderOpenRounded />,
                onClick: async () => {
                  try {
                    await revealInFolder(path);
                  } catch (err) {
                    notify.error("Couldn't open folder", errorMessage(err));
                  }
                },
              },
            ]
          : undefined,
      });
    } catch (err) {
      notify.error("Couldn't download log", errorMessage(err));
    }
  }

  async function copyLine(line: ConsoleLine) {
    try {
      await copyText(line.raw);
      notify.success("Copied line");
    } catch (err) {
      notify.error("Couldn't copy", errorMessage(err));
    }
  }

  function logLineMenuItems(line: ConsoleLine): ContextMenuEntry[] {
    return [
      {
        label: "Copy line",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyLine(line),
      },
      {
        label: "Copy visible log",
        icon: <OutlineContentCopy />,
        disabled: visible.length === 0,
        disabledReason: "No visible lines to copy",
        onSelect: () => void copyLog(),
      },
      { type: "separator" },
      {
        label: "Download log",
        icon: <RoundDownload />,
        disabled: !server,
        disabledReason: "Select a server first",
        onSelect: () => void downloadLog(),
      },
    ];
  }

  function quickCommandMenuItems(
    item: string,
    isCustom: boolean,
  ): ContextMenuEntry[] {
    const isFill = item.endsWith("…");
    const entries: ContextMenuEntry[] = [
      {
        label: isFill ? "Use prefix" : "Run command",
        icon: isFill ? <RoundModeEditOutline /> : <RoundPlayArrow />,
        disabled: !running && !isFill,
        disabledReason: "Start the server first",
        onSelect: () => runQuick(item),
      },
      {
        label: "Edit command",
        icon: <RoundModeEditOutline />,
        disabled: true,
        disabledReason: "Needs an Agent update",
      },
    ];
    if (isCustom) {
      entries.push(
        { type: "separator" },
        {
          label: "Remove",
          icon: <RoundDelete />,
          tone: "danger",
          onSelect: () => removeQuickCommand(item),
        },
      );
    }
    return entries;
  }

  const [prompt, ask] = usePrompt();

  const statBox =
    "flex flex-col items-start gap-1 self-stretch rounded-xl border border-solid border-stroke bg-panel px-4 py-3";
  const statLabel =
    "font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#7a828e]";
  const statValue =
    "font-['Inter'] text-[20px] font-[700] leading-[28px] text-[#ffffff]";
  const quickCommands = [...QUICK_COMMANDS, ...custom];

  return (
    <div className="flex w-full flex-col items-start bg-app min-h-full font-['Inter']">
      <PageShell
        header={<ConnectedHeader />}
        tabs={<TabBar selected="console" onNavigate={onNavigate} />}
        title="Console"
        subtitle={
          server
            ? `Live server output and commands for ${server.name}.`
            : "Live server output and commands."
        }
        actions={
          server ? (
            <StatusPill variant={status.variant} label={status.label} />
          ) : undefined
        }
      >
        <ServerGate permission="servers.console.view">
          {server && (
            <>
              <div className="w-full items-start gap-3 grid grid-cols-4 mobile:grid mobile:grid-cols-2">
                <div className={statBox} title="Needs an Agent update">
                  <span className={statLabel}>TPS</span>
                  <span className="font-['Inter'] text-[20px] font-[700] leading-[28px] text-[#7a828e]">
                    —
                  </span>
                </div>
                <div
                  className={statBox}
                  title={
                    canViewServerStats
                      ? "This Minecraft server's Java process."
                      : "Your role needs the View server stats permission."
                  }
                >
                  <span className={statLabel}>Server CPU</span>
                  <span className={statValue}>
                    {canViewServerStats && running && serverStats
                      ? `${Math.round(serverStats.cpuPercent)}%`
                      : "—"}
                  </span>
                </div>
                <div
                  className={statBox}
                  title={
                    canViewServerStats
                      ? "This Minecraft server's Java process."
                      : "Your role needs the View server stats permission."
                  }
                >
                  <span className={statLabel}>Server memory</span>
                  <span className={statValue}>
                    {canViewServerStats && running && serverStats
                      ? `${formatGB(serverStats.memRssBytes)} / ${formatGB(serverStats.memLimitBytes)} GB`
                      : "—"}
                  </span>
                </div>
                <div className={statBox}>
                  <span className={statLabel}>Players</span>
                  <span className={statValue}>
                    {running
                      ? `${online} / ${live.state.maxPlayers ?? "?"}`
                      : "—"}
                  </span>
                </div>
              </div>
              <div className="flex w-full flex-wrap items-center gap-3">
                <SelectField
                  className="h-auto w-48 flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
                  label=""
                  placeholder="Live console"
                  helperText=""
                  disabled={true}
                />
                <SegmentedControl>
                  {(["all", "info", "warn", "error"] as const).map((f) => (
                    <SegmentedControl.Item
                      key={f}
                      label={
                        f === "all"
                          ? "All"
                          : f === "info"
                            ? "Info"
                            : f === "warn"
                              ? "Warn"
                              : "Error"
                      }
                      selected={filter === f}
                      onClick={() => setFilter(f)}
                    />
                  ))}
                </SegmentedControl>
                <div
                  className="flex cursor-pointer items-center gap-1.5"
                  onClick={() =>
                    setDetailed((on) => {
                      writePref(DETAILED_KEY, !on);
                      return !on;
                    })
                  }
                >
                  <Checkbox checked={detailed} />
                  <span className="font-['Inter'] text-[13px] font-[400] leading-[20px] text-[#aeb4bd] select-none">
                    Detailed timestamps
                  </span>
                </div>
                <div className="flex grow shrink-0 basis-0 items-center justify-end gap-2 mobile:justify-start">
                  <div className="flex h-8 w-56 flex-none items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-app px-2.5 focus-within:border-brand">
                    <RoundSearch className="font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#7a828e]" />
                    <input
                      ref={searchRef}
                      className="min-w-0 grow shrink-0 basis-0 self-stretch bg-transparent font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#e5e7eb] outline-none placeholder:text-[#5b636e]"
                      placeholder="Find in logs"
                      value={query}
                      type="text"
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") setQuery("");
                      }}
                    />
                  </div>
                  <IconButton
                    className="h-8 w-8 flex-none cursor-pointer"
                    title="Download log"
                    icon={<RoundDownload />}
                    color="gray"
                    onClick={() => void downloadLog()}
                  />
                  <IconButton
                    className="h-8 w-8 flex-none cursor-pointer"
                    title="Copy log"
                    icon={<OutlineContentCopy />}
                    color="gray"
                    onClick={() => void copyLog()}
                  />
                  <IconButton
                    className="h-8 w-8 flex-none cursor-pointer"
                    title="Clear console (doesn't delete log files)"
                    icon={<RoundDelete />}
                    color="gray-dangerous"
                    onClick={live.clear}
                  />
                </div>
              </div>
              <div className="relative w-full rounded-xl border border-solid border-stroke bg-inset">
                <div
                  ref={logRef}
                  className="flex h-[min(60vh,640px)] min-h-[440px] w-full flex-col items-start gap-0.5 overflow-auto px-3 py-3"
                  onScroll={(event) => {
                    const el = event.currentTarget;
                    setAtBottom(
                      el.scrollHeight - el.scrollTop - el.clientHeight < 24,
                    );
                  }}
                >
                  {visible.length > 0 ? (
                    visible.map((line) => (
                      <ContextMenu
                        key={line.id}
                        items={() => logLineMenuItems(line)}
                      >
                        <LogEntry
                          className={line.local ? "bg-brand-ghost" : undefined}
                          type={line.level}
                          timestamp={timestampFor(line, detailed)}
                          source={line.source ?? undefined}
                          message={line.message || " "}
                        />
                      </ContextMenu>
                    ))
                  ) : !running && live.lines.length === 0 ? (
                    <EmptyState
                      className="my-auto"
                      variant="disconnected"
                      icon={<RoundTerminal />}
                      title={`${server.name} is stopped`}
                      description="Start it to see its live output here."
                      actions={
                        <PrimaryButton
                          icon={<RoundPlayArrow />}
                          text={
                            pending[server.id] === "starting"
                              ? "Starting…"
                              : "Start server"
                          }
                          disabled={pending[server.id] !== undefined || !can("servers.start")}
                          title={can("servers.start") ? undefined : "Your role needs the Start servers permission"}
                          onClick={() => {
                            if (pending[server.id] === undefined && can("servers.start"))
                              void startServer(server.id);
                          }}
                        />
                      }
                    />
                  ) : (
                    <EmptyState
                      className="my-auto"
                      variant="disconnected"
                      icon={<RoundSearch />}
                      title={
                        live.lines.length === 0
                          ? "Waiting for output…"
                          : "No lines to show"
                      }
                      description={
                        live.lines.length === 0
                          ? "New lines appear here as soon as the server prints them."
                          : q || filter !== "all"
                            ? "Nothing matches your filter or search."
                            : "You cleared the console. New lines will show up here."
                      }
                    />
                  )}
                </div>
                {!atBottom && visible.length > 0 ? (
                  <div
                    className="flex cursor-pointer items-center gap-1.5 rounded-[9999px] border border-solid border-brand/50 bg-success-soft px-3 py-1.5 shadow-[0px_8px_24px_0px_#00000080] absolute bottom-3 right-3 hover:bg-success-soft-strong"
                    onClick={jumpToLatest}
                  >
                    <RoundDownload className="font-['Inter'] text-[14px] font-[400] leading-[16px] text-[#86efac]" />
                    <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#86efac]">
                      Jump to latest
                    </span>
                  </div>
                ) : null}
              </div>
              <div className="flex w-full flex-col items-start gap-3">
                <div className="flex w-full items-center gap-2">
                  <div className="flex h-10 grow shrink-0 basis-0 items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-inset px-3 focus-within:border-brand">
                    <span className="font-['Obel_Mono_Italic'] text-[14px] font-[700] leading-[20px] text-[#22c55e]">
                      &gt;
                    </span>
                    <input
                      ref={commandRef}
                      className="min-w-0 grow shrink-0 basis-0 self-stretch bg-transparent font-['Obel_Mono'] text-[13px] font-[400] leading-[20px] text-[#e5e7eb] outline-none placeholder:text-[#5b636e]"
                      placeholder={
                        !can("servers.command")
                          ? "Your role can't send commands"
                          : running
                            ? "Type a command, e.g. say Hello everyone"
                            : "Start the server to send commands"
                      }
                      disabled={!can("servers.command")}
                      value={command}
                      type="text"
                      spellCheck={false}
                      autoComplete="off"
                      onChange={(event) => {
                        setCommand(event.target.value);
                        setHistoryIndex(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void submit(event.currentTarget.value);
                        } else if (
                          event.key === "ArrowUp" &&
                          history.length > 0
                        ) {
                          event.preventDefault();
                          const index =
                            historyIndex === null
                              ? history.length - 1
                              : Math.max(0, historyIndex - 1);
                          setHistoryIndex(index);
                          setCommand(history[index]);
                        } else if (
                          event.key === "ArrowDown" &&
                          historyIndex !== null
                        ) {
                          event.preventDefault();
                          const index = historyIndex + 1;
                          if (index >= history.length) {
                            setHistoryIndex(null);
                            setCommand("");
                          } else {
                            setHistoryIndex(index);
                            setCommand(history[index]);
                          }
                        }
                      }}
                    />
                    <span className="font-['Inter'] text-[11px] font-[500] leading-[16px] text-[#5b636e] mobile:hidden">
                      ↑ history
                    </span>
                    {prompt}
                    <PrimaryButton
                      className="h-[25px] w-auto flex-none"
                      tooltip=""
                      icon={<PlusSparkle />}
                      text="Generate"
                      color="purple"
                      size="sm"

                      onClick={() => {
                        ask({
                          title: "Generate a command",
                          confirmText: "Generate",
                          confirmIcon: <PlusSparkle />,
                          confirmColor: "purple",
                          input: {
                            title: "What should this command do?",
                            placeholder: "e.g. give me a diamond sword",
                            required: true,
                            helper: "Tip: using ↑/↓ will cycle through your previous generation requests",
                            history: generationHistory,
                          },

                          icon: <PlusSparkle />,
                          onConfirm: async (description) => {
                            setGenerationHistory((old) => {
                              const next = [...old.filter((item) => item !== description), description].slice(-50);
                              writePref(GENERATION_HISTORY_KEY, next);
                              return next;
                            });
                            try {
                              const result = await postAiTask<CommandGenResult>(
                                {
                                  task: "command-gen",
                                  message: description,
                                },
                                aiFetch,
                              );
                              if (typeof result?.command !== "string") {
                                throw new Error("The AI response didn't include a command.");
                              }
                              setCommand(result.command);

                              const accuracy =
                                typeof result.accuracy === "number"
                                  ? Math.max(0, Math.min(100, Math.round(result.accuracy)))
                                  : null;
                              const getType = (
                                value: number,
                              ): "success" | "info" | "warn" | "error" => {
                                if (value >= 90) return "success";
                                if (value >= 75) return "info";
                                if (value >= 50) return "warn";
                                return "error";
                              };
                              const type = accuracy === null ? "info" : getType(accuracy);

                              notify[type](
                                accuracy === null
                                  ? "Command generated"
                                  : `Command generated • ${accuracy}% accuracy`,
                                result.explanation,
                                <PrimaryButton
                                  text="Add to Quick Commands"
                                  icon={<RoundAdd />}
                                  size="sm"
                                  color="green"
                                  onClick={() => {
                                    setCustom((old) => {
                                      const next = [
                                        ...old.filter((c) => c !== result.command),
                                        result.command,
                                      ];
                                      writePref(CUSTOM_KEY, next);
                                      return next;
                                    });
                                  }}
                                />,
                              );
                            } catch (err) {
                              notify.error(
                                "Failed to generate command",
                                err instanceof Error ? err.message : errorMessage(err),
                              );
                            }
                          },
                        })
                      }}
                    />
                  </div>
                  <PrimaryButton
                    className="h-10 w-auto flex-none"
                    icon={<RoundPlayArrow />}
                    text="Execute"
                    disabled={!running || !command.trim()}
                    onClick={() => void submit(command)}
                  />
                </div>
                <div
                  ref={quickCommandsRef}
                  className={`flex w-full flex-wrap items-center gap-2 rounded-lg transition-shadow duration-300 ${
                    highlightQuick
                      ? "ring-2 ring-brand ring-offset-2 ring-offset-[#0b0d10]"
                      : ""
                  }`}
                >
                  <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#7a828e]">
                    Quick commands
                  </span>
                  {quickCommands.map((item, index) => {
                    const isCustom = index >= QUICK_COMMANDS.length;
                    return (
                      <ContextMenu
                        key={`${isCustom ? "custom" : "built-in"}:${item}`}
                        items={() => quickCommandMenuItems(item, isCustom)}
                      >
                        <PrimaryButton
                          icon={null}
                          text={item}
                          color="gray"
                          size="sm"
                          disabled={!running && !item.endsWith("…")}
                          title="Right-click for options"
                          onClick={() => runQuick(item)}
                        />
                      </ContextMenu>
                    );
                  })}
                  <PrimaryButton
                    icon={<RoundAdd />}
                    text="Add"
                    color="gray-transparent"
                    size="sm"
                    onClick={addQuickCommand}
                  />
                </div>
              </div>
            </>
          )}
        </ServerGate>
      </PageShell>
      {prompt}
    </div>
  );
}

export default Console;
