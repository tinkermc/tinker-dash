import { useState } from "react";
import { IconButton } from "@/ui/components/IconButton";
import { InstalledModsDialog } from "@/ui/components/InstalledModsDialog";
import { ModListItem } from "@/ui/components/ModListItem";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { Switch } from "@/ui/components/Switch";
import XBold from "@/ui/icons/XBold";
import type { Mod } from "../gen/tinker/v1/server_pb";
import { Modal } from "./Modal";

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
          <ModListItem
            key={mod.path}
            image={mod.iconPath || undefined}
            name={mod.name}
            version={[mod.version, mod.author].filter(Boolean).join(" · ")}
            action={<Switch checked={mod.enabled} disabled />}
            updateAvaliable={!mod.isLatest}
          />
        ))}
      </InstalledModsDialog>
    </Modal>
  );
}