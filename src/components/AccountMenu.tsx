// The avatar in the header's top-right corner and the account menu it opens.
// Pure presentation: account data and actions come in as props (see
// lib/account.ts for the state). Built on Radix's dropdown menu (via
// @subframe/core), which handles focus, arrow keys, Escape and outside clicks.
import * as SubframeCore from "@subframe/core";
import { useState, type ReactNode } from "react";
import type { AccountProfile, AccountStatus } from "../lib/account";
import { useUi } from "../lib/UiContext";
import { twClassNames } from "@/ui/utils";
import PlusSparkle from "@/ui/icons/PlusSparkle";
import SignOut from "@/ui/icons/RoundLogOut";
import User from "@/ui/icons/RoundPerson";
import Check from "@/ui/icons/RoundCheck";
import Cloud from "@/ui/icons/TinkerCloud";
import Login from "@/ui/icons/RoundLogIn";
import { Gear, RoundUpgrade } from "@/ui/index";
import { onSettingsClick } from "@/ui/components/AppHeader/AppHeader";
import RoundCompareArrows from "@/ui/icons/RoundCompareArrows";
import RoundImage from "@/ui/icons/RoundImage";
import RoundRemoveRedEye from "@/ui/icons/RoundRemoveRedEye";


const Menu = SubframeCore.DropdownMenu;

export interface AccountMenuProps {
  status: AccountStatus;
  account: AccountProfile | null;
  knownAccounts: AccountProfile[];
  multipleAccounts: boolean;
  busy?: boolean;
  variant?: "avatar" | "sidebar";
  onSignIn: () => void;
  onAddAccount: () => void;
  onSwitchAccount: (accountId: string) => void;
  onSettings: () => void;
  onTinkerCloud: () => void;
  onTinkerPlus: () => void;
  onSignOut: () => void;
}

// ---- Pieces ----------------------------------------------------------------

/** Circular profile picture, falling back to a user icon. */
export function AccountAvatar({ account, size }: { account: AccountProfile | null; size: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState<string | null>(null);
  const box = size === "lg" ? "h-10 w-10 text-[20px]" : size === "md" ? "h-8 w-8 text-[16px]" : "h-7 w-7 text-[14px]";
  const image = account?.image && failed !== account.image ? account.image : null;
  return (
    <span
      className={`flex ${box} flex-none items-center justify-center overflow-hidden rounded-full bg-skeleton text-[#c4c9d1]`}
    >
      {image ? (
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(image)}
        />
      ) : (
        <User />
      )}
    </span>
  );
}

const itemClass =
  "flex h-9 w-full cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-2.5 font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#e5e7eb] outline-none " +
  "data-[highlighted]:bg-hover data-[state=open]:bg-hover active:bg-hover-strong data-[disabled]:cursor-default data-[disabled]:text-[#7a828e]";

function Item({
  icon,
  children,
  hint,
  tone = "default",
  disabled,
  onSelect,
}: {
  icon: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "danger" | "purple" | "sky" | "emerald";
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <Menu.Item
      disabled={disabled}
      onSelect={onSelect}
      className={twClassNames(
        itemClass,
        { "text-[#fca5a5] data-[highlighted]:bg-danger-soft-hover": tone === "danger" },
        { "text-[#C4B5FD] data-[highlighted]:bg-purple-hover": tone === "purple" },
        { "text-[#7DD3FC] data-[highlighted]:bg-info-hover": tone === "sky" },
        { "text-[#4ade80] data-[highlighted]:bg-success-soft": tone === "emerald" }
      )}
    >
      {icon}
      <span className="grow truncate">{children}</span>
      {hint ? <span className="flex-none text-[12px] font-[400] text-[#7a828e]">{hint}</span> : null}
    </Menu.Item>
  );
}

const Divider = () => <Menu.Separator className="my-1 h-px bg-divider" />;

const contentClass =
  "z-50 flex flex-col rounded-xl border border-solid border-stroke-strong bg-card p-1.5 shadow-[0px_16px_48px_-8px_#000000] outline-none";

// ---- Menu --------------------------------------------------------------------

