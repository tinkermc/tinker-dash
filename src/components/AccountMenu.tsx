// The avatar in the header's top-right corner and the account menu it opens.
// Pure presentation: account data and actions come in as props (see
// lib/account.ts for the state). Built on Radix's dropdown menu (via
// @subframe/core), which handles focus, arrow keys, Escape and outside clicks.
import * as SubframeCore from "@subframe/core";
import { useState, type ReactNode } from "react";
import type { AccountProfile, AccountStatus } from "../lib/account";
import { twClassNames } from "@/ui/utils";

const Menu = SubframeCore.DropdownMenu;

export interface AccountMenuProps {
  status: AccountStatus;
  account: AccountProfile | null;
  knownAccounts: AccountProfile[];
  multipleAccounts: boolean;
  busy?: boolean;
  onSignIn: () => void;
  onAddAccount: () => void;
  onSwitchAccount: (accountId: string) => void;
  onAccountSettings: () => void;
  onTinkerCloud: () => void;
  onSignOut: () => void;
}

// ---- Lucide icons (inlined so no icon package is added) -------------------

function LucideIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icons = {
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  userPlus: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" x2="19" y1="8" y2="14" />
      <line x1="22" x2="16" y1="11" y2="11" />
    </>
  ),
  settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  cloud: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  logOut: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </>
  ),
  logIn: (
    <>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" x2="3" y1="12" y2="12" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
};

// ---- Pieces ----------------------------------------------------------------

/** Circular profile picture, falling back to a user icon. */
export function AccountAvatar({ account, size }: { account: AccountProfile | null; size: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState<string | null>(null);
  const box = size === "lg" ? "h-10 w-10 text-[20px]" : size === "md" ? "h-8 w-8 text-[16px]" : "h-7 w-7 text-[14px]";
  const image = account?.image && failed !== account.image ? account.image : null;
  return (
    <span
      className={`flex ${box} flex-none items-center justify-center overflow-hidden rounded-full bg-[#232830] text-[#c4c9d1]`}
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
        <LucideIcon>{icons.user}</LucideIcon>
      )}
    </span>
  );
}

const itemClass =
  "flex h-9 w-full cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-2.5 font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#e5e7eb] outline-none " +
  "data-[highlighted]:bg-[#1a1e23] data-[state=open]:bg-[#1a1e23] active:bg-[#20252c] data-[disabled]:cursor-default data-[disabled]:text-[#7a828e]";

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
  tone?: "default" | "danger";
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <Menu.Item
      disabled={disabled}
      onSelect={onSelect}
      className={twClassNames(itemClass, { "text-[#fca5a5] data-[highlighted]:bg-[#2a1416]": tone === "danger" })}
    >
      <LucideIcon className={`flex-none text-[16px] ${tone === "danger" ? "text-[#f87171]" : "text-[#7a828e]"}`}>
        {icon}
      </LucideIcon>
      <span className="grow truncate">{children}</span>
      {hint ? <span className="flex-none text-[12px] font-[400] text-[#7a828e]">{hint}</span> : null}
    </Menu.Item>
  );
}

const Divider = () => <Menu.Separator className="my-1 h-px bg-[#1f242b]" />;

const contentClass =
  "z-50 flex flex-col rounded-xl border border-solid border-[#2a3038] bg-[#111418] p-1.5 shadow-[0px_16px_48px_-8px_#000000] outline-none";

// ---- Menu --------------------------------------------------------------------

export function AccountMenu({
  status,
  account,
  knownAccounts,
  multipleAccounts,
  busy = false,
  onSignIn,
  onAddAccount,
  onSwitchAccount,
  onAccountSettings,
  onTinkerCloud,
  onSignOut,
}: AccountMenuProps) {
  const signedIn = status === "signed-in" && account !== null;
  const label = signedIn ? `Account menu, signed in as ${account.name}` : "Account menu, not signed in";

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        title={signedIn ? account.email : "Not signed in"}
        className="group ml-1 flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full border border-solid border-[#2a3038] bg-[#1a1e23] outline-none transition-[border-color,transform] hover:border-[#3a414b] active:scale-95 focus-visible:border-[#22c55e] focus-visible:ring-2 focus-visible:ring-[#22c55e66] data-[state=open]:border-[#22c55e]"
      >
        {status === "loading" ? (
          <span className="h-10 w-10 animate-pulse rounded-full bg-[#232830]" />
        ) : (
          <AccountAvatar account={signedIn ? account : null} size="lg" />
        )}
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Content side="bottom" align="end" sideOffset={8} collisionPadding={12} className={`${contentClass} w-72`}>
          {/* Account identity */}
          <Menu.Label className="flex items-center gap-3 px-2.5 pt-2 pb-2.5">
            <AccountAvatar account={signedIn ? account : null} size="lg" />
            <div className="flex min-w-0 grow flex-col">
              <span className="truncate font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                {signedIn ? account.name : status === "loading" ? "Checking your account…" : "Not signed in"}
              </span>
              <span className="truncate font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                {signedIn ? account.email : "Sign in to use your Tinker account"}
              </span>
            </div>
            {signedIn ? (
              <span className="flex flex-none items-center gap-1 rounded-full border border-solid border-[#22c55e40] bg-[#0f2418] px-2 py-0.5 font-['Inter'] text-[11px] font-[600] leading-[16px] text-[#86efac]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                Active
              </span>
            ) : null}
          </Menu.Label>

          <Divider />

          {/* Account actions */}
          {signedIn ? (
            <Menu.Group>
              <Menu.Sub>
                <Menu.SubTrigger className={itemClass}>
                  <LucideIcon className="flex-none text-[16px] text-[#7a828e]">{icons.users}</LucideIcon>
                  <span className="grow">Switch account</span>
                  <LucideIcon className="flex-none text-[16px] text-[#7a828e]">{icons.chevronRight}</LucideIcon>
                </Menu.SubTrigger>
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
                            <LucideIcon>{icons.check}</LucideIcon>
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
                icon={icons.userPlus}
                disabled={busy}
                hint={multipleAccounts ? undefined : "Replaces current"}
                onSelect={onAddAccount}
              >
                Add account
              </Item>
              <Item icon={icons.settings} onSelect={onAccountSettings}>
                Account settings
              </Item>
            </Menu.Group>
          ) : (
            <Item icon={icons.logIn} disabled={busy || status === "loading"} onSelect={onSignIn}>
              {busy ? "Opening your browser…" : "Sign in"}
            </Item>
          )}

          <Divider />

          {/* Additional actions */}
          <Item icon={icons.cloud} onSelect={onTinkerCloud}>
            Tinker Cloud
          </Item>
          {signedIn ? (
            <Item icon={icons.logOut} tone="danger" disabled={busy} onSelect={onSignOut}>
              Sign out
            </Item>
          ) : null}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
