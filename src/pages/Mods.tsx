import { Banner } from "@/ui/components/Banner";
import { EmptyState } from "@/ui/components/EmptyState";
import { FilterChip } from "@/ui/components/FilterChip";
import {
  ContextMenu,
  type ContextMenuEntry,
  type ContextMenuHeader,
} from "@/ui/components/ContextMenu";
import { IconButton } from "@/ui/components/IconButton";
import { ModCardModFrame } from "@/ui/components/ModCardModFrame";
import { ModListItem } from "@/ui/components/ModListItem";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SectionCard } from "@/ui/components/SectionCard";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { SelectField } from "@/ui/components/SelectField";
import { Switch } from "@/ui/components/Switch";
import { TabBar } from "@/ui/components/TabBar";
import * as SubframeCore from "@subframe/core";

import BaselineAutoFixHigh from "@/ui/icons/BaselineAutoFixHigh";
import ChevronDown12Filled from "@/ui/icons/ChevronDown12Filled";
import Curseforge from "@/ui/icons/Curseforge";
import Modrinth from "@/ui/icons/Modrinth";
import OutlineContentCopy from "@/ui/icons/OutlineContentCopy";
import RoundDownload from "@/ui/icons/RoundDownload";
import RoundInsertDriveFile from "@/ui/icons/RoundInsertDriveFile";
import RoundList from "@/ui/icons/RoundList";
import RoundLock from "@/ui/icons/RoundLock";
import RoundMoreHoriz from "@/ui/icons/RoundMoreHoriz";
import RoundOpenInNew from "@/ui/icons/RoundOpenInNew";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundStop from "@/ui/icons/RoundStop";
import RoundUpgrade from "@/ui/icons/RoundUpgrade";
import Sort from "@/ui/icons/Sort";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ConnectedHeader, serverDetail } from "../components/ConnectedHeader";

import type { Mod } from "../gen/tinker/v1/server_pb";
import { useAgent } from "../lib/AgentContext";
import { errorMessage } from "../lib/agent";
import { copyText, downloadBytes, openExternal, pickFile } from "../lib/external";
import { useSelectedServer } from "../lib/hooks";
import { notify } from "../lib/notify";
import type { PageProps } from "./types";
import { InstalledModsMenu } from "../components/InstalledModsDialog";
import { ModVersionDialog } from "../components/ModVersionDialog";
import {
  findCompatibleModrinthVersion,
  modrinthLoaderForServerType,
} from "../lib/modrinth";

type ModrinthSort = "relevance" | "downloads" | "follows" | "updated" | "newest";

type ModrinthProject = {
  project_id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  icon_url: string | null;
};

type ModrinthSearchResponse = {
  hits: ModrinthProject[];
  total_hits: number;
};

type ModrinthCategory = {
  label: string;
  value: string;
  icon?: ReactNode;
};

const MODRINTH_CATEGORIES: Record<`featured` | `all`, ModrinthCategory[]> = {
  featured: [
    { label: "Optimization", value: "optimization", icon: <BaselineAutoFixHigh />, },
    { label: "Library", value: "library", icon: null, },
    { label: "Utility", value: "utility", icon: null, },
    { label: "World Generation", value: "worldgen", icon: null, },
    { label: "Adventure", value: "adventure", icon: null, },
    { label: "Technology", value: "technology", icon: null, },
  ],
  all: [ // ones that are in featured are filtered out, no duplicates.
    { label: "Adventure", value: "adventure", icon: <BaselineAutoFixHigh /> },
    { label: "Cursed", value: "cursed", icon: null },
    { label: "Decoration", value: "decoration", icon: null },
    { label: "Economy", value: "economy", icon: null },
    { label: "Equipment", value: "equipment", icon: null },
    { label: "Food", value: "food", icon: null },
    { label: "Game Mechanics", value: "game-mechanics", icon: null },
    { label: "Library", value: "library", icon: null },
    { label: "Magic", value: "magic", icon: null },
    { label: "Management", value: "management", icon: null },
    { label: "Minigame", value: "minigame", icon: null },
    { label: "Mobs", value: "mobs", icon: null },
    { label: "Optimization", value: "optimization", icon: null },
    { label: "Social", value: "social", icon: null },
    { label: "Storage", value: "storage", icon: null },
    { label: "Technology", value: "technology", icon: null },
    { label: "Transportation", value: "transportation", icon: null },
    { label: "Utility", value: "utility", icon: null },
    { label: "World Generation", value: "worldgen", icon: null },
  ]
};