export function AccountMenu({
  status,
  account,
  knownAccounts,
  multipleAccounts,
  busy = false,
  variant = "avatar",
  onSignIn,
  onAddAccount,
  onSwitchAccount,
  onTinkerCloud,
  onTinkerPlus,
  onSignOut,
}: AccountMenuProps) {
  // Moved inside the component so React hooks work properly
  const { hasUpdate, updateVersion, isDownloadingUpdate, triggerUpdateNow, openThemes, streamerMode, setStreamerMode } = useUi();

  const signedIn = status === "signed-in" && account !== null;
  const label = signedIn ? `Account menu, signed in as ${account.name}` : "Account menu, not signed in";
  const isSidebar = variant === "sidebar";

  return (
    <Menu.Root>
      {isSidebar ? (
        <Menu.Trigger
          aria-label={label}
          title={signedIn ? (streamerMode ? "Account menu" : account.email) : "Not signed in"}
          className="group relative flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-2 text-left outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-brand/40 data-[state=open]:bg-nav-active"
        >
          <div className="relative flex-none">
            {status === "loading" ? (
              <span className="block h-8 w-8 animate-pulse rounded-full bg-skeleton" />
            ) : (
              <AccountAvatar account={signedIn ? account : null} size="md" />
            )}
            {hasUpdate && (
              <span
                aria-label="1 update available"
                className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-brand font-['Inter'] text-[9px] font-[700] leading-none text-[#052e16] ring-2 ring-app"
              >
                1
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate font-['Inter'] text-[13px] font-[600] text-[#ffffff] sensitive-blur">
              {signedIn ? account.name : status === "loading" ? "Checking account…" : "Not signed in"}
            </span>
            <span className="truncate font-['Inter'] text-[11px] font-[400] text-[#7a828e] sensitive-blur">
              {signedIn ? account.email : "Click to sign in"}
            </span>
          </div>
        </Menu.Trigger>
      ) : (
        <Menu.Trigger
          aria-label={label}
          title={signedIn ? (streamerMode ? "Account menu" : account.email) : "Not signed in"}
          className="group relative ml-1 flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full border border-solid border-stroke-strong bg-hover outline-none transition-[border-color,transform] hover:border-stroke-hover active:scale-95 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/40 data-[state=open]:border-brand"
        >
          {status === "loading" ? (
            <span className="h-10 w-10 animate-pulse rounded-full bg-skeleton" />
          ) : (
            <AccountAvatar account={signedIn ? account : null} size="lg" />
          )}

          {}
          {hasUpdate && (
            <span
              aria-label="1 update available"
              className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-brand font-['Inter'] text-[11px] font-[700] leading-none text-[#052e16] ring-2 ring-card"
            >
              1
            </span>
          )}
        </Menu.Trigger>
      )}

      <Menu.Portal>
        <Menu.Content
          side={isSidebar ? "right" : "bottom"}
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={`${contentClass} w-72`}
        >
          {/* Account identity */}
          <Menu.Label className="flex items-center gap-3 px-2.5 pt-2 pb-2.5">
            <AccountAvatar account={signedIn ? account : null} size="lg" />
            <div className="flex min-w-0 grow flex-col">
              <span className="truncate font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff] sensitive-blur">
                {signedIn ? account.name : status === "loading" ? "Checking your account…" : "Not signed in"}
              </span>
              <span className="truncate font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e] sensitive-blur">
                {signedIn ? account.email : "Sign in to use your Tinker account"}
              </span>
            </div>
          </Menu.Label>

          {/* Update Tinker! Option (Shown when an update is pending/skipped) */}
          {hasUpdate && (
            <>
              <Divider />
              <Menu.Group>
                <Item
                  tone="emerald"
                  disabled={isDownloadingUpdate}
                  hint={updateVersion ? `v${updateVersion}` : undefined}
                  icon={
                    <RoundUpgrade/>
                  }
                  onSelect={triggerUpdateNow}
                >
                  {isDownloadingUpdate ? "Updating Tinker…" : "Update Tinker"}
                </Item>
              </Menu.Group>
            </>
          )}

          <Divider />

          {/* Account actions */}
          {signedIn ? (
            <Menu.Group>
              <Menu.Sub>
                <Menu.Portal>
                  <Menu.SubContent sideOffset={6} alignOffset={-6} collisionPadding={12} className={`${contentClass} w-64`}>
                    <Menu.Label className="px-2.5 pt-1.5 pb-1 font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#7a828e]">
                      Accounts on this device
                    </Menu.Label>
                    <Menu.RadioGroup value={account.id} onValueChange={onSwitchAccount}>
                      {knownAccounts.map((known) => (
                        <Menu.RadioItem key={known.id} value={known.id} className={twClassNames(itemClass, "h-auto py-2")}>
                          <AccountAvatar account={known} size="md" />
                          <span className="flex min-w-0 grow flex-col">
                            <span className="truncate text-[14px] font-[500] leading-[20px] text-[#ffffff]">{known.name}</span>
                            <span className="truncate text-[12px] font-[400] leading-[16px] text-[#7a828e]">{known.email}</span>
                          </span>
                          <Menu.ItemIndicator className="flex flex-none text-[16px] text-[#22c55e]">
                            <Check />
                          </Menu.ItemIndicator>
                        </Menu.RadioItem>
                      ))}
                    </Menu.RadioGroup>
                    {!multipleAccounts ? (
                      <p className="px-2.5 pt-1 pb-1.5 font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                        Only one account can be signed in at a time for now.
                      </p>
                    ) : null}
                  </Menu.SubContent>
                </Menu.Portal>
              </Menu.Sub>
              <Item
                icon={<RoundCompareArrows />}
                disabled={busy}
                onSelect={onAddAccount}
              >
                Switch account
              </Item>
              <Item icon={<Gear />} onSelect={onSettingsClick}>
                Settings
              </Item>
            </Menu.Group>
          ) : (
            <Item icon={<Login />} disabled={busy || status === "loading"} onSelect={onSignIn}>
              {busy ? "Opening your browser…" : "Sign in"}
            </Item>
          )}

          <Divider />

          {/* Appearance */}
          <Item icon={<RoundImage />} onSelect={openThemes}>
            Theme
          </Item>
          <Menu.CheckboxItem
            checked={streamerMode}
            onCheckedChange={(checked) => setStreamerMode(checked === true)}
            title="Blur sensitive text until you hover over it"
            className={twClassNames(itemClass)}
          >
            <RoundRemoveRedEye />
            <span className="grow truncate">Streamer mode</span>
            <Menu.ItemIndicator className="flex flex-none text-[16px] text-[#22c55e]">
              <Check />
            </Menu.ItemIndicator>
          </Menu.CheckboxItem>

          <Divider />

          {/* Additional actions */}
          <Item icon={<Cloud />} tone="sky" onSelect={onTinkerCloud}>
            Tinker Cloud
          </Item>
          <Item icon={<PlusSparkle />} tone="purple" onSelect={onTinkerPlus}>
            Tinker Plus
          </Item>
          {signedIn ? (
            <Item icon={<SignOut />} tone="danger" disabled={busy} onSelect={onSignOut}>
              Sign out
            </Item>
          ) : null}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
