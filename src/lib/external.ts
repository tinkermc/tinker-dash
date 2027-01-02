// Opening links and saving/copying text, in a way that works both inside the
// Tauri app and in a normal browser (npm run dev).
import { invoke, isTauri } from "@tauri-apps/api/core";

export async function openExternal(url: string) {
  if (isTauri()) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older web views: fall back to the old copy trick.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) throw new Error("Couldn't copy to the clipboard.");
  }
}

// Saves text to the user's Downloads folder. In Tauri this returns the saved
// path so the UI can reveal it; the browser fallback returns null.
export async function downloadText(fileName: string, text: string): Promise<string | null> {
  if (isTauri()) {
    return invoke<string>("save_text_download", { fileName, content: text });
  }

  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return null;
}

// Saves binary data (such as an exported .mrpack) to the Downloads folder.
export async function downloadBytes(
  fileName: string,
  bytes: Uint8Array,
  mimeType = "application/octet-stream",
): Promise<string | null> {
  if (isTauri()) {
    return invoke<string>("save_bytes_download", {
      fileName,
      content: Array.from(bytes),
    });
  }

  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const url = URL.createObjectURL(new Blob([buffer], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return null;
}

export function pickFile(accept: string): Promise<{ name: string; bytes: Uint8Array } | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";
    let settled = false;
    const finish = (value: { name: string; bytes: Uint8Array } | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      file
        .arrayBuffer()
        .then((buffer) => finish({ name: file.name, bytes: new Uint8Array(buffer) }))
        .catch(() => finish(null));
    });
    // The browser doesn't fire an event when the picker is dismissed, so
    // resolve once focus returns to the window without a selection.
    window.addEventListener(
      "focus",
      () => {
        window.setTimeout(() => {
          if (!input.files || input.files.length === 0) finish(null);
        }, 500);
      },
      { once: true },
    );
    document.body.appendChild(input);
    input.click();
  });
}

export async function revealInFolder(path: string) {
  const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
  await revealItemInDir(path);
}
