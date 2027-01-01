import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import FolderOpenRounded from "@/ui/icons/FolderOpenRounded";
import PlusSparkle from "@/ui/icons/PlusSparkle";
import RoundDownload from "@/ui/icons/RoundDownload";
import RoundImage from "@/ui/icons/RoundImage";
import RoundUpload from "@/ui/icons/RoundUpload";
import { downloadText, revealInFolder } from "../lib/external";
import { notify } from "../lib/notify";
import { generateThemeFromScreenshot } from "../lib/themeAi";
import {
  DEFAULT_COLORS,
  DEFAULT_THEME_ID,
  getAllThemes,
  getActiveThemeId,
  getDefaultTheme,
  isCustomTheme,
  parseThemeFile,
  removeCustomTheme,
  saveCustomTheme,
  selectTheme,
  serializeTheme,
  type ThemeDefinition,
} from "../lib/theme";
import { ShellDialog } from "./Modal";
import { RoundDelete, RoundShoppingBasket } from "../ui";
import { IconButton } from "@/ui/components/IconButton/IconButton";

export interface ThemeDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ThemeDialog({ open, onClose }: ThemeDialogProps) {
  const [revision, setRevision] = useState(0);
  const [activeId, setActiveId] = useState(() => getActiveThemeId());
  const [generating, setGenerating] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const screenshotInput = useRef<HTMLInputElement | null>(null);

  const themes = useMemo(() => getAllThemes(), [revision]);
  const activeTheme = themes.find((theme) => theme.id === activeId) ?? getDefaultTheme();

  const handleSelect = (id: string) => {
    const theme = selectTheme(id);
    setActiveId(theme.id);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const theme = parseThemeFile(await file.text(), file.name);
      saveCustomTheme(theme);
      selectTheme(theme.id);
      setActiveId(theme.id);
      setRevision((value) => value + 1);
      notify.success("Theme imported", `${theme.name} is now active.`);
    } catch (error) {
      notify.error(
        "Couldn't import theme",
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  const handleGenerate = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || generating) return;
    setGenerating(true);
    try {
      const theme = await generateThemeFromScreenshot(file);
      saveCustomTheme(theme);
      selectTheme(theme.id);
      setActiveId(theme.id);
      setRevision((value) => value + 1);
      notify.success("Theme generated", `${theme.name} is now active.`);
    } catch (error) {
      notify.error(
        "Couldn't generate theme",
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleRemove = (theme: ThemeDefinition) => {
    removeCustomTheme(theme.id);
    if (activeId === theme.id) {
      const fallback = selectTheme(DEFAULT_THEME_ID);
      setActiveId(fallback.id);
    }
    setRevision((value) => value + 1);
  };

  const handleExport = async () => {
    const fileName = `${activeTheme.id}.json`;
    try {
      const path = await downloadText(fileName, serializeTheme(activeTheme));
      notify.success({
        title: "Theme exported",
        description: `${fileName} was downloaded.`,
        actions: path
          ? [
              {
                label: "Show in folder",
                icon: <FolderOpenRounded />,
                onClick: async () => {
                  try {
                    await revealInFolder(path);
                  } catch (error) {
                    notify.error(
                      "Couldn't open folder",
                      error instanceof Error ? error.message : String(error),
                    );
                  }
                },
              },
            ]
          : undefined,
      });
    } catch (error) {
      notify.error(
        "Couldn't export theme",
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      title="Themes"
      description="Pick a theme, or import a community theme JSON file."
      icon={<RoundImage />}
      color="gray"
    >
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => void handleImport(event)}
      />
      <input
        ref={screenshotInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => void handleGenerate(event)}
      />

      <div className="flex max-h-[320px] w-full flex-col gap-2 overflow-y-auto pr-1">
        {themes.map((theme) => {
          const active = theme.id === activeTheme.id;
          const custom = isCustomTheme(theme.id);
          const colors = { ...DEFAULT_COLORS, ...theme.colors };
          return (
            <div
              key={theme.id}
              className={`flex w-full items-center rounded-xl border border-solid p-1.5 transition-colors ${
                active
                  ? "border-brand/50 bg-success-soft"
                  : "border-stroke bg-app hover:border-stroke-hover"
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelect(theme.id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none"
              >
                <span className="flex h-9 w-9 flex-none overflow-hidden rounded-lg border border-solid border-stroke-strong">
                  <span
                    className="h-full w-1/2"
                    style={{ backgroundColor: colors["--bg-app"] }}
                  />
                  <span className="flex h-full w-1/2 flex-col">
                    <span
                      className="h-1/2"
                      style={{ backgroundColor: colors["--bg-card"] }}
                    />
                    <span
                      className="h-1/2"
                      style={{ backgroundColor: colors["--stroke-strong"] }}
                    />
                  </span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                      {theme.name}
                    </span>
                    {custom ? (
                      <span className="flex-none rounded-full border border-solid border-stroke-strong px-1.5 py-0.5 font-['Inter'] text-[10px] font-[500] leading-none text-[#9ca3af]">
                        Imported
                      </span>
                    ) : null}
                  </span>
                  <span className="truncate font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                    {theme.author ? `by ${theme.author}` : theme.id}
                    {theme.description ? ` — ${theme.description}` : ""}
                  </span>
                </span>
                {active ? (
                  <PrimaryButton
                    color="gray"
                    size="md"
                    icon={<RoundDownload />}
                    text="Export"
                    onClick={() => void handleExport()}
                  />
                ) : null}
              </button>
              {custom ? (
                <IconButton
                  color="red"
                  icon={<RoundDelete></RoundDelete>}
                  onClick={() => handleRemove(theme)}
                  className="h-8 w-8"
                >
                </IconButton>
              ) : null}

            </div>
          );
        })}
      </div>

      <div className="flex w-full flex-wrap items-center gap-2">
        <PrimaryButton
          color="purple"
          size="md"
          icon={<PlusSparkle />}
          text={generating ? "Generating…" : "Generate"}
          disabled={generating}
          onClick={() => screenshotInput.current?.click()}
        />
        <PrimaryButton
          color="green"
          size="md"
          icon={<RoundUpload />}
          text="Import JSON"
          onClick={() => fileInput.current?.click()}
        />
        <PrimaryButton
          color="gray"
          size="md"
          icon={<RoundShoppingBasket />}
          text="Browse"
          onClick={() => fileInput.current?.click()}
        />
      </div>

      <p className="w-full font-['Inter'] text-[12px] font-[400] leading-[17px] text-[#7a828e]">
        <strong className="font-[600] text-[#9ca3af]">Generate requires a screenshot</strong> which sends
        the image to an external AI and turns the screenshot's palette into a theme.
        A theme is a JSON file with an <code>id</code>, <code>name</code>, and a{" "}
        <code>colors</code> object. Drop its <code>.json</code> into{" "}
        <code>src/themes/</code> to bundle it with the app.
      </p>
    </ShellDialog>
  );
}
