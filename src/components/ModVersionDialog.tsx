import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ContextMenu,
  type ContextMenuEntry,
  type ContextMenuHeader,
} from "@/ui/components/ContextMenu";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import OutlineContentCopy from "@/ui/icons/OutlineContentCopy";
import RoundDownload from "@/ui/icons/RoundDownload";
import RoundInsertDriveFile from "@/ui/icons/RoundInsertDriveFile";
import RoundOpenInNew from "@/ui/icons/RoundOpenInNew";
import RoundRemoveRedEye from "@/ui/icons/RoundRemoveRedEye";
import RoundSearch from "@/ui/icons/RoundSearch";
import XBold from "@/ui/icons/XBold";
import { errorMessage } from "../lib/agent";
import { copyText, openExternal } from "../lib/external";
import { notify } from "../lib/notify";
import {
  fetchModrinthVersions,
  isModrinthVersionCompatible,
  type ModrinthVersion,
} from "../lib/modrinth";
import { Modal } from "./Modal";

const CHANGELOG_CLASSES =
  "min-w-0 break-words font-['Inter'] text-[13px] font-[400] leading-[21px] text-[#d1d5db] " +
  "[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-[18px] [&_h1]:font-[700] [&_h1]:leading-[24px] [&_h1]:text-white " +
  "[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-[16px] [&_h2]:font-[700] [&_h2]:leading-[22px] [&_h2]:text-white " +
  "[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-[14px] [&_h3]:font-[700] [&_h3]:leading-[20px] [&_h3]:text-white " +
  "[&_h4]:mt-3 [&_h4]:mb-1 [&_h4]:text-[13px] [&_h4]:font-[700] [&_h4]:text-white " +
  "[&_p]:my-2 [&_p]:first:mt-0 [&_p]:last:mb-0 " +
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:my-1 [&_li>p]:my-1 [&_li::marker]:text-[#9aa2ae] " +
  "[&_strong]:font-[700] [&_strong]:text-white [&_em]:italic " +
  "[&_a]:text-[#86efac] [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-[#a7f3d0] " +
  "[&_code]:rounded-[4px] [&_code]:bg-hover [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-['Obel_Mono'] [&_code]:text-[12px] [&_code]:text-[#e5e7eb] " +
  "[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-[8px] [&_pre]:border [&_pre]:border-solid [&_pre]:border-stroke [&_pre]:bg-app [&_pre]:p-3 [&_pre]:text-[12px] [&_pre]:leading-[18px] " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[#d1d5db] " +
  "[&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-solid [&_blockquote]:border-stroke-hover [&_blockquote]:pl-3 [&_blockquote]:text-[#9aa2ae] " +
  "[&_hr]:my-4 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-solid [&_hr]:border-stroke " +
  "[&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-[8px] [&_img]:border [&_img]:border-solid [&_img]:border-stroke " +
  "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:text-[12px] " +
  "[&_th]:border [&_th]:border-solid [&_th]:border-stroke [&_th]:bg-hover [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-[600] [&_th]:text-white " +
  "[&_td]:border [&_td]:border-solid [&_td]:border-stroke [&_td]:px-2 [&_td]:py-1.5 [&_td]:align-top " +
  "[&_input[type=checkbox]]:mr-1.5 [&_input[type=checkbox]]:align-middle [&_input[type=checkbox]]:accent-[#22c55e] " +
  "[&_del]:text-[#7a828e]";

type ModVersionDialogProps = {
  open: boolean;
  onClose: () => void;
  project: {
    project_id: string;
    slug?: string | null;
    title: string;
    icon_url: string | null;
  } | null;
  minecraftVersion?: string;
  loader?: string;
  installDisabledReason?: string;
  onInstall: (versionId: string) => Promise<boolean>;
};

function formatLongDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function versionTypeInfo(versionType?: string) {
  const normalized = (versionType ?? "release").toLowerCase();
  if (normalized === "beta") {
    return {
      letter: "B",
      label: "Beta",
      badgeClass: "bg-warning-soft-strong text-[#fcd34d]",
      pillClass: "border-warning/40 bg-warning-soft text-[#fcd34d]",
    };
  }
  if (normalized === "alpha") {
    return {
      letter: "A",
      label: "Alpha",
      badgeClass: "bg-danger-soft-strong text-[#fecdd3]",
      pillClass: "border-danger/40 bg-danger-soft text-[#fca5a5]",
    };
  }
  return {
    letter: "R",
    label: "Release",
    badgeClass: "bg-success-soft-stronger text-[#d1fae5]",
    pillClass: "border-brand/40 bg-success-soft text-[#86efac]",
  };
}

export function ModVersionDialog({
  open,
  onClose,
  project,
  minecraftVersion,
  loader = "fabric",
  installDisabledReason,
  onInstall,
}: ModVersionDialogProps) {
  const [versions, setVersions] = useState<ModrinthVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showIncompatible, setShowIncompatible] = useState(false);

  useEffect(() => {
    setVersions([]);
    setError(null);
    setSelectedId(null);
    setInstallingId(null);
    setQuery("");
    setShowIncompatible(false);

    if (!open || !project) {
      setLoading(false);
      return;
    }

    if (!minecraftVersion) {
      setLoading(false);
      setError("The server's Minecraft version is unknown.");
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    fetchModrinthVersions(project.project_id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setVersions(result);
        const firstCompatible = result.find((version) =>
          isModrinthVersionCompatible(version, minecraftVersion, loader),
        );
        setSelectedId(firstCompatible?.id ?? null);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [open, project?.project_id, minecraftVersion, loader]);

  const compatibleVersions = useMemo(() => {
    if (!minecraftVersion) return [];
    return versions.filter((version) =>
      isModrinthVersionCompatible(version, minecraftVersion, loader),
    );
  }, [versions, minecraftVersion, loader]);

  const visibleVersions = useMemo(() => {
    const source = showIncompatible ? versions : compatibleVersions;
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return source;
    return source.filter(
      (version) =>
        version.version_number.toLowerCase().includes(normalizedQuery) ||
        version.name.toLowerCase().includes(normalizedQuery) ||
        version.game_versions.some((gameVersion) =>
          gameVersion.toLowerCase().includes(normalizedQuery),
        ),
    );
  }, [versions, compatibleVersions, showIncompatible, query]);

  const selectedVersion =
    versions.find((version) => version.id === selectedId) ?? null;
  const incompatibleCount = versions.length - compatibleVersions.length;

  function toggleIncompatible() {
    const next = !showIncompatible;
    setShowIncompatible(next);
    if (next && !selectedId) {
      setSelectedId(versions[0]?.id ?? null);
    } else if (
      !next &&
      selectedVersion &&
      minecraftVersion &&
      !isModrinthVersionCompatible(selectedVersion, minecraftVersion, loader)
    ) {
      setSelectedId(compatibleVersions[0]?.id ?? null);
    }
  }

  async function installVersion(version: ModrinthVersion) {
    if (installingId || installDisabledReason) return;
    setInstallingId(version.id);
    try {
      const installed = await onInstall(version.id);
      if (installed) onClose();
    } finally {
      setInstallingId(null);
    }
  }

  async function install() {
    if (!selectedVersion) return;
    await installVersion(selectedVersion);
  }

  async function copyValue(value: string, title: string) {
    try {
      await copyText(value);
      notify.success(title, value);
    } catch (error) {
      notify.error("Couldn't copy", errorMessage(error));
    }
  }

  function versionMenuHeader(version: ModrinthVersion): ContextMenuHeader {
    const typeInfo = versionTypeInfo(version.version_type);
    return {
      icon: project?.icon_url ? (
        <img
          src={project.icon_url}
          alt=""
          className="h-7 w-7 rounded-[6px] object-cover"
        />
      ) : (
        <RoundInsertDriveFile />
      ),
      title: version.version_number,
      subtitle: `${typeInfo.label} · ${formatLongDate(version.date_published)}`,
    };
  }

  function versionMenuItems(version: ModrinthVersion): ContextMenuEntry[] {
    const slug = project?.slug || project?.project_id || "";
    const versionUrl = `https://modrinth.com/mod/${encodeURIComponent(slug)}/version/${encodeURIComponent(version.version_number)}`;
    const installBlocked = Boolean(installDisabledReason) || Boolean(installingId);
    return [
      {
        label: "Install this version",
        icon: <RoundDownload />,
        disabled: installBlocked,
        disabledReason: installDisabledReason ?? (installingId ? "Installing…" : undefined),
        onSelect: () => void installVersion(version),
      },
      {
        label: "Copy version number",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyValue(version.version_number, "Copied version number"),
      },
      {
        label: "Copy version ID",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyValue(version.id, "Copied version ID"),
      },
      { type: "separator" },
      {
        label: "Open on Modrinth",
        icon: <RoundOpenInNew />,
        onSelect: () => {
          void openExternal(versionUrl).catch((error: unknown) => {
            notify.error("Couldn't open Modrinth", errorMessage(error));
          });
        },
      },
    ];
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="flex h-[640px] max-h-[calc(100vh-2rem)] w-[900px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-solid border-stroke bg-card shadow-[0px_24px_64px_0px_#000000b3] outline-none">
        <div className="flex w-full flex-none items-center gap-3 px-5 py-4">
          {project?.icon_url ? (
            <img
              src={project.icon_url}
              alt=""
              className="h-9 w-9 flex-none rounded-[8px] border border-solid border-stroke-strong object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[8px] border border-solid border-stroke-strong bg-success-soft text-[#86efac]">
              <RoundDownload className="text-[18px]" />
            </div>
          )}
          <span className="font-['Inter'] text-[17px] font-[700] leading-[24px] text-white">
            Choose version
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto flex h-8 w-8 flex-none items-center justify-center rounded-full border border-solid border-stroke-strong bg-hover text-[#c4c9d1] transition-colors hover:border-stroke-hover hover:text-white"
          >
            <XBold className="text-[14px]" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 border-t border-solid border-stroke mobile:flex-col">
          <div className="flex w-[272px] flex-none flex-col border-r border-solid border-stroke bg-header mobile:w-full mobile:border-r-0 mobile:border-b">
            <div className="flex-none p-3 pb-2">
              <div className="flex h-9 w-full items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-app px-2.5 focus-within:border-brand">
                <RoundSearch className="text-[16px] text-[#7a828e]" />
                <input
                  className="grow shrink-0 basis-0 self-stretch bg-transparent font-['Inter'] text-[13px] font-[400] text-white outline-none placeholder:text-[#7a828e]"
                  placeholder="Search version..."
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                />
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">
              {loading ? (
                <p className="px-2 py-3 font-['Inter'] text-[13px] text-[#9ca3af]">
                  Loading versions…
                </p>
              ) : null}
              {!loading && !error && visibleVersions.length === 0 ? (
                <p className="px-2 py-3 font-['Inter'] text-[13px] text-[#7a828e]">
                  No versions found.
                </p>
              ) : null}
              {!loading
                ? visibleVersions.map((version) => {
                    const selected = version.id === selectedId;
                    const typeInfo = versionTypeInfo(version.version_type);
                    const compatible =
                      !minecraftVersion ||
                      isModrinthVersionCompatible(version, minecraftVersion, loader);
                    return (
                      <ContextMenu
                        key={version.id}
                        items={() => versionMenuItems(version)}
                        header={() => versionMenuHeader(version)}
                      >
                        <button
                          type="button"
                          disabled={Boolean(installingId)}
                          onClick={() => setSelectedId(version.id)}
                          title={
                            compatible
                              ? undefined
                              : "Incompatible with this server's Minecraft version or loader"
                          }
                          className={`flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left outline-none transition-colors disabled:opacity-60 ${
                            selected ? "bg-success-mid" : "hover:bg-hover"
                          } ${compatible ? "" : "opacity-60"}`}
                        >
                          <span
                            className={`flex h-6 w-6 flex-none items-center justify-center rounded-full font-['Inter'] text-[11px] font-[700] leading-none ${typeInfo.badgeClass}`}
                          >
                            {typeInfo.letter}
                          </span>
                          <span
                            className={`truncate font-['Inter'] text-[13px] font-[600] leading-[18px] ${
                              selected ? "text-white" : "text-[#d1d5db]"
                            }`}
                          >
                            {version.version_number}
                          </span>
                        </button>
                      </ContextMenu>
                    );
                  })
                : null}
            </div>

            {versions.length > 0 ? (
              <button
                type="button"
                onClick={toggleIncompatible}
                disabled={incompatibleCount === 0 && !showIncompatible}
                className="flex w-full flex-none items-center gap-2 border-t border-solid border-stroke px-4 py-3 text-left font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#9ca3af] transition-colors hover:text-white disabled:cursor-default disabled:opacity-50"
              >
                <RoundRemoveRedEye className="text-[16px]" />
                {showIncompatible ? "Hide incompatible" : "Show incompatible"}
                {incompatibleCount > 0 ? (
                  <span className="ml-auto text-[11px] font-[400] text-[#7a828e]">
                    {incompatibleCount}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel-footer">
            {installDisabledReason ? (
              <div className="flex-none border-b border-solid border-warning/20 bg-warning-soft px-5 py-2 font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#fcd34d]">
                {installDisabledReason}
              </div>
            ) : null}

            {selectedVersion ? (
              <>
                <div className="flex flex-none flex-col gap-2 border-b border-solid border-stroke px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="break-words font-['Inter'] text-[20px] font-[700] leading-[26px] text-white">
                        {selectedVersion.version_number}
                      </span>
                      <span
                        className={`rounded-full border border-solid px-2 py-0.5 font-['Inter'] text-[11px] font-[600] leading-[14px] ${
                          versionTypeInfo(selectedVersion.version_type)
                            .pillClass
                        }`}
                      >
                        {versionTypeInfo(selectedVersion.version_type).label}
                      </span>
                    </div>
                    <span className="flex-none whitespace-nowrap font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#c4c9d1]">
                      {formatLongDate(selectedVersion.date_published)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#9aa2ae]">
                    <RoundInsertDriveFile className="text-[16px] text-[#9aa2ae]" />
                    <span className="font-[600] text-[#d1d5db]">Changelog</span>
                    <span className="text-[#4b5563]">•</span>
                    <span>
                      {selectedVersion.loaders.join(", ")}{" "}
                      {selectedVersion.game_versions.join(", ")}
                    </span>
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  {selectedVersion.changelog?.trim() ? (
                    <div className={CHANGELOG_CLASSES}>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({ href, children, ...props }) => (
                            <a
                              {...props}
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => {
                                if (!href) return;
                                event.preventDefault();
                                void openExternal(href);
                              }}
                            >
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {selectedVersion.changelog.trim()}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="font-['Inter'] text-[13px] font-[400] leading-[21px] text-[#7a828e]">
                      No changelog provided for this version.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 py-10 text-center">
                {loading ? (
                  <p className="font-['Inter'] text-[13px] text-[#9ca3af]">
                    Loading versions…
                  </p>
                ) : error ? (
                  <p className="font-['Inter'] text-[13px] text-[#fca5a5]">
                    {error}
                  </p>
                ) : (
                  <p className="max-w-[280px] font-['Inter'] text-[13px] leading-[19px] text-[#7a828e]">
                    No compatible {loader === "neoforge" ? "NeoForge" : "Fabric"} versions were found for this server.
                    Try showing incompatible versions.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex w-full flex-none items-center justify-end gap-2 border-t border-solid border-stroke px-5 py-4">
          <PrimaryButton
            icon={<XBold />}
            text="Cancel"
            color="gray"
            disabled={Boolean(installingId)}
            onClick={onClose}
          />
          <PrimaryButton
            icon={<RoundDownload />}
            text={
              installingId
                ? "Installing…"
                : selectedVersion
                  ? `Install ${selectedVersion.version_number}`
                  : "Install"
            }
            color="green"
            disabled={
              !selectedVersion ||
              Boolean(installDisabledReason) ||
              Boolean(installingId) ||
              loading
            }
            onClick={() => void install()}
          />
        </div>
      </div>
    </Modal>
  );
}
