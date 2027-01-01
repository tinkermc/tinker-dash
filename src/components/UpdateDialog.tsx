import { AnimatePresence, motion } from "motion/react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { Banner, OutlineCancel, TinkerDash } from "@/ui/index";
import TabCloseRightOutlineRounded from "@/ui/icons/TabCloseRightOutlineRounded";
import BrowserUpdatedRounded from "@/ui/icons/BrowserUpdatedRounded";
import WarningBold from "@/ui/icons/WarningBold";

type UpdateDialogProps = {
  open: boolean;
  version: string;
  isDownloading: boolean;
  onUpdateNow: () => void;
  onUpdateOnExit: () => void;
  onSkip: () => void;
};

export function UpdateDialog({
  open,
  version,
  isDownloading,
  onUpdateNow,
  onUpdateOnExit,
  onSkip,
}: UpdateDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full max-w-[440px] flex-col items-start rounded-2xl border border-solid border-stroke bg-card shadow-[0px_24px_64px_1px_#000000]"
          >
            {/* Header */}
            <div className="flex w-full flex-col gap-4 border-b border-solid border-stroke px-6 py-4">
              <div className="flex w-full items-center gap-3">
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-[8px] bg-success-soft-strong">
                  <TinkerDash className="font-['Inter'] text-[18px] font-[400] leading-[27px] text-[#22c55e]" />
                </div>
                <h2 className="grow shrink-0 basis-0 font-['Inter'] text-[20px] font-[700] leading-[28px] text-[#ffffff]">
                  Update available (v{version})
                </h2>
              </div>
              <Banner
                title="Updates are highly recommended"
                icon={<WarningBold />}
                description="Outdated versions of Tinker can be unstable, especially if your Tinker Agent is on a newer version. Data loss or major errors could occur if you do not update."
                variant="error"
              />
            </div>

            {/* Body */}
            <div className="flex w-full flex-col items-start gap-4 px-6 py-5">
              {/* Action Buttons */}
              <div className="mt-1 flex w-full flex-col gap-2.5">
                <PrimaryButton
                  onClick={onUpdateNow}
                  disabled={isDownloading}
                  color="green"
                  icon={<BrowserUpdatedRounded />}
                  size="lg"
                  text={isDownloading ? "Downloading update..." : "Update now"}
                />

                <PrimaryButton
                  onClick={onUpdateOnExit}
                  disabled={isDownloading}
                  color="gray-success"
                  icon={<TabCloseRightOutlineRounded />}
                  size="lg"
                  text="Update on Exit"
                />

                <div className="my-1 h-[1px] w-full bg-divider" />

                <PrimaryButton
                  onClick={onSkip}
                  disabled={isDownloading}
                  color="transparent-whitetext"
                  icon={<OutlineCancel />}
                  size="md"
                  text="Skip (not recommended)"
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
