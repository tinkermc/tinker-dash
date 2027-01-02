import { useEffect, useState, type ComponentType } from "react";
import { getIdentifier, getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/ui/components/ui/sidebar";
import RoundCompass from "@/ui/icons/RoundCompass";
import RoundFolderCopy from "@/ui/icons/RoundFolderCopy";
import RoundLayers from "@/ui/icons/RoundLayers";
import RoundPeople from "@/ui/icons/RoundPeople";
import RoundSaveAll from "@/ui/icons/RoundSaveAll";
import RoundServerX1 from "@/ui/icons/RoundServerX1";
import RoundTerminal from "@/ui/icons/RoundTerminal";
import RoundWifi from "@/ui/icons/RoundWifi";
import TinkerDash from "@/ui/icons/TinkerDash";
import stableIcon from "../assets/icons/resources/transparents/stable.png";
import betaIcon from "../assets/icons/resources/transparents/beta.png";
import { useAgent } from "../lib/AgentContext";
import { ACCOUNT_CAPABILITIES, useAccount } from "../lib/account";
import { cursorColorHex, cursorInitial, cursorPage } from "../lib/cursor";
import { usePresence, type RemoteCursor } from "../lib/PresenceContext";
import { getPlatform } from "../lib/platform";
import type { TabId } from "../pages/types";
import { AccountMenu } from "./AccountMenu";
import { useSelectedServer } from "../lib/hooks";
import { notify } from "../lib/notify";

type NavItem = {
  id: TabId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  permission?: string;
};

const SERVER_NAV_ITEMS: NavItem[] = [
  { id: "Server", label: "Server", icon: RoundServerX1, permission: "servers.view" },
  { id: "Console", label: "Console", icon: RoundTerminal, permission: "servers.console.view" },
  { id: "Players", label: "Players", icon: RoundPeople, permission: "servers.console.view" },
  { id: "Mods", label: "Mods", icon: RoundCompass, permission: "mods.view" },
  { id: "Files", label: "Files", icon: RoundFolderCopy, permission: "files.view" },
  { id: "World", label: "World", icon: RoundLayers, permission: "servers.console.view" },
  { id: "Backups", label: "Backups", icon: RoundSaveAll, permission: "servers.view" },
];

const SYSTEM_NAV_ITEMS: NavItem[] = [
  { id: "Connection", label: "Connection", icon: RoundWifi },
  { id: "Tinker", label: "Tinker", icon: TinkerDash },
];

function useAppBranding() {
  const [icon, setIcon] = useState(stableIcon);
  const [releaseChannel, setReleaseChannel] = useState("");
  const [version, setVersion] = useState("");

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    getIdentifier()
      .then(async (id) => {
        if (!active) return;

        if (id.endsWith(".beta")) {
          setIcon(betaIcon);
          setReleaseChannel("beta");
        } else if (id.endsWith(".dev")) {
          setIcon(betaIcon);
          setReleaseChannel("dev");
        } else {
          setIcon(stableIcon);
          setReleaseChannel("");
        }
        const v = await getVersion();
        if (active) setVersion(v);
      })
      .catch(() => {
        if (!active) return;
        setIcon(stableIcon);
        setReleaseChannel("");
      });
    return () => {
      active = false;
    };
  }, []);

  return { icon, releaseChannel, version };
}


function SidebarCursorAvatar({ cursor, pageLabel }: { cursor: RemoteCursor; pageLabel: string }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = cursor.image && failedImage !== cursor.image ? cursor.image : null;
  const name = cursor.username || "User";
  return (
    <span
      title={`${name} is on ${pageLabel}`}
      aria-label={`${name} is on ${pageLabel}`}
      className="flex h-[18px] w-[18px] flex-none items-center justify-center overflow-hidden rounded-full font-['Inter'] text-[10px] font-[700] leading-none text-white ring-2 ring-header"
      style={{ backgroundColor: cursorColorHex(cursor.color) }}
    >
      {image ? (
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailedImage(image)}
        />
      ) : (
        cursorInitial(name)
      )}
    </span>
  );
}

