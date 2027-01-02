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
) {
  return (
    version.game_versions.includes(minecraftVersion) &&
    version.loaders.includes("fabric")
  );
}

export async function fetchCompatibleModrinthVersions(
  projectId: string,
  minecraftVersion: string,
  signal?: AbortSignal,
): Promise<ModrinthVersion[]> {
  const versions = await fetchModrinthVersions(projectId, signal);
  return versions.filter((version) =>
    isModrinthVersionCompatible(version, minecraftVersion),
  );
}

export async function findCompatibleModrinthVersion(
  projectId: string,
  minecraftVersion: string,
): Promise<string> {
  const versions = await fetchCompatibleModrinthVersions(
    projectId,
    minecraftVersion,
  );
  const version = versions[0];
  if (!version) {
    throw new Error(
      `No Fabric version is available for Minecraft ${minecraftVersion}.`,
    );
  }
  return version.id;
}
