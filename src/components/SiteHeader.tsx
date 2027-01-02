import * as SubframeCore from "@subframe/core";
import { useRef, useState } from "react";
import { ServerSwitcherMenu } from "@/ui/components/ServerSwitcherMenu";
import { ServerSwitcherRow } from "@/ui/components/ServerSwitcherRow";
import type { Server } from "../gen/tinker/v1/server_pb";
import { useAgent } from "../lib/AgentContext";
import { DEFAULT_SERVER_ICON, serverTypeLabel } from "../lib/agent";
import { useServerConsole } from "../lib/ConsoleContext";
import { getPlatform } from "../lib/platform";
import { serverStatus } from "../lib/status";
import { useUi } from "../lib/UiContext";
import type { TabId } from "../pages/types";

function serverDetail(server: Server): string {
  return [serverTypeLabel(server.type), server.version].filter(Boolean).join(" ");
}

export interface SiteHeaderProps {
  currentTab: TabId;
}

export function SiteHeader({ currentTab }: SiteHeaderProps) {
  const {
    clients,
    status,
    connection,
    info,
    servers,
    serversLoaded,
    selectedServer,
    selectServer,
    pending,
  } = useAgent();
  const { state } = useServerConsole();
  const { navigate, openCreateServer } = useUi();
  const [open, setOpen] = useState(false);

  const button = useRef<HTMLDivElement | null>(null);
  const anchor = useRef({
    getBoundingClientRect: () => button.current?.getBoundingClientRect() ?? new DOMRect(),
  });

  const current = selectedServer;
  const currentStatus = serverStatus(current, current ? pending[current.id] : undefined, state);
  const connected = status === "connected";
  const hasOverlayControls = getPlatform() === "windows" || getPlatform() === "linux";

  return (
    <SubframeCore.Popover.Root open={open} onOpenChange={setOpen}>
      <SubframeCore.Popover.Anchor virtualRef={anchor} />
      <header
        className={`sticky top-0 z-10 flex h-[60px] shrink-0 items-center gap-2 border-b border-stroke-subtle bg-header/95 px-6 backdrop-blur-md ${
          hasOverlayControls ? "pr-[168px]" : ""
        }`}
      >
        <h1 className="select-none font-['Inter'] text-[14px] font-semibold text-white">
          {currentTab}
        </h1>

        <div data-tauri-drag-region className="flex-1 self-stretch" />

        <div className="no-drag flex items-center gap-2.5">
          {/* Agent status pill */}
          <button
            type="button"
            onClick={() => navigate("Connection")}
            className={`flex cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
              connected
                ? "border-brand/25 bg-success-soft text-[#86efac] hover:bg-success-soft-hover-alt"
                : "border-stroke-strong bg-hover text-[#c4c9d1] hover:bg-hover-strong"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                connected ? "bg-brand" : "bg-gray-light"
              }`}
            />
            <span className="mobile:hidden">
              {connected
                ? info?.hostname || "Agent"
                : status === "lost"
                  ? "Reconnecting…"
                  : "Agent"}
            </span>
            {connected && connection?.address ? (
              <span className="font-normal text-[#7a828e] mobile:hidden">
                {connection.address}
              </span>
            ) : null}
          </button>

          {/* Server switcher */}
          <div
            onClick={(event) => {
              button.current = event.currentTarget;
              if (clients) setOpen((isOpen) => !isOpen);
              else navigate("Connection");
            }}
            className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-stroke-strong bg-hover px-2.5 py-1.5 transition-colors hover:border-stroke-hover hover:bg-hover-strong"
          >
            <img
              className="size-6 flex-none rounded-[6px] object-cover"
              src={DEFAULT_SERVER_ICON}
              alt=""
            />
            <div className="flex select-none flex-col items-start mobile:hidden">
              <span className="font-['Inter'] text-[13px] font-semibold leading-tight text-white">
                {current
                  ? current.name
                  : !clients
                    ? "No server"
                    : !serversLoaded
                      ? "Loading servers…"
                      : "No server yet"}
              </span>
              <span className="font-['Inter'] text-[11px] leading-tight text-[#7a828e]">
                {current
                  ? serverDetail(current) || currentStatus.label
                  : !clients
                    ? "Connect to an Agent"
                    : "Create or import one"}
              </span>
            </div>
          </div>
        </div>
      </header>

      <SubframeCore.Popover.Portal>
        <SubframeCore.Popover.Content
          asChild
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          onInteractOutside={(event) => {
            if (button.current?.contains(event.target as Node)) event.preventDefault();
          }}
        >
          <ServerSwitcherMenu
            className="z-50 outline-none"
            title={servers.length ? `Servers on ${info?.hostname || "this Agent"}` : "No servers yet"}
            onClick={(event) => {
              const footer = event.currentTarget.lastElementChild;
              if (footer?.contains(event.target as Node)) {
                setOpen(false);
                openCreateServer();
              }
            }}
          >
            {servers.map((server) => {
              const s = serverStatus(server, pending[server.id], server.id === current?.id ? state : null);
              return (
                <ServerSwitcherRow
                  key={server.id}
                  icon={DEFAULT_SERVER_ICON}
                  name={server.name}
                  detail={`${serverDetail(server)} · Port ${server.port}`}
                  statusLabel={s.label}
                  status={s.variant}
                  selected={server.id === current?.id}
                  onClick={() => {
                    selectServer(server.id);
                    setOpen(false);
                  }}
                />
              );
            })}
          </ServerSwitcherMenu>
        </SubframeCore.Popover.Content>
      </SubframeCore.Popover.Portal>
    </SubframeCore.Popover.Root>
  );
}
