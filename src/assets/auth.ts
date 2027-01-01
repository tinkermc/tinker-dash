
import { isTauri } from "@tauri-apps/api/core";
import { createAuthClient } from "better-auth/react";
import {
  asTauriClient,
  withTauri,
} from "tauri-plugin-better-auth/client";

const baseOptions = { baseURL: "https://api.tinkermc.com/api/auth" };

// The browser demo has no Tauri auth bridge, so it stays signed out.
export const authClient = isTauri()
  ? asTauriClient(
      createAuthClient(
        withTauri(baseOptions) as Parameters<typeof createAuthClient>[0],
      ),
    )
  : {
      useSession: () => ({ data: null, isPending: false }),
    };
