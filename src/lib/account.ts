// Account state for the header's account menu, kept apart from the menu's UI.
//
// Session data comes from the existing Better Auth client (src/assets/auth.ts,
// whose useSession() the plugin refreshes on sign-in/sign-out events). Sign-in
// and sign-out use the plugin's documented requestAuth()/signOut() exports,
// the same functions the client exposes as authClient.tauri.* (that typing is
// lost by the cast in auth.ts). The session token lives in Rust: the webview
// only ever sees the user profile, and nothing here stores tokens anywhere.
//
// Plugin limits (tauri-plugin-better-auth 0.1.7):
// - Rust holds exactly ONE session. A new sign-in replaces it and revokes the
//   previous session on the server (see the crate's controller/session.rs).
// - `listSessions`, `multiSession` and friends are refused by the bridge
//   (`TauriUnsupportedAction`), so there's no list of other signed-in accounts.
// So "Switch account" can only show the active account, and "Add account"
// means "sign in with a different account" (which signs this one out).
import { isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useState } from "react";
import {
  isTauriAuthError,
  onAuthError,
  requestAuth,
  signOut as pluginSignOut,
} from "tauri-plugin-better-auth/client";
import { authClient } from "../assets/auth";
import { copyText } from "./external";
import { notify } from "./notify";

export type AccountProfile = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

export type AccountStatus = "loading" | "signed-in" | "signed-out";

/** What the current auth setup can actually do. Flip these when the backing feature lands. */
export const ACCOUNT_CAPABILITIES = {
  /** Needs a plugin that can keep several sessions in Rust; 0.1.7 can't. */
  multipleAccounts: false,
  /** No settings page exists yet. */
  settings: false,
  /** No Tinker Cloud destination exists yet. */
  tinkerCloud: false,
} as const;

export type AccountState = {
  status: AccountStatus;
  account: AccountProfile | null;
  /** Accounts added to this app. Today: only the active one (see the note above). */
  knownAccounts: AccountProfile[];
  /** True while a sign-in or sign-out request is being started. */
  busy: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  switchAccount: (accountId: string) => Promise<void>;
  openSettings: () => void;
  openTinkerCloud: () => void;
  openTinkerPlus: () => void;
};

function errorText(error: unknown): string {
  if (isTauriAuthError(error)) return error.message;
  return error instanceof Error ? error.message : String(error);
}

export function useAccount(): AccountState {
  const { data, isPending } = authClient.useSession();
  const [busy, setBusy] = useState(false);

  // Background (deep link / loopback) sign-ins report failures as events.
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    onAuthError((error) => notify.error("Sign-in failed", error.message)).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const user = data?.user;
  const account: AccountProfile | null = user
    ? { id: user.id, name: user.name || user.email, email: user.email, image: user.image ?? null }
    : null;
  const status: AccountStatus = account ? "signed-in" : isPending ? "loading" : "signed-out";

  const signIn = useCallback(async () => {
    if (!isTauri()) {
      notify.error("Sign-in only works in the Tinker Desktop app");
      return;
    }
    setBusy(true);
    try {
      // Opens the system browser. The session arrives later through the
      // plugin's "authenticated" event, which refreshes useSession().
      const result = await requestAuth();
      if (!result.opened) {
        await copyText(result.url).catch(() => {});
        notify.info("Couldn't open your browser", "The sign-in link was copied. Paste it into a browser to continue.");
      }
    } catch (error) {
      notify.error("Couldn't start sign-in", errorText(error));
    } finally {
      setBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!isTauri()) {
      notify.error("Sign-out only works in the Tinker Dash app");
      return;
    }
    setBusy(true);
    try {
      // Signs out locally (always) and on the server (best effort).
      await pluginSignOut();
      notify.success("Signed out", "To sign in again, click your profile on the top left and choose “Sign in”.");
    } catch (error) {
      notify.error("Couldn't sign out", errorText(error));
    } finally {
      setBusy(false);
    }
  }, []);

  // INTEGRATION POINT: real switching needs several sessions held in Rust.
  const switchAccount = useCallback(async (accountId: string) => {
    if (accountId === account?.id) return;
    notify.info("Switching accounts isn't available yet", "Use “Add account” to sign in with a different account.");
  }, [account?.id]);

  // INTEGRATION POINT: route to the settings page once it exists.
  const openSettings = useCallback(() => {
    notify.info("Settings are coming soon", "Stay tuned!");
  }, []);

  // INTEGRATION POINT: open the Tinker Cloud account/subscription area once it exists.
  const openTinkerCloud = useCallback(() => {
    notify.info("Tinker Cloud is coming soon", "Stay tuned!");
  }, []);

  const openTinkerPlus = useCallback(() => {
    notify.info("Tinker Plus is coming soon", "Stay tuned!");
  }, []);

  return {
    status,
    account,
    knownAccounts: account ? [account] : [],
    busy,
    signIn,
    signOut,
    switchAccount,
    openSettings,
    openTinkerCloud,
    openTinkerPlus,
  };
}
