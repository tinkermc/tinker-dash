import { ServerType } from "../gen/tinker/v1/server_pb";

export type ModrinthLoader = "fabric" | "neoforge";

export function modrinthLoaderForServerType(type: ServerType): ModrinthLoader | null {
  switch (type) {
    case ServerType.FABRIC:
      return "fabric";
    case ServerType.NEOFORGE:
      return "neoforge";
    default:
      return null;
  }
}

export type ModrinthVersion = {
  id: string;
  project_id: string;
  name: string;
  version_number: string;
  version_type?: string;
  changelog?: string | null;
  game_versions: string[];
  loaders: string[];
  date_published: string;
  downloads?: number;
  files?: {
    filename?: string;
    primary?: boolean;
  }[];
};

export function isModrinthVersion(value: unknown): value is ModrinthVersion {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "project_id" in value &&
    typeof value.project_id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "version_number" in value &&
    typeof value.version_number === "string" &&
    "game_versions" in value &&
    Array.isArray(value.game_versions) &&
    value.game_versions.every((entry) => typeof entry === "string") &&
    "loaders" in value &&
    Array.isArray(value.loaders) &&
    value.loaders.every((entry) => typeof entry === "string") &&
    "date_published" in value &&
    typeof value.date_published === "string"
  );
}

export async function fetchModrinthVersions(
  projectId: string,
  signal?: AbortSignal,
): Promise<ModrinthVersion[]> {
  const response = await fetch(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(projectId)}/version`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Modrinth version lookup failed (HTTP ${response.status}).`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data) || !data.every(isModrinthVersion)) {
    throw new Error("Modrinth returned an unexpected version response.");
  }

  return [...data].sort(
    (a, b) => Date.parse(b.date_published) - Date.parse(a.date_published),
  );
}

export function isModrinthVersionCompatible(
  version: ModrinthVersion,
  minecraftVersion: string,
  loader: ModrinthLoader | string = "fabric",
) {
  return (
    version.game_versions.includes(minecraftVersion) &&
    version.loaders.includes(loader)
  );
}

export async function fetchCompatibleModrinthVersions(
  projectId: string,
  minecraftVersion: string,
  loader: ModrinthLoader | string = "fabric",
  signal?: AbortSignal,
): Promise<ModrinthVersion[]> {
  const versions = await fetchModrinthVersions(projectId, signal);
  return versions.filter((version) =>
    isModrinthVersionCompatible(version, minecraftVersion, loader),
  );
}

export async function findCompatibleModrinthVersion(
  projectId: string,
  minecraftVersion: string,
  loader: ModrinthLoader | string = "fabric",
): Promise<string> {
  const versions = await fetchCompatibleModrinthVersions(
    projectId,
    minecraftVersion,
    loader,
  );
  const version = versions[0];
  if (!version) {
    const loaderLabel = loader === "neoforge" ? "NeoForge" : "Fabric";
    throw new Error(
      `No ${loaderLabel} version is available for Minecraft ${minecraftVersion}.`,
    );
  }
  return version.id;
}
