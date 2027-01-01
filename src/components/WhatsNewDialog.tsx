import stableIcon from "../assets/icons/resources/transparents/stable.png";
import { PrimaryButton } from "../ui";
import { Modal } from "./Modal";
import { UpdateNotes } from "./UpdateNotes";

export function WhatsNewDialog({
  open,
  version,
  notes,
  onClose,
}: {
  open: boolean;
  version: string;
  notes: string;
  onClose: () => void;
}) {
  // UPDATELOG.md starts with its own "## What's new" heading; the dialog
  // already has a title, so don't repeat it.
  const body = notes
    .replace(/^\s*#{1,6}\s*what['’]?s new\s*(?:\r?\n+|$)/i, "")
    .trim();

  return (
    <Modal open={open} onClose={onClose}>
      <div className="flex max-h-[min(90vh,680px)] w-[min(92vw,500px)] flex-col items-center rounded-[24px] border border-solid border-stroke bg-card px-5 pb-5 pt-7 shadow-[0px_24px_64px_0px_#000000cc]">
        <div className="flex h-[76px] w-[76px] flex-none items-center justify-center overflow-hidden">
          <img
            src={stableIcon}
            alt="Tinker"
            className="h-full w-full rounded-full object-cover"
          />
        </div>

        <h2 className="mt-4 font-['Inter'] text-[26px] font-[700] leading-[32px] tracking-[-0.02em] text-white">
          Tinker updated
        </h2>
        <p className="mt-1 font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#9aa2ae]">
          {version ? `What's new in ${version}` : "What's new in 0.0.0"}
        </p>

        <UpdateNotes
          notes={body || notes}
          className="mt-5 max-h-[min(44vh,300px)] w-full text-left"
        />
        <PrimaryButton
          text="OK"
          color="green"
          className="mt-5 h-10 w-full flex-none cursor-pointer"
          onClick={onClose}
        >
        </PrimaryButton>
      </div>
    </Modal>
  );
}
