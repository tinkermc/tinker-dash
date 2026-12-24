import { Banner } from "@/ui/components/Banner";
import { FilterChip } from "@/ui/components/FilterChip";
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
import RoundDownload from "@/ui/icons/RoundDownload";
import RoundLock from "@/ui/icons/RoundLock";
import RoundMoreHoriz from "@/ui/icons/RoundMoreHoriz";
import RoundOpenInNew from "@/ui/icons/RoundOpenInNew";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundStop from "@/ui/icons/RoundStop";
import RoundUpgrade from "@/ui/icons/RoundUpgrade";
import Sort from "@/ui/icons/Sort";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ConnectedHeader, serverDetail } from "../components/ConnectedHeader";

import { ServerType } from "../gen/tinker/v1/server_pb";
import type { Mod } from "../gen/tinker/v1/server_pb";
import { useAgent } from "../lib/AgentContext";
import { errorMessage } from "../lib/agent";
import { useSelectedServer } from "../lib/hooks";
import { notify } from "../lib/notify";
import type { PageProps } from "./types";
import { InstalledModsMenu } from "../components/InstalledModsDialog";
import { InstallButton } from "@/ui/components/InstallButton";

type ModrinthSort = "downloads" | "updated" | "newest";

type ModrinthProject = {
  project_id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  icon_url: string | null;
};

