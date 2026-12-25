import { useEffect, useState, type ComponentType } from "react";
import { getIdentifier, getVersion } from "@tauri-apps/api/app";
import { platform } from "@tauri-apps/plugin-os";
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
import { StatusPill } from "@/ui/components/StatusPill";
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
import type { TabId } from "../pages/types";
import { AccountMenu } from "./AccountMenu";
import { useSelectedServer } from "../lib/hooks";

type NavItem = {
  id: TabId;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

const SERVER_NAV_ITEMS: NavItem[] = [
  { id: "Server", label: "Server", icon: RoundServerX1 },
  { id: "Console", label: "Console", icon: RoundTerminal },
  { id: "Players", label: "Players", icon: RoundPeople },
  { id: "Mods", label: "Mods", icon: RoundCompass },
  { id: "Files", label: "Files", icon: RoundFolderCopy },
  { id: "World", label: "World", icon: RoundLayers },
  { id: "Backups", label: "Backups", icon: RoundSaveAll },
];

const SYSTEM_NAV_ITEMS: NavItem[] = [
  { id: "Connection", label: "Connection", icon: RoundWifi },
  { id: "Tinker", label: "Tinker", icon: TinkerDash },
];

function useAppBranding() {
  const [icon, setIcon] = useState(stableIcon);
  const [releaseChannel, setReleaseChannel] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getIdentifier().then((id) => {
      if (!active) return;


      if (id.endsWith(".beta")) {
        setIcon(betaIcon);
        setReleaseChannel("beta")
        getVersion().then((v) => {
          if (active) setVersion(v);
        });


      } else if (id.endsWith(".dev")) {
        setIcon(betaIcon);
        setReleaseChannel("dev")
        getVersion().then((v) => {
          if (active) setVersion(v);
        });


      } else {
        setIcon(stableIcon);
        setReleaseChannel("")
        getVersion().then((v) => {
          if (active) setVersion(v);
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { icon, releaseChannel, version };
}

export interface AppSidebarProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
}

export function AppSidebar({ activeTab, onNavigate }: AppSidebarProps) {
  const { status } = useAgent();
  const account = useAccount();
  const { icon, releaseChannel, version } = useAppBranding();
  const isMac = platform() === "macos";
  const connected = status === "connected";
  const { server } = useSelectedServer();

  return (
    <Sidebar collapsible="none" className="border-r border-[#1a1e23] bg-[#101317]">
      <SidebarHeader
        data-tauri-drag-region
        className={`h-[60px] justify-center border-b border-[#1a1e23] px-3 ${isMac ? "pl-18" : ""}`}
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
                <span className="truncate font-['Inter'] text-[12px] font-bold tracking-tight text-white opacity-50">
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
                      className="h-9 rounded-lg px-2.5 text-[13px] font-medium text-[#9aa2ae] transition-colors hover:bg-[#1a1e23] hover:text-white data-active:bg-[#1d232b] data-active:text-white"
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.id === "Connection" ? (
                        <span
                          className={`size-2 shrink-0 rounded-full group-data-[collapsible=icon]:hidden ${
                            connected ? "bg-[#22c55e]" : "bg-[#6b7280]"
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

        <SidebarSeparator className="mx-2 my-1 bg-[#1a1e23]" />

        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-[#7a828e] select-none">
            {server?.name || "SERVER"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {SERVER_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.label}
                      onClick={() => onNavigate(item.id)}
                      className="h-9 rounded-lg px-2.5 text-[13px] font-medium text-[#9aa2ae] transition-colors hover:bg-[#1a1e23] hover:text-white data-active:bg-[#1d232b] data-active:text-white"
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-[#1a1e23] p-2">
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