function SidebarPagePresence({
  cursors,
  page,
  pageLabel,
}: {
  cursors: RemoteCursor[];
  page: string;
  pageLabel: string;
}) {
  const seen = new Set<string>();
  const people: RemoteCursor[] = [];
  for (const cursor of cursors) {
    if (cursorPage(cursor) !== page) continue;
    const key = cursor.username.trim().toLowerCase() || cursor.clientId;
    if (seen.has(key)) continue;
    seen.add(key);
    people.push(cursor);
  }
  if (people.length === 0) return null;
  return (
    <div className="ml-auto flex shrink-0 items-center -space-x-1.5">
      {people.map((cursor) => (
        <SidebarCursorAvatar key={cursor.clientId} cursor={cursor} pageLabel={pageLabel} />
      ))}
    </div>
  );
}

export interface AppSidebarProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
}

export function AppSidebar({ activeTab, onNavigate }: AppSidebarProps) {
  const { status, can } = useAgent();
  const { cursors, localEnabled, agentEnabled } = usePresence();
  const presenceCursors = localEnabled && agentEnabled === true ? cursors : [];
  const visibleServerNav = SERVER_NAV_ITEMS.filter((item) => !item.permission || can(item.permission));
  const account = useAccount();
  const { icon, releaseChannel, version } = useAppBranding();
  const isMac = getPlatform() === "macos";
  const connected = status === "connected";
  const { server } = useSelectedServer();

  return (
    <Sidebar collapsible="none" className="border-r border-stroke-subtle bg-header">
      <SidebarHeader
        data-tauri-drag-region
        className={`h-[60px] justify-center border-b border-stroke-subtle px-3 ${isMac ? "pl-18" : ""}`}
      >
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Tinker"
              className="no-drag hover:bg-[FFFFFF00] active:bg-[FFFFFF00]"
            >
              <img
                src={icon}
                alt="Tinker"
                className="size-7 shrink-0 rounded-md object-cover"
              />
              <div className="flex min-w-0 items-center gap-2 group-data-[collapsible=icon]:hidden">
                <span className="truncate font-['Inter'] text-[18px] font-bold tracking-tight text-white">
                  Tinker
                </span>
                <span className="truncate font-['Inter'] text-[12px] tracking-tight text-white opacity-50">
                  {String(releaseChannel).slice(0,1).toUpperCase() + String(version)}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-1.5 py-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-[#7a828e] select-none">
            System
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {SYSTEM_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.label}
                      onClick={() => onNavigate(item.id)}
                      className="select-none h-9 rounded-lg px-2.5 text-[13px] font-medium text-[#9aa2ae] transition-colors hover:bg-hover hover:text-white data-active:bg-nav-active data-active:text-white"
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.id !== activeTab ? (
                        <SidebarPagePresence cursors={presenceCursors} page={item.id} pageLabel={item.label} />
                      ) : null}
                      {item.id === "Connection" ? (
                        <span
                          className={`size-2 shrink-0 rounded-full group-data-[collapsible=icon]:hidden ${
                            connected ? "bg-brand" : "bg-gray"
                          }`}
                        />
                      ) : null}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator className="mx-2 my-1 bg-hover" />

        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-[#7a828e] select-none">
            {server?.name || "SERVER"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {SERVER_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const isEnabled = visibleServerNav?.some((navItem) => navItem.id === item.id) ?? false
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.label}
                      isEnabled={isEnabled}
                      onClick={() => {
                        if (isEnabled) {
                          onNavigate(item.id)
                        } else {
                          notify.error("Connect to an agent first", "Editing a server requires you to be selected on a server, and connected to an agent.")
                        }
                      }}
                      className="select-none h-9 rounded-lg px-2.5 text-[13px] font-medium text-[#9aa2ae] transition-colors hover:bg-hover hover:text-white data-active:bg-nav-active data-active:text-white"
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.id !== activeTab ? (
                        <SidebarPagePresence cursors={presenceCursors} page={item.id} pageLabel={item.label} />
                      ) : null}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-stroke-subtle p-2">
        <AccountMenu
          variant="sidebar"
          status={account.status}
          account={account.account}
          knownAccounts={account.knownAccounts}
          multipleAccounts={ACCOUNT_CAPABILITIES.multipleAccounts}
          busy={account.busy}
          onSignIn={account.signIn}
          onAddAccount={account.signIn}
          onSwitchAccount={account.switchAccount}
          onSettings={account.openSettings}
          onTinkerCloud={account.openTinkerCloud}
          onTinkerPlus={account.openTinkerPlus}
          onSignOut={account.signOut}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
