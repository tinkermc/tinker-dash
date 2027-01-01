import Editor, {
  loader,
  type EditorProps,
  type Monaco,
  type OnMount,
} from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/language/json/json.worker?worker";
import cssWorker from "monaco-editor/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/language/html/html.worker?worker";
import tsWorker from "monaco-editor/language/typescript/ts.worker?worker";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Loader } from "@/ui/components/Loader";

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") return new cssWorker();
    if (label === "html" || label === "handlebars" || label === "razor") return new htmlWorker();
    if (label === "typescript" || label === "javascript") return new tsWorker();
    return new editorWorker();
  },
};

loader.config({ monaco });

const THEME_NAME = "tinker-dark";

function defineTinkerTheme(instance: Monaco) {
  instance.editor.defineTheme(THEME_NAME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6b7280", fontStyle: "italic" },
      { token: "keyword", foreground: "c084fc" },
      { token: "keyword.control", foreground: "c084fc" },
      { token: "string", foreground: "86efac" },
      { token: "string.key.json", foreground: "7dd3fc" },
      { token: "string.value.json", foreground: "86efac" },
      { token: "number", foreground: "fbbf24" },
      { token: "type", foreground: "7dd3fc" },
      { token: "type.identifier", foreground: "7dd3fc" },
      { token: "delimiter", foreground: "9ca3af" },
      { token: "delimiter.bracket", foreground: "9ca3af" },
      { token: "tag", foreground: "f472b6" },
      { token: "attribute.name", foreground: "93c5fd" },
      { token: "attribute.value", foreground: "86efac" },
      { token: "metatag", foreground: "7dd3fc" },
      { token: "key", foreground: "7dd3fc" },
    ],
    colors: {
      "editor.background": "#090909",
      "editor.foreground": "#e2e5ea",
      "editorLineNumber.foreground": "#3f3f46",
      "editorLineNumber.activeForeground": "#a1a1aa",
      "editorCursor.foreground": "#22c55e",
      "editor.selectionBackground": "#22c55e38",
      "editor.inactiveSelectionBackground": "#22c55e1f",
      "editor.selectionHighlightBackground": "#22c55e24",
      "editor.wordHighlightBackground": "#22c55e24",
      "editor.wordHighlightStrongBackground": "#22c55e33",
      "editor.findMatchBackground": "#22c55e66",
      "editor.findMatchHighlightBackground": "#22c55e2e",
      "editor.findSelectionBackground": "#22c55e4d",
      "editor.lineHighlightBackground": "#0f0f0f",
      "editor.lineHighlightBorder": "#00000000",
      "editorIndentGuide.background1": "#1f1f1f",
      "editorIndentGuide.activeBackground1": "#2f2f2f",
      "editorWhitespace.foreground": "#1f1f1f",
      "editorGutter.background": "#090909",
      "editorBracketMatch.background": "#22c55e1a",
      "editorBracketMatch.border": "#22c55e66",
      "editorBracketHighlight.foreground1": "#22c55e",
      "editorBracketHighlight.foreground2": "#7dd3fc",
      "editorBracketHighlight.foreground3": "#c084fc",
      "editorBracketHighlight.foreground4": "#fbbf24",
      "editorBracketHighlight.foreground5": "#f472b6",
      "editorBracketHighlight.foreground6": "#86efac",
      "editorWidget.background": "#0b0b0b",
      "editorWidget.border": "#1f1f1f",
      "editorWidget.foreground": "#e5e7eb",
      "editorSuggestWidget.background": "#0b0b0b",
      "editorSuggestWidget.border": "#1f1f1f",
      "editorSuggestWidget.selectedBackground": "#0f0f0f",
      "editorSuggestWidget.highlightForeground": "#22c55e",
      "editorHoverWidget.background": "#0b0b0b",
      "editorHoverWidget.border": "#1f1f1f",
      "editorError.foreground": "#ef4444",
      "editorWarning.foreground": "#f59e0b",
      "editorInfo.foreground": "#3b9eff",
      "editorOverviewRuler.border": "#00000000",
      "editorOverviewRuler.findMatchForeground": "#22c55e99",
      "scrollbarSlider.background": "#ffffff14",
      "scrollbarSlider.hoverBackground": "#ffffff22",
      "scrollbarSlider.activeBackground": "#ffffff2e",
      "menu.background": "#0b0b0b",
      "menu.foreground": "#e5e7eb",
      "menu.selectionBackground": "#0f0f0f",
      "menu.selectionForeground": "#ffffff",
      "menu.separatorBackground": "#1f1f1f",
      "menu.border": "#1f1f1f",
      "input.background": "#090909",
      "input.border": "#1f1f1f",
      "input.foreground": "#e5e7eb",
      "inputOption.activeBorder": "#22c55e",
      "dropdown.background": "#0b0b0b",
      "dropdown.border": "#1f1f1f",
      "dropdown.foreground": "#e5e7eb",
      "list.hoverBackground": "#0f0f0f",
      "list.activeSelectionBackground": "#0f0f0f",
      "list.activeSelectionForeground": "#ffffff",
      "list.highlightForeground": "#22c55e",
      "focusBorder": "#22c55e66",
      "widget.shadow": "#00000080",
    },
  });
}

defineTinkerTheme(monaco);

