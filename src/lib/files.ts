// Edit server files directly through the Agent's existing FileService.
// AgentProvider keeps the active connection and selected server in sync, so
// any page can import { editFile } and update properties without passing
// clients around:
//
//   await editFile("server.properties", { "max-players": 20, motd: "Hello" });
//
// Relative paths resolve against the selected server's folder. Absolute paths
// are used as-is. Supports .properties (key=value lines, preserving comments
// and order) and .json (recursive object merge).
import type { AgentClients } from "./agent";

let activeClients: AgentClients | null = null;
let activeServerRoot = "";

// Called by AgentProvider whenever the connection or selected server changes.
export function setFileContext(context: {
  clients: AgentClients | null;
  serverRoot: string;
}) {
  activeClients = context.clients;
  activeServerRoot = context.serverRoot;
}

export type EditFileResult = {
  path: string; // the full path that was edited
  content: string; // the file's content after the edit
  changed: boolean; // false when every property already had that value
};

export type FileChanges = Record<string, string | number | boolean | null | undefined | object>;

function normalizeRoot(root: string): string {
  const slash = root.trim().replace(/\\/g, "/");
  if (!slash) return "";
  if (slash === "/") return "/";
  return slash.replace(/\/+$/, "");
}

function resolvePath(filePath: string): string {
  const raw = filePath.trim();
  if (!raw) throw new Error("A file path is required.");
  const path = raw.replace(/\\/g, "/");
  const root = normalizeRoot(activeServerRoot);
  const isAbsolute = /^(\/|[A-Za-z]:\/)/.test(path);

  if (root && (path === root || path.startsWith(`${root === "/" ? "" : root}/`))) {
    return path;
  }
  if (isAbsolute) return path;
  if (!root) throw new Error("No server is selected.");

  const relative = path.replace(/^(\.\/)+/, "");
  if (!relative) throw new Error("A file path is required.");
  return root === "/" ? `/${relative}` : `${root}/${relative}`;
}

// ---- .properties -----------------------------------------------------------

type ParsedPropertyLine = {
  indent: string;
  keyRaw: string;
  key: string;
  sep: string;
  value: string;
};

// Matches `key=value`, `key: value`, and `key value`, keeping the original
// indentation/separator so untouched formatting stays intact.
const PROPERTY_LINE = /^(\s*)([^=:#!\s]+)(\s*[=:]\s*|\s+)?(.*)$/;

function parsePropertyLine(line: string): ParsedPropertyLine | null {
  if (!line.trim() || /^\s*[#!]/.test(line)) return null;
  const match = PROPERTY_LINE.exec(line);
  if (!match) return null;
  const [, indent, keyRaw, rawSep, value] = match;
  return {
    indent,
    keyRaw,
    key: keyRaw,
    sep: rawSep ?? "=",
    value: value ?? "",
  };
}

function formatPropertyValue(value: unknown): string {
  if (typeof value === "string") {
    return value.replace(/\r/g, "\\r").replace(/\n/g, "\\n");
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function editProperties(
  content: string,
  changes: Record<string, unknown>,
): { content: string; changed: boolean } {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const trailingNewline = content.endsWith("\n");
  const body = content.replace(/\r?\n$/, "");
  const lines = body === "" ? [] : body.split(/\r?\n/);

  const seen = new Set<string>();
  const nextLines: string[] = [];
  let changed = false;

  for (const line of lines) {
    const parsed = parsePropertyLine(line);
    if (!parsed || !Object.prototype.hasOwnProperty.call(changes, parsed.key)) {
      nextLines.push(line);
      continue;
    }

    seen.add(parsed.key);
    const nextValue = changes[parsed.key];
    if (nextValue === undefined) {
      nextLines.push(line);
      continue;
    }
    if (nextValue === null) {
      // null removes the property.
      changed = true;
      continue;
    }

    const formatted = formatPropertyValue(nextValue);
    if (parsed.value === formatted) {
      nextLines.push(line);
      continue;
    }

    changed = true;
    // Keep the original key spelling, indentation and separator.
    nextLines.push(`${parsed.indent}${parsed.keyRaw}${parsed.sep}${formatted}`);
  }

  // Append properties that weren't in the file yet.
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === null || seen.has(key)) continue;
    changed = true;
    nextLines.push(`${key}=${formatPropertyValue(value)}`);
  }

  if (!changed) return { content, changed: false };
  const joined = nextLines.join(eol);
  return {
    content: joined && trailingNewline ? `${joined}${eol}` : joined,
    changed: true,
  };
}

// ---- .json -----------------------------------------------------------------

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (typeof a !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => valuesEqual(item, b[i]));
  }
  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const aKeys = Object.keys(aObj);
  const bKeys = Object.keys(bObj);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every(
    (key) => Object.prototype.hasOwnProperty.call(bObj, key) && valuesEqual(aObj[key], bObj[key]),
  );
}

function mergeJson(
  target: Record<string, unknown>,
  changes: Record<string, unknown>,
): { result: Record<string, unknown>; changed: boolean } {
  let changed = false;
  const result: Record<string, unknown> = { ...target };
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    const current = result[key];
    if (isPlainObject(value) && isPlainObject(current)) {
      const nested = mergeJson(current, value);
      if (nested.changed) {
        result[key] = nested.result;
        changed = true;
      }
    } else if (!valuesEqual(current, value)) {
      result[key] = value;
      changed = true;
    }
  }
  return { result, changed };
}

function editJson(
  content: string,
  changes: Record<string, unknown>,
): { content: string; changed: boolean } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("This file isn't valid JSON.");
  }
  if (!isPlainObject(parsed)) {
    throw new Error("editFile can only update JSON objects.");
  }

  const { result, changed } = mergeJson(parsed, changes);
  if (!changed) return { content, changed: false };

  const indentMatch = /\n([ \t]+)"/.exec(content);
  const next = JSON.stringify(result, null, indentMatch ? indentMatch[1] : 2);
  return {
    content: content.endsWith("\n") ? `${next}\n` : next,
    changed: true,
  };
}

// ---- Public API ------------------------------------------------------------

// Update properties in a server file without needing a new Agent endpoint.
// - .properties: set `key=value`; pass null to remove a key.
// - .json: merge the object into the file's JSON object (recursively for
//   nested plain objects).
// Resolves when the Agent confirms the write. Returns the edited content.
export async function editFile(
  filePath: string,
  changes: FileChanges,
): Promise<EditFileResult> {
  const clients = activeClients;
  if (!clients) throw new Error("Not connected to an Agent.");
  if (!isPlainObject(changes)) throw new Error("Changes must be an object.");

  const path = resolvePath(filePath);
  const lowerPath = path.toLowerCase();
  if (!lowerPath.endsWith(".properties") && !lowerPath.endsWith(".json")) {
    throw new Error("editFile can only edit .properties and .json files.");
  }

  const file = await clients.files.readFile({ path });
  const edited = lowerPath.endsWith(".properties")
    ? editProperties(file.content, changes)
    : editJson(file.content, changes);

  if (!edited.changed) {
    return { path, content: file.content, changed: false };
  }

  const written = await clients.files.writeFile({ path, content: edited.content });
  if (written.error) throw new Error(written.error);
  return { path, content: edited.content, changed: true };
}
