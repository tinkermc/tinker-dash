// Pop-up messages in the bottom-right corner, using the Subframe Toast design.
//   notify.success("Server started")
//   notify.error("Couldn't start", errorMessage(err))
//   notify.error({
//     title: "Error detected",
//     description: "Error 53. Click below to diagnose.",
//     trailing: <PrimaryButton text="Diagnose" onClick={diagnoseButton.onClick} />,
//   })
import * as SubframeCore from "@subframe/core";
import type { ReactNode } from "react";
import { Toast } from "@/ui/components/Toast";
import OutlineCancel from "@/ui/icons/OutlineCancel";
import OutlineInfo from "@/ui/icons/OutlineInfo";
import RoundCheckCircleOutline from "@/ui/icons/RoundCheckCircleOutline";
import OutlineWarn from "@/ui/icons/OutlineWarn";

type Variant = "success" | "error" | "info" | "warn";

export interface NotificationOptions {
  title: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
}

const icons: Record<Variant, ReactNode> = {
  success: <RoundCheckCircleOutline />,
  error: <OutlineCancel />,
  info: <OutlineInfo />,
  warn: <OutlineWarn />,
};

function show(variant: Variant, title: ReactNode, description?: ReactNode, trailing?: ReactNode) {
  return SubframeCore.toast.custom(
    (id) => (
      <Toast
        className="cursor-pointer"
        variant={variant}
        icon={icons[variant]}
        title={title}
        description={description}
        trailing={trailing}
        onClick={() => SubframeCore.toast.dismiss(id)}
      />
    ),
    { duration: variant === "error" ? 8000 : 4000 }
  );
}

function isNotificationOptions(value: unknown): value is NotificationOptions {
  return typeof value === "object" && value !== null && "title" in value;
}

function createNotifier(variant: Variant) {
  function notifyVariant(options: NotificationOptions): ReturnType<typeof show>;
  function notifyVariant(
    title: ReactNode,
    description?: ReactNode,
    trailing?: ReactNode
  ): ReturnType<typeof show>;
  function notifyVariant(
    titleOrOptions: ReactNode | NotificationOptions,
    description?: ReactNode,
    trailing?: ReactNode
  ) {
    if (isNotificationOptions(titleOrOptions)) {
      return show(
        variant,
        titleOrOptions.title,
        titleOrOptions.description,
        titleOrOptions.trailing
      );
    }

    console[variant === "success" ? "log" : variant](titleOrOptions, description, trailing);
    return show(variant, titleOrOptions, description, trailing);
  }

  return notifyVariant;
}

export const notify = {
  success: createNotifier("success"),
  error: createNotifier("error"),
  info: createNotifier("info"),
  warn: createNotifier("warn"),
};

// Put this once near the top of the app.
export function Toaster() {
  return (
    <SubframeCore.Toaster
      position="bottom-right"
      visibleToasts={4}
      style={{ pointerEvents: "auto" }}
    />
  );
}
