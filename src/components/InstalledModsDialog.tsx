import { useState } from "react";
import {
  ContextMenu,
  type ContextMenuEntry,
  type ContextMenuHeader,
} from "@/ui/components/ContextMenu";
import { IconButton } from "@/ui/components/IconButton";
import { InstalledModsDialog } from "@/ui/components/InstalledModsDialog";
import { ModListItem } from "@/ui/components/ModListItem";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { Switch } from "@/ui/components/Switch";
import OutlineContentCopy from "@/ui/icons/OutlineContentCopy";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundInsertDriveFile from "@/ui/icons/RoundInsertDriveFile";
import RoundPlayArrow from "@/ui/icons/RoundPlayArrow";
import RoundRemoveRedEye from "@/ui/icons/RoundRemoveRedEye";
import XBold from "@/ui/icons/XBold";
import type { Mod } from "../gen/tinker/v1/server_pb";
import { errorMessage } from "../lib/agent";
import { copyText } from "../lib/external";
import { notify } from "../lib/notify";
import { Modal } from "./Modal";

const NOT_YET = "Needs an Agent update";

type Props = {
  open: boolean;
  onClose: () => void;
  mods: Mod[];
};

export function InstalledModsMenu({ open, onClose, mods }: Props) {
  const [query, setQuery] = useState("");
  const filtered = mods.filter((mod) =>
    mod.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function copyValue(value: string, title: string, description?: string) {
    try {
      await copyText(value);
      notify.success(title, description ?? value);
    } catch (error) {
      notify.error("Couldn't copy", errorMessage(error));
    }
  }

  function modMenuHeader(mod: Mod): ContextMenuHeader {
    return {
      icon: mod.iconPath ? (
        <img
          src={mod.iconPath}
          alt=""
          className="h-7 w-7 rounded-[6px] object-cover"
        />
      ) : (
        <RoundInsertDriveFile />
      ),
      title: mod.name,
      subtitle: mod.version ? `Version ${mod.version}` : "Version unknown",
    };
  }

  function modMenuItems(mod: Mod): ContextMenuEntry[] {
    return [
      {
        label: "Copy name",
        icon: <OutlineContentCopy />,
        onSelect: () => void copyValue(mod.name, "Copied mod name"),
      },
      {
        label: "Copy version",
        icon: <OutlineContentCopy />,
        disabled: !mod.version,
        disabledReason: "This mod doesn't report a version",
        onSelect: () => {
          if (mod.version) void copyValue(mod.version, "Copied version");
        },
      },
      {
        label: "Copy file path",
        icon: <OutlineContentCopy />,
        disabled: !mod.path,
        disabledReason: "File path unknown",
        onSelect: () => {
          if (mod.path) void copyValue(mod.path, "Copied file path");
        },
      },
      { type: "separator" },
      {
        label: mod.enabled ? "Disable" : "Enable",
        icon: mod.enabled ? <RoundRemoveRedEye /> : <RoundPlayArrow />,
        disabled: true,
        disabledReason: NOT_YET,
      },
      {
        label: "Remove",
        icon: <RoundDelete />,
        tone: "danger",
        disabled: true,
        disabledReason: NOT_YET,
      },
    ];
  }

  return (
    <Modal open={open} onClose={onClose}>
      <InstalledModsDialog
        className="outline-none"
        title="Installed mods"
        modsInstalledCount={mods.length}
        closeButton={<IconButton icon={<XBold />} color="gray" onClick={onClose} />}
        searchInput={
          <input
            className="w-full bg-transparent text-[14px] text-white outline-none placeholder:text-[#7a828e]"
            placeholder="Search installed mods…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        }
        footerSummary={`Showing ${filtered.length} of ${mods.length} mods`}
        actions={<PrimaryButton text="Done" color="gray" onClick={onClose} />}
      >
        {filtered.map((mod) => (
          <ContextMenu
            key={mod.path}
            items={() => modMenuItems(mod)}
            header={() => modMenuHeader(mod)}
          >
            <ModListItem
              image={mod.iconPath || undefined}
              name={mod.name}
              version={[mod.version, mod.author].filter(Boolean).join(" · ")}
              action={<Switch checked={mod.enabled} disabled />}
              updateAvaliable={!mod.isLatest}
            />
          </ContextMenu>
        ))}
      </InstalledModsDialog>
    </Modal>
  );
}
