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

export async function revealInFolder(path: string) {
  const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
  await revealItemInDir(path);
}