const OTHER_MODRINTH_CATEGORIES = MODRINTH_CATEGORIES["all"].filter(
  (category) =>
    !MODRINTH_CATEGORIES["featured"].some(
      (featuredCategory) => featuredCategory.value === category.value,
    ),
);

const MODRINTH_SORTS: { label: string; value: ModrinthSort }[] = [
  { label: "Relevance", value: "relevance" },
  { label: "Downloads", value: "downloads" },
  { label: "Follows", value: "follows" },
  { label: "Updated", value: "updated" },
  { label: "Newest", value: "newest" },
];

const MODRINTH_PAGE_SIZE = 20;

function isModrinthProject(value: unknown): value is ModrinthProject {
  return (
    typeof value === "object" &&
    value !== null &&
    "project_id" in value &&
    typeof value.project_id === "string" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "author" in value &&
    typeof value.author === "string" &&
    "downloads" in value &&
    typeof value.downloads === "number" &&
    "icon_url" in value &&
    (typeof value.icon_url === "string" || value.icon_url === null)
  );
}

function isModrinthSearchResponse(
  value: unknown,
): value is ModrinthSearchResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "hits" in value &&
    Array.isArray(value.hits) &&
    value.hits.every(isModrinthProject) &&
    "total_hits" in value &&
    typeof value.total_hits === "number"
  );
}

