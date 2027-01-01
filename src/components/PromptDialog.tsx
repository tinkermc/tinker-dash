// A small "are you sure?" / "type a value" window.
//   const [prompt, ask] = usePrompt();
//   ask({ title: "Rename file", confirmText: "Rename", input: { title: "Name" }, onConfirm: (name) => … });
//   ask({ title: "Delete notes.txt?", confirmText: "Delete", typeToConfirm: { phrase: "notes.txt" }, onConfirm: () => … });
//   …and render {prompt} somewhere in the page.
import { useRef, useState, type ReactNode } from "react";
import { Banner } from "@/ui/components/Banner";
import { InputField } from "@/ui/components/InputField";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { errorMessage } from "../lib/agent";
import { inputClass } from "./fields";
import { ShellDialog } from "./Modal";

type ButtonColor = "green" | "red" | "gray" | "gray-warning" | "gray-dangerous" | "gray-success" | "purple" | "blue";
type ShellDialogColor = "green" | "red" | "gray" | "purple" | "blue" | "gray-transparent" | "gray-dangerous" | "gray-success" | "gray-warning";

export type PromptOptions = {
  title: ReactNode;
  description?: ReactNode;
  color?: ShellDialogColor;
  icon?: ReactNode;
  tone?: "default" | "danger";
  confirmText: string;
  confirmColor?: ButtonColor;
  confirmIcon?: ReactNode;
  input?: {
    title: string;
    placeholder?: string;
    initial?: string;
    helper?: string;
    required?: boolean;
    type?: "text" | "number";
    trailing?: ReactNode;
    color?: ButtonColor;
    // Oldest first; ↑/↓ cycles through them in the input.
    history?: string[];
  };
  // For dangerous/important actions: the user must type `phrase` exactly
  // before the confirm button becomes available.
  typeToConfirm?: {
    phrase: string;
    title?: ReactNode;
    placeholder?: string;
    helper?: ReactNode;
  };
  // Throw to keep the window open; the error is shown inside it.
  onConfirm: (value: string) => Promise<unknown> | unknown;
};

export function usePrompt(): [ReactNode, (options: PromptOptions) => void] {
  const [options, setOptions] = useState<PromptOptions | null>(null);
  const element = options ? <PromptDialog options={options} onClose={() => setOptions(null)} /> : null;
  return [element, setOptions];
}

function PromptDialog({ options, onClose }: { options: PromptOptions; onClose: () => void }) {
  const [value, setValue] = useState(options.input?.initial ?? "");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = options.input?.history ?? [];
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const draftRef = useRef(options.input?.initial ?? "");
  const type = options.typeToConfirm;
  const inputValid = !options.input?.required || value.trim() !== "";
  const confirmationValid = !type || confirmation.trim() === type.phrase.trim();
  const valid = inputValid && confirmationValid;

  async function confirm(
    current = value,
    currentConfirmation = confirmation,
  ) {
    if (busy) return;
    if (options.input?.required && current.trim() === "") return;
    if (type && currentConfirmation.trim() !== type.phrase.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await options.onConfirm(current.trim());
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const input = options.input;
  const body = [
    input ? (
      <InputField
        key="input"
        required={input.required}
        title={input.title}
        helperText={input.helper}
        trailing={input.trailing}
        input={
          <input
            autoFocus={!type}
            className={inputClass}
            placeholder={input.placeholder}
            type={input.type ?? "text"}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setHistoryIndex(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void confirm(event.currentTarget.value);
              } else if (event.key === "ArrowUp" && history.length > 0) {
                event.preventDefault();
                if (historyIndex === null) {
                  draftRef.current = value;
                  setHistoryIndex(history.length - 1);
                  setValue(history[history.length - 1]);
                } else if (historyIndex > 0) {
                  setHistoryIndex(historyIndex - 1);
                  setValue(history[historyIndex - 1]);
                }
              } else if (event.key === "ArrowDown" && historyIndex !== null) {
                event.preventDefault();
                if (historyIndex >= history.length - 1) {
                  setHistoryIndex(null);
                  setValue(draftRef.current);
                } else {
                  setHistoryIndex(historyIndex + 1);
                  setValue(history[historyIndex + 1]);
                }
              }
            }}
          />
        }
      />
    ) : null,
    type ? (
      <InputField
        key="confirmation"
        required={true}
        title={type.title ?? "Type to confirm"}
        helperText={
          type.helper ??
          `Type ${type.phrase} exactly to enable ${options.confirmText}.`
        }
        input={
          <input
            autoFocus={!input}
            autoComplete="off"
            spellCheck={false}
            className={inputClass}
            placeholder={type.placeholder ?? type.phrase}
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void confirm(value, event.currentTarget.value);
              }
            }}
          />
        }
      />
    ) : null,
    error ? <Banner key="error" variant="error" title={error} /> : null,
  ].filter(Boolean);

  return (
    <ShellDialog
      open
      onClose={onClose}
      title={options.title}
      description={options.description}
      icon={options.icon}
      color={options.confirmColor ?? "green"}
      tone={options.tone}
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton
            icon={options.confirmIcon ?? null}
            text={busy ? "Working…" : options.confirmText}
            color={options.confirmColor ?? "green"}
            disabled={!valid || busy}
            onClick={() => void confirm()}
          />
        </>
      }
    >
      {body.length ? body : undefined}
    </ShellDialog>
  );
}
