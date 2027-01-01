// JSON theme support.
//
// Bundled themes live in src/themes/*.json and are picked up automatically by
// Vite. Users can also import a theme JSON from the Themes dialog; imported
// themes are saved in localStorage.
import defaultThemeJson from "../themes/default.json";
import { readPref, writePref } from "./prefs";

export type ThemeDefinition = {
  id: string;
  name: string;
  author?: string;
  description?: string;
  version?: string;
  colors: Record<string, string>;
};

const SELECTED_THEME_KEY = "tinker.themeId";
const CUSTOM_THEMES_KEY = "tinker.customThemes";

const defaultTheme = defaultThemeJson as ThemeDefinition;
export const DEFAULT_THEME_ID = defaultTheme.id;
export const DEFAULT_COLORS: Record<string, string> = Object.freeze({ ...defaultTheme.colors });

const COLOR_VALUE = /^[#(),.%/\sa-zA-Z0-9+-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function optionalText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text ? text.slice(0, max) : undefined;
}

/** Validate raw JSON and return a normalized theme definition. */
export function parseTheme(input: unknown, fallbackName = "Imported theme"): ThemeDefinition {
  if (!isRecord(input)) throw new Error("Theme file must contain a JSON object.");
  if (!isRecord(input.colors)) throw new Error('Theme file needs a "colors" object.');
  if (Object.keys(input.colors).length === 0) {
    throw new Error('Theme file needs at least one color in "colors".');
  }

  const colors: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(input.colors)) {
    const key = rawKey.startsWith("--") ? rawKey : `--${rawKey}`;
    if (!/^--[A-Za-z0-9_-]+$/.test(key)) {
      throw new Error(`Invalid color token name "${rawKey}".`);
    }
    if (typeof rawValue !== "string") throw new Error(`Color "${rawKey}" must be a string.`);
    const value = rawValue.trim();
    if (
      !value ||
      value.length > 120 ||
      /[;{}<>]/.test(value) ||
      /url\s*\(/i.test(value) ||
      !COLOR_VALUE.test(value)
    ) {
      throw new Error(`Color "${rawKey}" is not a valid CSS color.`);
    }
    colors[key] = value;
  }

  const name = optionalText(input.name, 80) ?? fallbackName;
  const rawId = optionalText(input.id, 64);
  const id = rawId ? slugify(rawId) : slugify(name);
  if (!id) throw new Error('Theme needs an "id" (or a "name" that can be made into one).');

  const theme: ThemeDefinition = { id, name, colors };
  const author = optionalText(input.author, 80);
  const description = optionalText(input.description, 300);
  const version = optionalText(input.version, 32);
  if (author) theme.author = author;
  if (description) theme.description = description;
  if (version) theme.version = version;
  return theme;
}

export function parseThemeFile(text: string, fileName?: string): ThemeDefinition {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const fallbackName = fileName ? fileName.replace(/\.json$/i, "") : "Imported theme";
  return parseTheme(raw, fallbackName);
}

const bundledModules = import.meta.glob(
  ["../themes/*.json", "!../themes/theme.template.json"],
  {
    eager: true,
    import: "default",
  },
) as Record<string, unknown>;

let bundledCache: ThemeDefinition[] | null = null;

export function getBundledThemes(): ThemeDefinition[] {
  if (bundledCache) return bundledCache;
  const themes: ThemeDefinition[] = [];
  const seen = new Set<string>();
  for (const [path, raw] of Object.entries(bundledModules)) {
    try {
      const fallback = path.split("/").pop()?.replace(/\.json$/i, "") ?? "Theme";
      const theme = parseTheme(raw, fallback);
      if (seen.has(theme.id)) {
        console.warn(`Skipping ${path}: duplicate theme id "${theme.id}".`);
        continue;
      }
      seen.add(theme.id);
      themes.push(theme);
    } catch (error) {
      console.warn(`Skipping theme ${path}:`, error);
    }
  }
  if (!themes.some((theme) => theme.id === DEFAULT_THEME_ID)) {
    themes.unshift(defaultTheme);
  }
  themes.sort((a, b) => {
    if (a.id === DEFAULT_THEME_ID) return -1;
    if (b.id === DEFAULT_THEME_ID) return 1;
    return a.name.localeCompare(b.name);
  });
  bundledCache = themes;
  return themes;
}

export function getDefaultTheme(): ThemeDefinition {
  return getBundledThemes().find((theme) => theme.id === DEFAULT_THEME_ID) ?? defaultTheme;
}

export function getCustomThemes(): ThemeDefinition[] {
  const saved = readPref<unknown>(CUSTOM_THEMES_KEY, []);
  if (!Array.isArray(saved)) return [];
  const themes: ThemeDefinition[] = [];
  for (const raw of saved) {
    try {
      themes.push(parseTheme(raw));
    } catch (error) {
      console.warn("Ignoring invalid saved theme:", error);
    }
  }
  return themes;
}

export function getAllThemes(): ThemeDefinition[] {
  const bundled = getBundledThemes();
  const bundledIds = new Set(bundled.map((theme) => theme.id));
  const custom = getCustomThemes().filter((theme) => !bundledIds.has(theme.id));
  return [...bundled, ...custom];
}

export function isCustomTheme(id: string): boolean {
  return !getBundledThemes().some((theme) => theme.id === id);
}

/** Save (or replace) an imported theme. Built-in ids are reserved. */
export function saveCustomTheme(theme: ThemeDefinition): void {
  if (getBundledThemes().some((builtin) => builtin.id === theme.id)) {
    throw new Error(
      `The theme id "${theme.id}" is used by a built-in theme. Change the "id" in your JSON file.`,
    );
  }
  const next = [...getCustomThemes().filter((item) => item.id !== theme.id), theme];
  writePref(CUSTOM_THEMES_KEY, next);
}

export function removeCustomTheme(id: string): void {
  const next = getCustomThemes().filter((item) => item.id !== id);
  writePref(CUSTOM_THEMES_KEY, next);
}

export function getActiveThemeId(): string {
  return readPref<string>(SELECTED_THEME_KEY, DEFAULT_THEME_ID);
}

/** Apply a theme's CSS variables to the document root. */
export function applyTheme(theme: ThemeDefinition): void {
  const root = document.documentElement;
  const merged = { ...DEFAULT_COLORS, ...theme.colors };
  for (const [key, value] of Object.entries(merged)) {
    root.style.setProperty(key, value);
  }
}

/** Select, apply and remember a theme by id. Falls back to the default. */
export function selectTheme(id: string): ThemeDefinition {
  const themes = getAllThemes();
  const theme =
    themes.find((item) => item.id === id) ??
    themes.find((item) => item.id === DEFAULT_THEME_ID) ??
    defaultTheme;
  applyTheme(theme);
  writePref(SELECTED_THEME_KEY, theme.id);
  return theme;
}

/** Called once at startup before React renders. */
export function initTheme(): ThemeDefinition {
  return selectTheme(getActiveThemeId());
}

export function serializeTheme(theme: ThemeDefinition): string {
  const mergedColors = { ...DEFAULT_COLORS, ...theme.colors };
  return JSON.stringify({ ...theme, colors: mergedColors }, null, 2) + "\n";
}