export function languageForFile(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower === "dockerfile" || lower.startsWith("dockerfile.")) return "dockerfile";

  const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".") + 1) : "";
  switch (ext) {
    case "json":
    case "jsonc":
    case "mcmeta":
      return "json";
    case "js":
    case "mjs":
    case "cjs":
    case "jsx":
      return "javascript";
    case "ts":
    case "mts":
    case "cts":
    case "tsx":
      return "typescript";
    case "html":
    case "htm":
    case "xhtml":
      return "html";
    case "css":
      return "css";
    case "scss":
      return "scss";
    case "less":
      return "less";
    case "md":
    case "markdown":
      return "markdown";
    case "xml":
    case "svg":
    case "xsd":
    case "xsl":
      return "xml";
    case "yml":
    case "yaml":
      return "yaml";
    case "toml":
    case "properties":
    case "ini":
    case "cfg":
    case "conf":
    case "config":
    case "lang":
    case "env":
      return "ini";
    case "sh":
    case "bash":
    case "zsh":
    case "fish":
      return "shell";
    case "bat":
    case "cmd":
      return "bat";
    case "ps1":
    case "psm1":
      return "powershell";
    case "py":
      return "python";
    case "java":
      return "java";
    case "lua":
      return "lua";
    case "sql":
      return "sql";
    default:
      return "plaintext";
  }
}

const EDITOR_OPTIONS: NonNullable<EditorProps["options"]> = {
  automaticLayout: true,
  fontFamily: "'Obel Mono', 'Cascadia Code', Consolas, monospace",
  fontSize: 13,
  lineHeight: 20,
  tabSize: 2,
  insertSpaces: true,
  detectIndentation: true,
  trimAutoWhitespace: true,
  wordWrap: "on",
  wrappingIndent: "indent",
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  cursorBlinking: "smooth",
  cursorSmoothCaretAnimation: "on",
  renderLineHighlight: "all",
  renderWhitespace: "selection",
  guides: {
    indentation: true,
    bracketPairs: false,
  },
  bracketPairColorization: { enabled: false },
  padding: { top: 12, bottom: 12 },
  contextmenu: true,
  quickSuggestions: { other: true, comments: false, strings: false },
  suggestOnTriggerCharacters: true,
  acceptSuggestionOnEnter: "on",
  tabCompletion: "on",
  formatOnPaste: true,
  formatOnType: true,
  autoClosingBrackets: "languageDefined",
  autoClosingQuotes: "languageDefined",
  autoIndent: "full",
  folding: true,
  foldingHighlight: true,
  showFoldingControls: "mouseover",
  unfoldOnClickAfterEndOfLine: true,
  linkedEditing: true,
  scrollbar: {
    verticalScrollbarSize: 10,
    horizontalScrollbarSize: 10,
    useShadows: false,
  },
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  fixedOverflowWidgets: true,
  mouseWheelZoom: true,
  lineNumbersMinChars: 3,
  glyphMargin: false,
  lineDecorationsWidth: 10,
  renderValidationDecorations: "on",
};

const EDITOR_WRAPPER_PROPS: NonNullable<EditorProps["wrapperProps"]> = {
  style: {
    display: "flex",
    position: "relative",
    textAlign: "initial",
    width: "100%",
    flex: "1 1 0%",
    minHeight: 0,
  },
};

const EDITOR_LOADING = (
  <div className="flex h-full w-full items-center justify-center bg-app">
    <Loader className="text-[24px] text-[#22c55e]" />
  </div>
);

export interface CodeEditorProps {
  value: string;
  filePath: string;
  fileName: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCursorChange: (cursor: { line: number; col: number }) => void;
}

export function CodeEditor({
  value,
  filePath,
  fileName,
  onChange,
  onSave,
  onCursorChange,
}: CodeEditorProps) {
  const onSaveRef = useRef(onSave);
  const onCursorChangeRef = useRef(onCursorChange);
  onSaveRef.current = onSave;
  onCursorChangeRef.current = onCursorChange;

  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    },
    [],
  );

  const handleChange = useCallback(
    (next: string | undefined) => onChange(next ?? ""),
    [onChange],
  );

  const language = useMemo(() => languageForFile(fileName), [fileName]);
  const modelPath = useMemo(
    () =>
      `inmemory://tinker/${filePath
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/")}`,
    [filePath],
  );

  const handleMount: OnMount = (editor, instance) => {
    cleanupRef.current?.();

    const cursorListener = editor.onDidChangeCursorPosition((event) => {
      onCursorChangeRef.current({
        line: event.position.lineNumber,
        col: event.position.column,
      });
    });
    const saveAction = editor.addAction({
      id: "tinker.files.save",
      label: "Save file",
      keybindings: [instance.KeyMod.CtrlCmd | instance.KeyCode.KeyS],
      run: () => {
        onSaveRef.current();
      },
    });

    cleanupRef.current = () => {
      cursorListener.dispose();
      saveAction.dispose();
    };
    editor.focus();
  };

  return (
    <div className="flex min-h-[420px] w-full grow flex-col bg-app">
      <Editor
        value={value}
        language={language}
        path={modelPath}
        theme={THEME_NAME}
        onChange={handleChange}
        onMount={handleMount}
        loading={EDITOR_LOADING}
        options={EDITOR_OPTIONS}
        wrapperProps={EDITOR_WRAPPER_PROPS}
      />
    </div>
  );
}
