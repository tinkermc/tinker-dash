
import { createAuthClient } from "better-auth/react";
import {
  asTauriClient,
  withTauri,
} from "tauri-plugin-better-auth/client";

export const authClient = asTauriClient(
  createAuthClient(
    withTauri({
      baseURL: "https://api.tinkermc.com/api/auth",
    }) as Parameters<typeof createAuthClient>[0],
  ),
);
