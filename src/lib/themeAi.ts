// Generate a Tinker theme JSON from a screenshot using the task-routed
// Tinker AI API at https://ai.tinkermc.com.
import { AiApiError, postAiTask } from "./ai";
import { getBundledThemes, parseTheme, type ThemeDefinition } from "./theme";

const MAX_IMAGE_EDGE = 1568;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_MESSAGE_LENGTH = 2000;

type ScreenshotImage = {
  mime_type: "image/jpeg" | "image/webp";
  data: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function base64DecodedBytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number,
): ScreenshotImage | null {
  for (const mime of ["image/webp", "image/jpeg"] as const) {
    const dataUrl = canvas.toDataURL(mime, quality);
    if (!dataUrl.startsWith(`data:${mime}`)) continue;
    const comma = dataUrl.indexOf(",");
    if (comma < 0) continue;
    return { mime_type: mime, data: dataUrl.slice(comma + 1) };
  }
  return null;
}

async function screenshotToImage(file: File): Promise<ScreenshotImage> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a PNG, JPEG or WebP image.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that image. Try a PNG, JPEG or WebP screenshot.");
  }
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Couldn't process that image.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  for (const quality of [0.8, 0.65, 0.5]) {
    const image = encodeCanvas(canvas, quality);
    if (!image) break;
    if (base64DecodedBytes(image.data) <= MAX_IMAGE_BYTES) return image;
  }
  throw new Error("That screenshot is too large after resizing. Try a smaller image.");
}

function themePrompt(fileName: string): string {
  const safeName = fileName.slice(0, 200);
  return [
    "Create a theme inspired by the attached screenshot of another app UI.",
    "Sample its background, panels, surfaces, borders, hover/active states, and accent/status colors. Please ensure to fill in all fields from template, example: author description etc...",
    "Do not let hues or other colors from any provided theme template influence the generated colors. Derive every color from the attached screenshot; neutral surfaces should stay neutral unless the screenshot's are actually tinted.",
    `Screenshot filename: ${safeName}.`,
  ]
    .join("\n")
    .slice(0, MAX_MESSAGE_LENGTH);
}

function parseThemeResponse(data: unknown, fileName: string): ThemeDefinition {
  let content: unknown = data;
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      throw new Error("The AI returned a response that wasn't valid theme JSON.");
    }
  }

  if (isRecord(content) && !isRecord(content.colors)) {
    const colorEntries = Object.entries(content).filter(
      ([key]) => key.startsWith("--") || key.startsWith("bg-") || key.startsWith("stroke-"),
    );
    if (colorEntries.length > 0) {
      content = {
        name: fileName.replace(/\.[^.]+$/, ""),
        colors: Object.fromEntries(colorEntries),
      };
    }
  }

  // Drop unfilled template placeholders from optional metadata.
  if (isRecord(content)) {
    const cleaned = { ...content };
    for (const key of ["author", "description", "version"]) {
      const value = cleaned[key];
      if (typeof value === "string" && /^<[^>]*>$/.test(value.trim())) {
        delete cleaned[key];
      }
    }
    content = cleaned;
  }

  const fallbackName = fileName.replace(/\.[^.]+$/, "") || "Screenshot theme";
  const theme = parseTheme(content, fallbackName);
  const builtinIds = new Set(getBundledThemes().map((item) => item.id));
  if (builtinIds.has(theme.id)) theme.id = `${theme.id}-custom`;
  return theme;
}

export async function generateThemeFromScreenshot(file: File): Promise<ThemeDefinition> {
  const image = await screenshotToImage(file);
  let result: unknown;
  try {
    result = await postAiTask({
      task: "theme",
      message: themePrompt(file.name),
      image,
    });
  } catch (error) {
    if (error instanceof AiApiError) throw new Error(error.message);
    throw new Error(
      `Couldn't reach the theme AI service. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return parseThemeResponse(result, file.name);
}
