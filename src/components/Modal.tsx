// A centered pop-up window with a dark backdrop. Closes on Escape or a click
// outside. Uses Subframe's Dialog (Radix) underneath.
import * as SubframeCore from "@subframe/core";
import { AnimatePresence, motion } from "motion/react";
import type { ReactElement, ReactNode } from "react";
import { ContextMenuProvider } from "@/ui/components/ContextMenu";
import { DialogShell, type DialogShellColor } from "@/ui/components/DialogShell";

export function Modal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactElement; // one element that forwards its ref, like DialogShell
}) {
  return (
    <SubframeCore.Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-60 flex items-center justify-center overflow-y-auto bg-black/60 p-4"
          >
            <SubframeCore.Dialog.Content
              asChild
              onPointerDownOutside={(event) => {
                const target = event.target;
                if (
                  target instanceof Element &&
                  target.closest("[data-tinker-context-menu]")
                ) {
                  event.preventDefault();
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="outline-none"
              >
                <ContextMenuProvider>{children}</ContextMenuProvider>
              </motion.div>
            </SubframeCore.Dialog.Content>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SubframeCore.Dialog.Root>
  );
}

type ShellDialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  color?: DialogShellColor;
  tone?: "default" | "danger" | "plus";
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
};

// The Subframe DialogShell inside a Modal, with its X button wired up.
export function ShellDialog({ open, onClose, className, ...shell }: ShellDialogProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <DialogShell
        className={className ? `outline-none ${className}` : "outline-none"}
        {...shell}
        onClick={(event) => {
          // DialogShell's X (last item in its top row) has no click handler of its own.
          const close = event.currentTarget.firstElementChild?.lastElementChild;
          if (close && close.contains(event.target as Node)) onClose();
        }}
      />
    </Modal>
  );
}