async function searchModrinthProjects(
  query: string,
  categories: string[],
  sort: ModrinthSort,
  offset: number,
  signal: AbortSignal,
): Promise<ModrinthSearchResponse> {
  const params = new URLSearchParams({
    limit: String(MODRINTH_PAGE_SIZE),
    offset: String(offset),
    index: sort,
  });
  const normalizedQuery = query.trim();
  if (normalizedQuery) params.set("query", normalizedQuery);

  const facets = [
    ["project_type:mod"],
    ["server_side:required", "server_side:optional"],
  ];
  if (categories.length > 0) {
    facets.push(categories.map((category) => `categories:${category}`));
  }
  params.set("facets", JSON.stringify(facets));

  const response = await fetch(
    `https://api.modrinth.com/v2/search?${params.toString()}`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Modrinth search failed (HTTP ${response.status}).`);
  }

  const data: unknown = await response.json();
  if (!isModrinthSearchResponse(data)) {
    throw new Error("Modrinth returned an unexpected search response.");
  }
  return data;
}

function Mods({ onNavigate }: PageProps) {
  const { clients, pending, stopServer, can } = useAgent();
  const { server } = useSelectedServer();
  const [installedMods, setInstalledMods] = useState<Mod[]>([]);
  const [modsLoading, setModsLoading] = useState(false);
  const [modsError, setModsError] = useState<string | null>(null);
  const [modsRefreshKey, setModsRefreshKey] = useState(0);
  const running = server?.running ?? false;
  const action = server ? pending[server.id] : undefined;
  const [installingProjectKey, setInstallingProjectKey] = useState<string | null>(null);
  const [installedProjectKeys, setInstalledProjectKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [sort, setSort] = useState<ModrinthSort>("downloads");
  const [projects, setProjects] = useState<ModrinthProject[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allModsOpen, setAllModsOpen] = useState(false);
  const [versionDialogProject, setVersionDialogProject] =
    useState<ModrinthProject | null>(null);
  const [modpackBusy, setModpackBusy] = useState<"export" | "import" | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const searchId = useRef(0);
  const loadMoreController = useRef<AbortController | null>(null);
  const selectedDropdownCategories = MODRINTH_CATEGORIES["all"].filter(
    (category) => selectedCategories.includes(category.value),
  );
  const selectedDropdownLabel =
    selectedDropdownCategories.length === 1
      ? selectedDropdownCategories[0].label
      : selectedDropdownCategories.length > 1
        ? `More (${selectedDropdownCategories.length})`
        : "More";
  const modrinthLoader = server ? modrinthLoaderForServerType(server.type) : null;
  const installDisabledReason = !clients
    ? "Connect to the Agent before installing mods."
    : !can("mods.install")
      ? "Your role needs the Install mods permission."
      : !server
        ? "Select a server before installing mods."
        : running
          ? "Stop the server before installing mods."
          : !modrinthLoader
            ? "Installing mods requires a Fabric or NeoForge server."
            : !server.version
              ? "The server's Minecraft version is unknown."
              : undefined;
  const exportDisabledReason = !clients
    ? "Connect to the Agent before exporting a modpack."
    : !can("mods.view")
      ? "Your role needs the View mods permission."
      : !server
        ? "Select a server before exporting a modpack."
        : undefined;
  const importDisabledReason = !clients
    ? "Connect to the Agent before importing a modpack."
    : !can("mods.install")
      ? "Your role needs the Install mods permission."
      : !server
        ? "Select a server before importing a modpack."
        : running
          ? "Stop the server before importing a modpack."
          : !modrinthLoader
            ? "Importing modpacks requires a Fabric or NeoForge server."
            : undefined;

  function toggleCategory(category: string) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((selected) => selected !== category)
        : [...current, category],
    );
  }

  async function installProject(
    project: ModrinthProject,
    versionId?: string,
  ): Promise<boolean> {
    if (!clients || !server || installDisabledReason) {
      notify.error(
        `Problem while installing ${project.title}`,
        installDisabledReason,
      );
      return false;
    }
    if (installingProjectKey) return false;

    const projectKey = `${server.id}:${project.project_id}`;
    setInstallingProjectKey(projectKey);
    try {
      const resolvedVersionId =
        versionId ??
        (await findCompatibleModrinthVersion(
          project.project_id,
          server.version,
          modrinthLoader ?? "fabric",
        ));

      const result = await clients.servers.installMod({
        serverId: server.id,
        projectId: project.project_id,
        versionId: resolvedVersionId,
      });

      setInstalledProjectKeys((current) => new Set(current).add(projectKey));
      notify.success(
        `Installed ${result.mod?.name || project.title}`,
        result.mod?.version ? `Version ${result.mod.version}` : undefined,
      );

      setModsRefreshKey((key) => key + 1);
      return true;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[installProject] Installation failed for ${project.title}:`, errorMsg);
      notify.error(`Couldn't install ${project.title}`, errorMessage(error));
      return false;
    } finally {
      setInstallingProjectKey(null);
    }
  }

  async function exportModpack() {
    if (!clients || !server || exportDisabledReason || modpackBusy) {
      if (exportDisabledReason) {
        notify.error("Couldn't export modpack", exportDisabledReason);
      }
      return;
    }
    setModpackBusy("export");
    try {
      const response = await clients.servers.exportModpack({
        serverId: server.id,
      });
      if (!response.data || response.data.length === 0) {
        throw new Error("The Agent returned an empty modpack.");
      }
      const filename = response.filename || `${server.name}.mrpack`;
      const path = await downloadBytes(
        filename,
        response.data,
        "application/x-modrinth-modpack+zip",
      );
      notify.success(
        "Exported modpack",
        path ? `Saved to ${path}` : filename,
      );
    } catch (error) {
      notify.error("Couldn't export modpack", errorMessage(error));
    } finally {
      setModpackBusy(null);
    }
  }

  async function importModpack() {
    if (!clients || !server || importDisabledReason || modpackBusy) {
      if (importDisabledReason) {
        notify.error("Couldn't import modpack", importDisabledReason);
      }
      return;
    }
    const picked = await pickFile(".mrpack,application/zip");
    if (!picked) return;
    setModpackBusy("import");
    try {
      const response = await clients.servers.importModpack({
        serverId: server.id,
        data: picked.bytes,
      });
      const files = response.filesInstalled;
      notify.success(
        response.name ? `Imported ${response.name}` : "Imported modpack",
        files
          ? `${files} ${files === 1 ? "file" : "files"} installed.`
          : undefined,
      );
      setModsRefreshKey((key) => key + 1);
    } catch (error) {
      notify.error("Couldn't import modpack", errorMessage(error));
    } finally {
      setModpackBusy(null);
    }
  }

  async function copyValue(value: string, title: string) {
    try {
      await copyText(value);
      notify.success(title, value);
    } catch (error) {
      notify.error("Couldn't copy", errorMessage(error));
    }
  }

  function projectMenuHeader(project: ModrinthProject): ContextMenuHeader {
    return {
      icon: project.icon_url ? (
        <img
          src={project.icon_url}
          alt=""
          className="h-7 w-7 rounded-[6px] object-cover"
        />
      ) : (
        <RoundInsertDriveFile />
      ),
      title: project.title,
      subtitle: project.author,
    };
  }

  function projectMenuItems(
    project: ModrinthProject,
    installed: boolean,
  ): ContextMenuEntry[] {
    const busy = installingProjectKey !== null;
    const installBlocked = Boolean(installDisabledReason) || busy;
    const projectUrl = `https://modrinth.com/mod/${encodeURIComponent(project.slug)}`;
    return [
      {
        label: installed
          ? "Reinstall latest version"
          : "Install latest version",
        icon: <RoundDownload />,
        disabled: installBlocked,
        disabledReason:
          installDisabledReason ??
          (busy ? "Another mod is installing right now" : undefined),
        onSelect: () => void installProject(project),
      },
      {
        label: "Choose version…",
        icon: <RoundList />,
        disabled: busy || !can("mods.change_version"),
        disabledReason: busy
          ? "Another mod is installing right now"
          : !can("mods.change_version")
            ? "Your role needs the Change mod versions permission."
            : undefined,
        onSelect: () => setVersionDialogProject(project),
      },
      { type: "separator" },
      {
        label: "View on Modrinth",
        icon: <RoundOpenInNew />,
        onSelect: () => {
          void openExternal(projectUrl).catch((error: unknown) => {
            notify.error("Couldn't open Modrinth", errorMessage(error));
          });
        },
      },
      { type: "separator" },
      {
        label: "Copy mod ID",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyValue(project.project_id, "Copied mod ID"),
      },
      {
        label: "Copy slug",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyValue(project.slug, "Copied slug"),
      },
    ];
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInstalledMods() {
      if (!clients || !server || !can("mods.view")) {
        setInstalledMods([]);
        setModsLoading(false);
        return;
      }

      setModsLoading(true);
      setModsError(null);

      try {
        const response = await clients.servers.listMods({
          serverId: server.id,
        });
        if (!cancelled) {
          setInstalledMods(response.mods);
          setInstalledProjectKeys(
            new Set(
              response.mods
                .filter((mod) => mod.projectId)
                .map((mod) => `${server.id}:${mod.projectId}`),
            ),
          );
        }
      } catch (error) {
        if (!cancelled) setModsError(errorMessage(error));
      } finally {
        if (!cancelled) setModsLoading(false);
      }
    }

    void loadInstalledMods();

    return () => {
      cancelled = true;
    };
  }, [clients, server?.id, modsRefreshKey, can]);

  useEffect(() => {
    const requestId = ++searchId.current;
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMoreController.current = null;
    setProjects([]);
    setTotalHits(0);
    setOffset(0);
    setLoading(true);
    setLoadingMore(false);
    setError(null);

    const timeout = window.setTimeout(() => {
      void searchModrinthProjects(
        searchQuery,
      selectedCategories,
        sort,
        0,
        controller.signal,
      )
        .then((result) => {
          if (requestId !== searchId.current) return;
          setProjects(result.hits);
          setTotalHits(result.total_hits);
          setOffset(result.hits.length);
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted || requestId !== searchId.current) return;
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load mods from Modrinth.",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted && requestId === searchId.current) {
            setLoading(false);
          }
        });
    }, searchQuery.trim() ? 300 : 0);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      loadMoreController.current?.abort();
    };
  }, [searchQuery, selectedCategories, sort, retryCount]);

  async function loadMore() {
    if (loading || loadingMore || offset >= totalHits) return;

    const requestId = searchId.current;
    const controller = new AbortController();
    loadMoreController.current = controller;
    setLoadingMore(true);
    setError(null);

    try {
      const result = await searchModrinthProjects(
        searchQuery,
        selectedCategories,
        sort,
        offset,
        controller.signal,
      );
      if (controller.signal.aborted || requestId !== searchId.current) return;
      setProjects((current) => [...current, ...result.hits]);
      setOffset((current) => current + result.hits.length);
      setTotalHits(result.total_hits);
    } catch (cause: unknown) {
      if (controller.signal.aborted || requestId !== searchId.current) return;
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not load more mods from Modrinth.",
      );
    } finally {
      if (loadMoreController.current === controller) {
        loadMoreController.current = null;
        if (requestId === searchId.current) setLoadingMore(false);
      }
    }
  }

  if (!can("mods.view")) {
    return (
      <div className="flex w-full flex-col items-start bg-app min-h-full font-['Inter']">
        <PageShell
          header={<ConnectedHeader />}
          tabs={<TabBar selected="mods" onNavigate={onNavigate} />}
          title="Mods"
          subtitle="Add, remove and update mods."
        >
          <EmptyState
            variant="error"
            icon={<RoundLock />}
            title="No access to mods"
            description="Your role doesn't include the View mods permission. Ask an administrator if you need access."
          />
        </PageShell>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-start bg-app min-h-full font-['Inter']">
      <PageShell
        header={<ConnectedHeader />}
        tabs={<TabBar selected="mods" onNavigate={onNavigate} />}
        title="Mods"
        subtitle={
          server
            ? `${server.name} · ${serverDetail(server)}`
            : "Add, remove and update mods."
        }
        actions={
          <>

          </>
        }
      >
        {running && server ? (
            <Banner
              icon={<RoundLock />}
              title="Server is running — stop it to add or remove mods"
              description={`Mods load at startup, so changes are locked while ${server.name} is online.`}
              action={
                <PrimaryButton
                  icon={<RoundStop />}
                  text={action === "stopping" ? "Stopping…" : "Stop"}
                  color="red"
                  size="sm"
                  disabled={action !== undefined || !can("servers.stop")}
                  title={can("servers.stop") ? undefined : "Your role needs the Stop servers permission"}
                  onClick={() => {
                    if (action === undefined && can("servers.stop")) void stopServer(server.id);
                  }}
                />
              }
              variant="locked"
            />
          ) : null}
          <div className={`flex w-full items-start gap-6 mobile:flex-col`}>
            <aside className="flex w-[380px] flex-none flex-col items-start gap-3 mobile:w-full mobile:flex-none">
              <SectionCard
                title={`Installed (${installedMods.length})`}
                description="N/A update available"
              >
                <div className="flex w-full flex-col items-start gap-2 px-3 py-3">
                  <div className="flex h-10 w-full flex-none items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-app pl-3 pr-1.5 focus-within:border-brand">
                    <RoundSearch className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#7a828e]" />
                    <input
                      className="grow shrink-0 basis-0 self-stretch font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e]"
                      placeholder="Browse installed mods"
                      value=""
                      type="search"
                    />
                    <IconButton tooltip="" icon={<Sort />} color="gray" />
                  </div>
                  <div className="flex max-h-[400px] w-full flex-col items-start gap-2 overflow-y-auto px-1 py-2 [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)]">
                    {modsLoading ? (
                      <p>Loading installed mods…</p>
                    ) : modsError ? (
                      <p role="alert">{modsError}</p>
                    ) : installedMods.length === 0 ? (
                      <p className="text-[#c4c9d1] text-center mx-auto mt-3">No mods installed yet.</p>
                    ) : (
                      installedMods.map((mod) => (
                        <ModListItem
                          key={mod.path}
                          image={mod.iconPath || undefined}
                          name={mod.name}
                          version={[mod.version, mod.author].filter(Boolean).join(" · ")}
                          action={<Switch checked={mod.enabled} disabled />}
                          updateAvaliable={!mod.isLatest}
                        />
                      ))
                    )}
                  </div>
                  <div className="flex w-full items-center justify-center gap-0.5">
                    {installedMods.length > 0 && !modsError ? (
                      <PrimaryButton text={"Show all " + installedMods.length + " mods"} color="gray" icon={<RoundOpenInNew />} onClick={() => setAllModsOpen(true)} />
                    ) : null}
                  </div>
                </div>
              </SectionCard>
              <SectionCard
                title="Modpack"
                description="Share your exact mod list with players."
              >
                <div className="flex w-full flex-col items-start gap-3 px-4 py-4">
                  <Banner
                    title="Players need these mods too"
                    description="Export a modpack so friends can join with one click in their launcher."
                    variant="info"
                  />
                  <div className="flex w-full items-center gap-2">
                    <div className="flex grow shrink-0 basis-0 flex-col items-center gap-2">
                      <div className="flex w-full items-center gap-2">
                        <PrimaryButton
                          className="h-auto grow shrink-0 basis-0"
                          tooltip={exportDisabledReason ?? ""}
                          icon={<RoundUpgrade />}
                          text={modpackBusy === "export" ? "Exporting…" : "Export .mrpack"}
                          color="gray"
                          size="sm"
                          disabled={Boolean(exportDisabledReason) || modpackBusy !== null}
                          onClick={() => void exportModpack()}
                        />
                        <PrimaryButton
                          className="h-auto grow shrink-0 basis-0"
                          tooltip={importDisabledReason ?? ""}
                          icon={<RoundDownload />}
                          text={modpackBusy === "import" ? "Importing…" : "Import .mrpack"}
                          color="gray"
                          size="sm"
                          disabled={Boolean(importDisabledReason) || modpackBusy !== null}
                          onClick={() => void importModpack()}
                        />
                      </div>
                      <PrimaryButton
                        className="h-auto min-h-[30px] w-full flex-none"
                        includePlusBadge={true}
                        tooltip=""
                        icon={<Modrinth />}
                        text="Modrinth Shared Instance"
                        color="purple"
                        size="sm"
                      />
                    </div>
                  </div>
                </div>
              </SectionCard>
            </aside>
            <div className="flex grow shrink-0 basis-0 flex-col items-start gap-3">
              <div className="flex w-full items-center justify-between gap-3 mobile:flex-col mobile:items-start">
                <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff]">
                  Browse mods
                </span>
                <SegmentedControl>
                  <SegmentedControl.Item
                    label="Modrinth"
                    icon={<Modrinth />}
                    selected={true}
                    title="Uses Modrinth's Labrinth API. All requests come from your device."
                  />
                  <SegmentedControl.Item
                    label="CurseForge"
                    icon={<Curseforge />}
                    disabled={true}
                    title="Requires API key. Tell Tinker team admin to add one."
                  />
                </SegmentedControl>
              </div>
              <div className="flex w-full items-end gap-3 mobile:flex-col mobile:items-stretch">
                <div className="flex h-10 grow shrink-0 basis-0 items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-app px-3 focus-within:border-brand">
                  <RoundSearch className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#7a828e]" />
                  <input
                    className="grow shrink-0 basis-0 self-stretch font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e]"
                    placeholder="Search Modrinth mods"
                    value={searchQuery}
                    type="search"
                    onChange={(event) => setSearchQuery(event.currentTarget.value)}
                  />
                </div>
                <SelectField
                  className="h-auto w-48 flex-none mobile:w-full"
                  label=""
                  placeholder="Most downloads"
                  helperText=""
                  value={sort}
                  onValueChange={(value) => {
                    if (
                      value === "downloads" ||
                      value === "updated" ||
                      value === "newest"
                    ) {
                      setSort(value);
                    }
                  }}
                >
                  {MODRINTH_SORTS.map((option) => (
                    <SelectField.Item key={option.value} value={option.value}>
                      {option.label}
                    </SelectField.Item>
                  ))}
                </SelectField>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2">
                <FilterChip
                  label="All"
                  selected={selectedCategories.length === 0}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selectedCategories.length === 0}
                  onClick={() => setSelectedCategories([])}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedCategories([]);
                    }
                  }}
                />
                {MODRINTH_CATEGORIES["featured"].map((category) => (
                  <FilterChip
                    key={category.value}
                    label={category.label}
                    icon={category.icon}
                    selected={selectedCategories.includes(category.value)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selectedCategories.includes(category.value)}
                    onClick={() => toggleCategory(category.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggleCategory(category.value);
                      }
                    }}
                  />
                ))}
                <SubframeCore.Popover.Root
                  open={categoryMenuOpen}
                  onOpenChange={setCategoryMenuOpen}
                >
                  <SubframeCore.Popover.Trigger asChild>
                    <button
                      type="button"
                      className={`flex h-8 items-center gap-1.5 rounded-[9999px] border border-solid px-3 text-[13px] font-[500] leading-[18px] transition-colors ${
                        selectedDropdownCategories.length > 0
                          ? "border-brand bg-success-soft text-[#86efac]"
                          : "border-stroke-strong bg-panel text-[#c4c9d1] hover:border-stroke-hover hover:bg-hover"
                      }`}
                      aria-label="Choose mod categories"
                      aria-expanded={categoryMenuOpen}
                    >
                      {selectedDropdownLabel}
                      <ChevronDown12Filled className="text-[#9ca3af]" />
                    </button>
                  </SubframeCore.Popover.Trigger>
                  <SubframeCore.Popover.Portal>
                    <SubframeCore.Popover.Content
                      className="z-50 outline-none"
                      side="bottom"
                      align="start"
                      sideOffset={6}
                      collisionPadding={12}
                    >
                      <div className="flex max-h-80 w-56 flex-col overflow-y-auto rounded-[8px] border border-solid border-stroke-strong bg-app p-1 shadow-[0px_12px_32px_-4px_#00000066]">
                        {OTHER_MODRINTH_CATEGORIES.map((category) => {
                          const selected = selectedCategories.includes(
                            category.value,
                          );
                          return (
                            <button
                              key={category.value}
                              type="button"
                              className={`flex min-h-9 w-full items-center gap-2 rounded-[6px] px-3 text-left text-[13px] ${
                                selected
                                  ? "bg-success-soft font-[600] text-[#86efac]"
                                  : "text-[#c4c9d1] hover:bg-hover"
                              }`}
                              aria-pressed={selected}
                              onClick={() => {
                                toggleCategory(category.value);
                              }}
                            >
                              {category.icon ? (
                                <span className="flex h-4 w-4 items-center justify-center">
                                  {category.icon}
                                </span>
                              ) : null}
                              <span>{category.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </SubframeCore.Popover.Content>
                  </SubframeCore.Popover.Portal>
                </SubframeCore.Popover.Root>
              </div>
              <div className="w-full" aria-live="polite">
                {loading ? (
                  <p className="text-sm text-[#9ca3af]">Searching Modrinth…</p>
                ) : null}
                {error ? (
                  <div className="flex flex-wrap items-center gap-3" role="alert">
                    <p className="text-sm text-[#fca5a5]">{error}</p>
                    {projects.length === 0 ? (
                      <PrimaryButton
                        text="Retry"
                        color="gray"
                        size="sm"
                        onClick={() => setRetryCount((count) => count + 1)}
                      />
                    ) : null}
                  </div>
                ) : null}
                {!loading && !error && projects.length === 0 ? (
                  <p className="text-sm text-[#c4c9d1]">
                    No mods found. Try another search or category.
                  </p>
                ) : null}
              </div>
              <div className="relative w-full">
                <div className="grid max-h-[615px] w-full grid-cols-2 items-start gap-3 overflow-y-auto py-3 [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)] mobile:grid mobile:grid-cols-1">
                  {projects.map((project) => {
                    const projectKey = server
                      ? `${server.id}:${project.project_id}`
                      : null;
                    const installed =
                      projectKey !== null &&
                      installedProjectKeys.has(projectKey);
                    return (
                      <ContextMenu
                        key={project.project_id}
                        items={() => projectMenuItems(project, installed)}
                        header={() => projectMenuHeader(project)}
                      >
                        <ModCardModFrame
                          name={project.title}
                          author={project.author}
                          description={project.description}
                          downloadCount={Intl.NumberFormat('en', { notation: 'compact', roundingMode: 'trunc' } as any).format(project.downloads ?? 0)}
                          image={project.icon_url ?? undefined}
                          installed={installed}
                          installing={
                            projectKey !== null &&
                            installingProjectKey === projectKey
                          }
                          installDisabled={
                            installDisabledReason !== undefined ||
                            installingProjectKey !== null
                          }
                          installDisabledReason={installDisabledReason}
                          onInstall={() => void installProject(project)}
                          onSecondaryClick={
                            installingProjectKey || !can("mods.change_version")
                              ? undefined
                              : () => setVersionDialogProject(project)
                          }
                          projectUrl={`https://modrinth.com/mod/${encodeURIComponent(project.slug)}`}
                        />
                      </ContextMenu>
                    );
                  })}
                </div>
              </div>
                {projects.length > 0 && projects.length < totalHits ? (
                <div className="flex justify-center w-full items-center ">
                  <PrimaryButton
                    className="w-30"
                    icon={<RoundMoreHoriz />}
                    text={loadingMore ? "Loading…" : "Load more"}
                    color="gray"
                    size="sm"
                    disabled={loadingMore}
                    onClick={() => void loadMore()}
                  />
                  </div>
              ) : null}
            </div>
          </div>
      </PageShell>

      <InstalledModsMenu
        open={allModsOpen}
        onClose={() => setAllModsOpen(false)}
        mods={installedMods}
      />

      <ModVersionDialog
        open={versionDialogProject !== null}
        onClose={() => setVersionDialogProject(null)}
        project={versionDialogProject}
        minecraftVersion={server?.version}
        loader={modrinthLoader ?? undefined}
        installDisabledReason={installDisabledReason}
        onInstall={(versionId) => {
          if (!versionDialogProject) return Promise.resolve(false);
          return installProject(versionDialogProject, versionId);
        }}
      />

    </div>
  );
}

export default Mods;
