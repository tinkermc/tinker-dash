import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Banner } from "@/ui/components/Banner";
import { EmptyState } from "@/ui/components/EmptyState";
import { ExplorerItem } from "@/ui/components/ExplorerItem";
import { IconButton } from "@/ui/components/IconButton";
import { Loader } from "@/ui/components/Loader";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { TabBar } from "@/ui/components/TabBar";
import FolderRounded from "@/ui/icons/FolderRounded";
import RoundAdd from "@/ui/icons/RoundAdd";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundInsertDriveFile from "@/ui/icons/RoundInsertDriveFile";
import RoundModeEditOutline from "@/ui/icons/RoundModeEditOutline";
import RoundRefresh from "@/ui/icons/RoundRefresh";
import RoundSaveAll from "@/ui/icons/RoundSaveAll";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundUpgrade from "@/ui/icons/RoundUpgrade";
import { ConnectedHeader } from "../components/ConnectedHeader";
import { ServerGate } from "../components/PageStates";
import { usePrompt } from "../components/PromptDialog";
import type { FileEntry } from "../gen/tinker/v1/file_pb";
import { errorMessage } from "../lib/agent";
import { useAgent } from "../lib/AgentContext";
import { useSelectedServer } from "../lib/hooks";
import { notify } from "../lib/notify";
import type { PageProps } from "./types";