type ModrinthVersion = {
  id: string;
  project_id: string;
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

//TODO: Icons
const FEATURED_CATEGORY: ModrinthCategory[] = [
  { label: "Optimization", value: "optimization", icon: <BaselineAutoFixHigh />, },
  { label: "Library", value: "library", icon: null, },
  { label: "Utility", value: "utility", icon: null, },
  { label: "World Generation", value: "worldgen", icon: null, },
  { label: "Adventure", value: "adventure", icon: null, },
  { label: "Technology", value: "technology", icon: null, },
  { label: "Magic", value: "magic", icon: null, },
  { label: "Storage", value: "storage", icon: null, },
  { label: "Equipment", value: "equipment", icon: null, },
  { label: "Decoration", value: "decoration", icon: null, },
];

const MODRINTH_CATEGORIES: ModrinthCategory[] = [
  { label: "Cursed", value: "cursed", icon: null },
  { label: "Economy", value: "economy", icon: null },
  { label: "Food", value: "food", icon: null },
  { label: "Game Mechanics", value: "game-mechanics", icon: null },
  { label: "Management", value: "management", icon: null },
  { label: "Minigame", value: "minigame", icon: null },
  { label: "Mobs", value: "mobs", icon: null },
  { label: "Social", value: "social", icon: null },
  { label: "Transportation", value: "transportation", icon: null }
];

const OTHER_MODRINTH_CATEGORIES = MODRINTH_CATEGORIES.filter(
  (category) =>
    !FEATURED_CATEGORY.some(
      (featuredCategory) => featuredCategory.value === category.value,
    ),
);

const MODRINTH_SORTS: { label: string; value: ModrinthSort }[] = [
  { label: "Most downloads", value: "downloads" },
  { label: "Recently updated", value: "updated" },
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

function isModrinthVersion(value: unknown): value is ModrinthVersion {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "project_id" in value &&
    typeof value.project_id === "string"
  );
}

async function findCompatibleModrinthVersion(
  projectId: string,
  minecraftVersion: string,
): Promise<string> {
  const params = new URLSearchParams({
    game_versions: JSON.stringify([minecraftVersion]),
    loaders: JSON.stringify(["fabric"]),
  });
  const response = await fetch(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(projectId)}/version?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Modrinth version lookup failed (HTTP ${response.status}).`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data) || !data.every(isModrinthVersion)) {
    throw new Error("Modrinth returned an unexpected version response.");
  }
  const version = data.find((candidate) => candidate.project_id === projectId);
  if (!version) {
    throw new Error(`No Fabric version is available for Minecraft ${minecraftVersion}.`);
  }
  return version.id;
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
  const { clients, pending, stopServer } = useAgent();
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
  const [retryCount, setRetryCount] = useState(0);
  const searchId = useRef(0);
  const loadMoreController = useRef<AbortController | null>(null);
  const selectedDropdownCategories = MODRINTH_CATEGORIES.filter(
    (category) => selectedCategories.includes(category.value),
  );
  const selectedDropdownLabel =
    selectedDropdownCategories.length === 1
      ? selectedDropdownCategories[0].label
      : selectedDropdownCategories.length > 1
        ? `More categories (${selectedDropdownCategories.length})`
        : "More categories";
  const installDisabledReason = !clients
    ? "Connect to the Agent before installing mods."
    : !server
      ? "Select a server before installing mods."
      : running
        ? "Stop the server before installing mods."
        : server.type !== ServerType.FABRIC
          ? "Installing mods currently requires a Fabric server."
          : !server.version
            ? "The server's Minecraft version is unknown."
            : undefined;

  function toggleCategory(category: string) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((selected) => selected !== category)
        : [...current, category],
    );
  }

  async function installProject(project: ModrinthProject) {
    notify.error(("Problem while installing " + project.title), installDisabledReason)
    if (!clients || !server || installDisabledReason || installingProjectKey) return;

    const projectKey = `${server.id}:${project.project_id}`;
    setInstallingProjectKey(projectKey);
    try {
      const versionId = await findCompatibleModrinthVersion(
        project.project_id,
        server.version,
      );
      console.log(`[installProject] Found compatible version: ${versionId}`);

      const result = await clients.servers.installMod({
        serverId: server.id,
        projectId: project.project_id,
        versionId,
      });
      console.log(`[installProject] Installation completed for mod: ${result.mod?.name || project.title}`);
      setInstalledProjectKeys((current) => new Set(current).add(projectKey));
      notify.success(
        `Installed ${result.mod?.name || project.title}`,
        result.mod?.version ? `Version ${result.mod.version}` : undefined,
      );

      setModsRefreshKey((key) => key + 1);

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[installProject] Installation failed for ${project.title}:`, errorMsg);
      notify.error(`Couldn't install ${project.title}`, errorMessage(error));
    } finally {
      setInstallingProjectKey(null);
    }
  }

  async function removeProject(project: ModrinthProject) {
    if (!clients || !server || installDisabledReason || installingProjectKey) return;

    const projectKey = `${server.id}:${project.project_id}`;
    setInstallingProjectKey(projectKey);
    try {
      const versionId = await findCompatibleModrinthVersion(
        project.project_id,
        server.version,
      );
      const result = await clients.servers.installMod({
        serverId: server.id,
        projectId: project.project_id,
        versionId,
      });
      setInstalledProjectKeys((current) => new Set(current).add(projectKey));
      notify.success(
        `Installed ${result.mod?.name || project.title}`,
        result.mod?.version ? `Version ${result.mod.version}` : undefined,
      );

      setModsRefreshKey((key) => key + 1);

    } catch (error) {
      notify.error(`Couldn't install ${project.title}`, errorMessage(error));
    } finally {
      setInstallingProjectKey(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
  
    async function loadInstalledMods() {
      if (!clients || !server) {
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
  }, [clients, server?.id, modsRefreshKey]);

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

  return (
    <div className="flex w-full flex-col items-start bg-[#0b0d10] min-h-full font-['Inter']">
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
            <PrimaryButton
              icon={<RoundUpgrade />}
              text="Update all"
              color="gray"
              size="sm"
              disabled={false}
              title="Needs an Agent update"
            />
            <IconButton icon={<RoundMoreHoriz />} color="gray" />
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
                  disabled={action !== undefined}
                  onClick={() => {
                    if (action === undefined) void stopServer(server.id);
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
                description="1 update available"
              >
                <div className="flex w-full flex-col items-start gap-2 px-3 py-3">
                  <div className="flex h-10 w-full flex-none items-center gap-2 rounded-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] pl-3 pr-1.5 focus-within:border-[#22c55e]">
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
                          tooltip=""
                          icon={<RoundUpgrade />}
                          text="Export .mrpack"
                          color="gray"
                          size="sm"
                        />
                        <PrimaryButton
                          className="h-auto grow shrink-0 basis-0"
                          tooltip=""
                          icon={<RoundDownload />}
                          text="Import .mrpack"
                          color="gray"
                          size="sm"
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
                <div className="flex h-10 grow shrink-0 basis-0 items-center gap-2 rounded-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] px-3 focus-within:border-[#22c55e]">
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
                {FEATURED_CATEGORY.map((category) => (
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
                          ? "border-[#22c55e] bg-[#0f2418] text-[#86efac]"
                          : "border-[#2a3038] bg-[#12151a] text-[#c4c9d1] hover:border-[#3a414b] hover:bg-[#1a1e23]"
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
                      <div className="flex max-h-80 w-56 flex-col overflow-y-auto rounded-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] p-1 shadow-[0px_12px_32px_-4px_#00000066]">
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
                                  ? "bg-[#0f2418] font-[600] text-[#86efac]"
                                  : "text-[#c4c9d1] hover:bg-[#1a1e23]"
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
                    return (
                      <ModCardModFrame
                        key={project.project_id}
                        name={project.title}
                        author={project.author}
                        description={project.description}
                        downloadCount={Intl.NumberFormat('en', { notation: 'compact', roundingMode: 'trunc' } as any).format(project.downloads ?? 0)}
                        image={project.icon_url ?? undefined}
                        installed={
                          projectKey !== null &&
                          installedProjectKeys.has(projectKey)
                        }
                        installing={
                          projectKey !== null &&
                          installingProjectKey === projectKey
                        }
                        installDisabled={
                          installDisabledReason !== undefined ||
                          installingProjectKey !== null
                        }
                        installDisabledReason={installDisabledReason}
                        onClick={() => void installProject(project)}
                        onSecondaryClick={() => void notify.error("secondary click")}
                        projectUrl={`https://modrinth.com/mod/${encodeURIComponent(project.slug)}`}
                      />
                    );
                  })}
                </div>
              </div>
                {projects.length > 0 && projects.length < totalHits ? (
                <div className="flex justify-center w-full items-center ">
                              <InstallButton
              className=""
              tooltip=""
              text="text"
              state="notinstalled"
              title="nope"
              onClick={() => void notify.error("error")}
            />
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

    </div>
  );
}

export default Mods;