function sortEntries(entries: FileEntry[]): FileEntry[] {
  return [...entries].sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

function joinPath(base: string, name: string): string {
  return base ? `${base}/${name}` : name;
}

function parentPath(fullPath: string): string {
  const idx = fullPath.lastIndexOf("/");
  return idx === -1 ? "" : fullPath.slice(0, idx);
}

function baseName(fullPath: string): string {
  const idx = fullPath.lastIndexOf("/");
  return idx === -1 ? fullPath : fullPath.slice(idx + 1);
}

function formatBytes(size: bigint): string {
  const n = Number(size);
  if (!Number.isFinite(n) || n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatModified(entry?: FileEntry): string | null {
  const ts = entry?.modifiedTime;
  if (!ts) return null;
  const ms = Number(ts.seconds) * 1000 + Math.floor(ts.nanos / 1_000_000);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return new Date(ms).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fileTypeLabel(name: string): string {
  const ext = name.includes(".") ? name.split(".").pop()?.toLowerCase() : "";
  switch (ext) {
    case "properties":
      return "Properties";
    case "json":
      return "JSON";
    case "yml":
    case "yaml":
      return "YAML";
    case "toml":
      return "TOML";
    case "txt":
    case "log":
      return "Plain Text";
    case "sh":
    case "bat":
    case "ps1":
      return "Script";
    default:
      return ext ? ext.toUpperCase() : "Text";
  }
}

function countChangedLines(a: string, b: string): number {
  if (a === b) return 0;
  const linesA = a.split("\n");
  const linesB = b.split("\n");
  const maxLen = Math.max(linesA.length, linesB.length);
  let diff = 0;
  for (let i = 0; i < maxLen; i++) {
    if (linesA[i] !== linesB[i]) diff++;
  }
  return Math.max(1, diff);
}

type TreeDepth = "0" | "1" | "2" | "3";

function clampDepth(depth: number): TreeDepth {
  if (depth <= 0) return "0";
  if (depth === 1) return "1";
  if (depth === 2) return "2";
  return "3";
}

function Files({ onNavigate }: PageProps) {
  const { clients, pending, restartServer } = useAgent();
  const { server } = useSelectedServer();
  const [prompt, ask] = usePrompt();

  const running = server?.running ?? false;
  const action = server ? pending[server.id] : undefined;
  const serverRoot = server?.id ?? "";

  const [childrenByPath, setChildrenByPath] = useState<Record<string, FileEntry[]>>({});
  const [expandedPaths, setExpandedPaths] = useState<Record<string, boolean>>({});
  const [loadingPaths, setLoadingPaths] = useState<Record<string, boolean>>({});
  const [activeDir, setActiveDir] = useState<string>("");
  const [search, setSearch] = useState("");

  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<FileEntry | null>(null);
  const [originalContent, setOriginalContent] = useState("");
  const [content, setContent] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const hasUnsavedChanges = selectedPath !== null && content !== originalContent;

  const loadDirectory = useCallback(
    async (dirPath: string) => {
      if (!clients || !dirPath) return;
      setLoadingPaths((prev) => ({ ...prev, [dirPath]: true }));
      try {
        const res = await clients.files.listFiles({ path: dirPath });
        setChildrenByPath((prev) => ({
          ...prev,
          [dirPath]: sortEntries(res.entries),
        }));
      } catch (err) {
        notify.error("Couldn't list folder", errorMessage(err));
      } finally {
        setLoadingPaths((prev) => ({ ...prev, [dirPath]: false }));
      }
    },
    [clients],
  );

  // Reset and load root directory when server changes.
  useEffect(() => {
    setChildrenByPath({});
    setExpandedPaths({});
    setLoadingPaths({});
    setSelectedPath(null);
    setSelectedEntry(null);
    setOriginalContent("");
    setContent("");
    setSearch("");
    setActiveDir(serverRoot);
    if (serverRoot && clients) {
      void loadDirectory(serverRoot);
    }
  }, [serverRoot, clients, loadDirectory]);

  const openFileNow = useCallback(
    async (filePath: string, entry?: FileEntry) => {
      if (!clients) return;
      setLoadingFile(true);
      try {
        const res = await clients.files.readFile({ path: filePath });
        setSelectedPath(filePath);
        setSelectedEntry(entry ?? null);
        setOriginalContent(res.content);
        setContent(res.content);
        setCursor({ line: 1, col: 1 });
        setActiveDir(parentPath(filePath) || serverRoot);
      } catch (err) {
        notify.error("Couldn't open file", errorMessage(err));
      } finally {
        setLoadingFile(false);
      }
    },
    [clients, serverRoot],
  );

  const handleSelectFile = useCallback(
    (filePath: string, entry?: FileEntry) => {
      if (filePath === selectedPath) return;
      if (hasUnsavedChanges) {
        ask({
          title: "Discard unsaved changes?",
          description: `You have unsaved edits in ${baseName(selectedPath!)}. Opening ${baseName(filePath)} will discard them.`,
          confirmText: "Discard & Open",
          confirmColor: "gray-warning",
          onConfirm: () => {
            void openFileNow(filePath, entry);
          },
        });
        return;
      }
      void openFileNow(filePath, entry);
    },
    [ask, hasUnsavedChanges, openFileNow, selectedPath],
  );

  const handleToggleFolder = useCallback(
    (folderPath: string) => {
      setActiveDir(folderPath);
      const nextExpanded = !expandedPaths[folderPath];
      setExpandedPaths((prev) => ({ ...prev, [folderPath]: nextExpanded }));
      if (nextExpanded && !childrenByPath[folderPath]) {
        void loadDirectory(folderPath);
      }
    },
    [childrenByPath, expandedPaths, loadDirectory],
  );

  const handleSave = useCallback(async () => {
    if (!clients || !selectedPath || !hasUnsavedChanges || saving) return;
    setSaving(true);
    try {
      await clients.files.writeFile({ path: selectedPath, content });
      setOriginalContent(content);
      notify.success("File saved", baseName(selectedPath));
      const dir = parentPath(selectedPath);
      if (dir) void loadDirectory(dir);
    } catch (err) {
      notify.error("Couldn't save file", errorMessage(err));
    } finally {
      setSaving(false);
    }
  }, [clients, content, hasUnsavedChanges, loadDirectory, saving, selectedPath]);

  const handleCreate = useCallback(
    (isDirectory: boolean) => {
      if (!clients || !serverRoot) return;
      const targetDir = activeDir || serverRoot;
      const relDir = targetDir === serverRoot ? "" : targetDir.slice(serverRoot.length + 1);
      ask({
        title: isDirectory ? "New folder" : "New file",
        description: relDir ? `Create inside ${relDir}/` : `Create in ${server?.name ?? "server"} root`,
        confirmText: isDirectory ? "Create folder" : "Create file",
        confirmIcon: isDirectory ? <FolderRounded /> : <RoundAdd />,
        input: {
          title: isDirectory ? "Folder name" : "File name",
          placeholder: isDirectory ? "e.g. scripts" : "e.g. notes.txt",
          required: true,
        },
        onConfirm: async (name) => {
          const cleanName = name.replace(/^[/\\]+/, "");
          const fullPath = joinPath(targetDir, cleanName);
          await clients.files.createFile({ path: fullPath, isDirectory });
          setExpandedPaths((prev) => ({ ...prev, [targetDir]: true }));
          await loadDirectory(targetDir);
          notify.success(isDirectory ? "Folder created" : "File created", cleanName);
          if (!isDirectory) {
            await openFileNow(fullPath);
          }
        },
      });
    },
    [activeDir, ask, clients, loadDirectory, openFileNow, server?.name, serverRoot],
  );

  const handleRename = useCallback(
    (targetPath: string) => {
      if (!clients || !targetPath || targetPath === serverRoot) return;
      const currentName = baseName(targetPath);
      const dir = parentPath(targetPath);
      ask({
        title: `Rename ${currentName}`,
        confirmText: "Rename",
        confirmIcon: <RoundModeEditOutline />,
        input: {
          title: "New name",
          initial: currentName,
          required: true,
        },
        onConfirm: async (nextName) => {
          const cleanName = nextName.replace(/^[/\\]+/, "");
          if (cleanName === currentName) return;
          const nextPath = joinPath(dir, cleanName);
          await clients.files.renameFile({ oldPath: targetPath, newPath: nextPath });
          await loadDirectory(dir || serverRoot);
          if (selectedPath === targetPath) {
            setSelectedPath(nextPath);
            setSelectedEntry((prev) => (prev ? { ...prev, name: cleanName } : prev));
          } else if (selectedPath && selectedPath.startsWith(`${targetPath}/`)) {
            setSelectedPath(nextPath + selectedPath.slice(targetPath.length));
          }
          notify.success("Renamed", `${currentName} → ${cleanName}`);
        },
      });
    },
    [ask, clients, loadDirectory, selectedPath, serverRoot],
  );

  const handleDelete = useCallback(
    (targetPath: string) => {
      if (!clients || !targetPath || targetPath === serverRoot) return;
      const name = baseName(targetPath);
      const dir = parentPath(targetPath);
      ask({
        title: `Delete ${name}?`,
        description: "This permanently deletes the file or folder from the server.",
        tone: "danger",
        confirmText: "Delete",
        confirmColor: "red",
        confirmIcon: <RoundDelete />,
        onConfirm: async () => {
          await clients.files.deleteFile({ path: targetPath });
          await loadDirectory(dir || serverRoot);
          if (selectedPath === targetPath || (selectedPath && selectedPath.startsWith(`${targetPath}/`))) {
            setSelectedPath(null);
            setSelectedEntry(null);
            setOriginalContent("");
            setContent("");
          }
          notify.success("Deleted", name);
        },
      });
    },
    [ask, clients, loadDirectory, selectedPath, serverRoot],
  );

  const handleUploadChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0 || !clients || !serverRoot) return;
      const targetDir = activeDir || serverRoot;
      let uploaded = 0;
      for (const file of Array.from(files)) {
        try {
          const text = await file.text();
          const fullPath = joinPath(targetDir, file.name);
          await clients.files.writeFile({ path: fullPath, content: text });
          uploaded++;
        } catch (err) {
          notify.error(`Couldn't upload ${file.name}`, errorMessage(err));
        }
      }
      e.target.value = "";
      if (uploaded > 0) {
        setExpandedPaths((prev) => ({ ...prev, [targetDir]: true }));
        await loadDirectory(targetDir);
        notify.success(uploaded === 1 ? "File uploaded" : `${uploaded} files uploaded`);
      }
    },
    [activeDir, clients, loadDirectory, serverRoot],
  );

  const updateCursorFromElement = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const lines = before.split("\n");
    setCursor({ line: lines.length, col: (lines[lines.length - 1]?.length ?? 0) + 1 });
  };

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void handleSave();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = content.slice(0, start) + "  " + content.slice(end);
      setContent(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
        updateCursorFromElement(el);
      });
    }
  };

  const searchLower = search.trim().toLowerCase();

  const renderTree = (dirPath: string, depth: number) => {
    const entries = childrenByPath[dirPath];
    if (!entries) return null;

    const filtered = searchLower
      ? entries.filter((entry) => entry.name.toLowerCase().includes(searchLower) || entry.isDirectory)
      : entries;

    return filtered.map((entry) => {
      const fullPath = joinPath(dirPath, entry.name);
      const isExpanded = Boolean(expandedPaths[fullPath]);
      const isSelected = selectedPath === fullPath;
      const childEntries = childrenByPath[fullPath];
      const countText = childEntries ? String(childEntries.length) : "";

      if (entry.isDirectory) {
        return (
          <div key={fullPath} className="flex w-full flex-col">
            <div className="group/row relative flex w-full items-center">
              <ExplorerItem
                type="folder"
                name={entry.name}
                count={loadingPaths[fullPath] ? "…" : countText}
                hideCount={!loadingPaths[fullPath] && !childEntries}
                expanded={isExpanded}
                showChevron={!isExpanded}
                selected={activeDir === fullPath && selectedPath === null}
                depth={clampDepth(depth)}
                onClick={() => handleToggleFolder(fullPath)}
              />
              <div className="absolute right-1 hidden items-center gap-0.5 rounded bg-[#12151a]/95 px-0.5 group-hover/row:flex">
                <IconButton
                  tooltip="Rename"
                  icon={<RoundModeEditOutline />}
                  color="gray"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRename(fullPath);
                  }}
                />
                <IconButton
                  tooltip="Delete"
                  icon={<RoundDelete />}
                  color="gray-dangerous"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(fullPath);
                  }}
                />
              </div>
            </div>
            {isExpanded ? renderTree(fullPath, depth + 1) : null}
          </div>
        );
      }

      if (searchLower && !entry.name.toLowerCase().includes(searchLower)) {
        return null;
      }

      return (
        <div key={fullPath} className="group/row relative flex w-full items-center">
          <ExplorerItem
            type="file"
            name={entry.name}
            hideCount={true}
            selected={isSelected}
            unsavedChanges={isSelected && hasUnsavedChanges}
            depth={clampDepth(depth)}
            onClick={() => handleSelectFile(fullPath, entry)}
          />
          <div className="absolute right-1 hidden items-center gap-0.5 rounded bg-[#12151a]/95 px-0.5 group-hover/row:flex">
          </div>
        </div>
      );
    });
  };

  const relativeSelectedPath = useMemo(() => {
    if (!selectedPath || !serverRoot) return "";
    return selectedPath.startsWith(`${serverRoot}/`)
      ? selectedPath.slice(serverRoot.length + 1)
      : selectedPath;
  }, [selectedPath, serverRoot]);

  const changedLineCount = useMemo(
    () => (selectedPath ? countChangedLines(originalContent, content) : 0),
    [content, originalContent, selectedPath],
  );

  const selectedName = selectedPath ? baseName(selectedPath) : "";
  const modifiedLabel = formatModified(selectedEntry ?? undefined);
  const rootEntries = childrenByPath[serverRoot] ?? [];
  const isRootLoading = Boolean(loadingPaths[serverRoot]);

  return (
    <div className="flex w-full flex-col items-start bg-[#0b0d10] min-h-full font-['Inter']">
      {prompt}
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleUploadChange(e)}
      />
      <PageShell
        header={<ConnectedHeader />}
        tabs={<TabBar selected="files" onNavigate={onNavigate} />}
        title="Files"
        subtitle={server ? `Browse and edit ${server.name}'s server folder` : "Browse and edit the server folder"}
        actions={
          server ? (
            <>
              <PrimaryButton
                icon={<RoundUpgrade />}
                text="Upload"
                color="gray"
                size="sm"
                onClick={() => uploadInputRef.current?.click()}
              />
              <PrimaryButton
                icon={<FolderRounded />}
                text="New folder"
                color="gray"
                size="sm"
                onClick={() => handleCreate(true)}
              />
              <PrimaryButton
                icon={<RoundAdd />}
                text="New file"
                size="sm"
                onClick={() => handleCreate(false)}
              />
            </>
          ) : undefined
        }
      >
        <ServerGate>
          <div className="flex w-full gap-6 items-stretch mobile:flex-col">
            <aside className="flex w-[280px] flex-none flex-col items-start gap-2 rounded-xl border border-solid border-[#1f242b] bg-[#12151a] px-2 py-2 mobile:w-full mobile:flex-none">
              <div className="flex w-full items-center gap-1 border-b border-solid border-[#1f242b] px-1 pb-2">
                <div className="flex h-8 min-w-0 grow items-center gap-1.5 rounded-[6px] border border-solid border-[#2a3038] bg-[#0b0d10] px-2 focus-within:border-[#22c55e]">
                  <RoundSearch className="font-['Inter'] text-[15px] font-[400] leading-[20px] text-[#7a828e]" />
                  <input
                    className="w-full min-w-0 bg-transparent font-['Inter'] text-[13px] font-[400] leading-[20px] text-[#ffffff] outline-none placeholder:text-[#7a828e]"
                    placeholder="Find file"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    type="search"
                  />
                </div>
                <IconButton
                  tooltip="New file"
                  icon={<RoundAdd />}
                  color="gray"
                  onClick={() => handleCreate(false)}
                />
                <IconButton
                  tooltip="Refresh"
                  icon={<RoundRefresh />}
                  color="gray"
                  onClick={() => void loadDirectory(serverRoot)}
                />
              </div>

              <div className="flex max-h-[520px] w-full flex-col items-start overflow-y-auto">
                {isRootLoading && rootEntries.length === 0 ? (
                  <div className="flex w-full items-center justify-center py-8">
                    <Loader className="text-[20px] text-[#22c55e]" />
                  </div>
                ) : rootEntries.length === 0 ? (
                  <div className="flex w-full flex-col items-center gap-2 py-8 text-center">
                    <span className="text-[13px] text-[#7a828e]">This server folder is empty.</span>
                  </div>
                ) : (
                  renderTree(serverRoot, 0)
                )}
              </div>
            </aside>

            <div className="flex min-h-[520px] grow shrink-0 basis-0 flex-col items-start overflow-hidden rounded-xl border border-solid border-[#232830] bg-[#0b0d10]">
              {loadingFile ? (
                <div className="flex w-full grow items-center justify-center">
                  <Loader className="text-[24px] text-[#22c55e]" />
                </div>
              ) : selectedPath === null ? (
                <div className="flex w-full grow items-center justify-center p-6">
                  <EmptyState
                    icon={<RoundInsertDriveFile />}
                    title="Select a file to edit"
                    description="Choose any config or text file from the explorer on the left, or create a new one."
                    actions={
                      <PrimaryButton
                        icon={<RoundAdd />}
                        text="New file"
                        color="gray"
                        size="sm"
                        onClick={() => handleCreate(false)}
                      />
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="flex w-full items-center justify-between border-b border-solid border-[#232830] bg-[#101317] px-4 py-2 gap-3 mobile:flex-col mobile:items-start">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <div
                        className={`flex h-2 w-2 flex-none rounded-full ${
                          hasUnsavedChanges ? "bg-[#f59e0b]" : "bg-[#22c55e]"
                        }`}
                      />
                      <span className="truncate font-['Inter'] text-[13px] font-[400] leading-[20px] text-[#7a828e]">
                        {server?.name ?? "Server"} / {parentPath(relativeSelectedPath) ? `${parentPath(relativeSelectedPath)} /` : ""}
                      </span>
                      <span className="font-['Inter'] text-[13px] font-[600] leading-[20px] text-[#ffffff]">
                        {selectedName}
                      </span>
                      <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                        {[
                          selectedEntry ? formatBytes(selectedEntry.size) : null,
                          modifiedLabel,
                          hasUnsavedChanges ? "unsaved" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <IconButton
                        tooltip="Rename file"
                        icon={<RoundModeEditOutline />}
                        color="gray"
                        onClick={() => handleRename(selectedPath)}
                      />
                      <IconButton
                        tooltip="Delete file"
                        icon={<RoundDelete />}
                        color="gray-dangerous"
                        onClick={() => handleDelete(selectedPath)}
                      />
                      <PrimaryButton
                        icon={<RoundRefresh />}
                        text="Revert"
                        color="gray"
                        size="sm"
                        disabled={!hasUnsavedChanges || saving}
                        onClick={() => setContent(originalContent)}
                      />
                      <PrimaryButton
                        icon={<RoundSaveAll />}
                        text={saving ? "Saving…" : "Save"}
                        size="sm"
                        disabled={!hasUnsavedChanges || saving}
                        onClick={() => void handleSave()}
                      />
                    </div>
                  </div>

                  <textarea
                    className="w-full grow resize-none bg-[#0b0d10] px-4 py-3 font-mono text-[13px] leading-[20px] text-[#e2e5ea] outline-none selection:bg-[#22c55e33]"
                    spellCheck={false}
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value);
                      updateCursorFromElement(e.target);
                    }}
                    onClick={(e) => updateCursorFromElement(e.currentTarget)}
                    onKeyUp={(e) => updateCursorFromElement(e.currentTarget)}
                    onKeyDown={handleEditorKeyDown}
                  />

                  <div className="flex w-full items-center gap-2 border-t border-solid border-[#1a1e23] bg-[#101317] px-4 py-1.5">
                    <span className="grow shrink-0 basis-0 font-['Inter'] text-[11px] font-[400] leading-[16px] text-[#7a828e]">
                      UTF-8 · {fileTypeLabel(selectedName)} ·{" "}
                      {hasUnsavedChanges
                        ? `${changedLineCount} unsaved ${changedLineCount === 1 ? "change" : "changes"}`
                        : "Saved"}
                    </span>
                    <span className="font-['Inter'] text-[11px] font-[400] leading-[16px] text-[#7a828e]">
                      Ln {cursor.line}, Col {cursor.col}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </ServerGate>
      </PageShell>
    </div>
  );
}

export default Files;
