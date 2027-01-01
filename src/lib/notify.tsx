// Pop-up messages in the bottom-right corner, using the Subframe Toast design.
//   notify.success("Server started")
//   notify.error("Couldn't start", errorMessage(err))
//   notify.success({
//     title: "Removed quick command",
//     description: "say …",
//     actions: [{ label: "Undo", icon: <RoundArrowBack />, onClick: restore }],
//   })
//   notify.error({
//     title: "Error detected",
//     description: "Error 53. Click below to diagnose.",
//     trailing: <PrimaryButton text="Diagnose" onClick={diagnoseButton.onClick} />,
//   })
import * as SubframeCore from "@subframe/core";
import type { ReactNode } from "react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { Toast } from "@/ui/components/Toast";
import OutlineCancel from "@/ui/icons/OutlineCancel";
import OutlineInfo from "@/ui/icons/OutlineInfo";
import RoundCheckCircleOutline from "@/ui/icons/RoundCheckCircleOutline";
import OutlineWarn from "@/ui/icons/OutlineWarn";

type Variant = "success" | "error" | "info" | "warn";

export type NotificationActionColor =
  | "green"
  | "red"
  | "gray"
  | "gray-warning"
  | "gray-dangerous"
  | "gray-success"
  | "gray-transparent";

export interface NotificationAction {
  label: string;
  icon?: ReactNode;
  color?: NotificationActionColor;
  /** Set to false to keep the notification open after clicking. */
  closeOnClick?: boolean;
  onClick: () => void | Promise<unknown>;
}

export interface NotificationOptions {
  title: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  actions?: NotificationAction[];
  /** How long the notification stays up, in milliseconds. */
  duration?: number;
}

const icons: Record<Variant, ReactNode> = {
  success: <RoundCheckCircleOutline />,
  error: <OutlineCancel />,
  info: <OutlineInfo />,
  warn: <OutlineWarn />,
};

function renderAction(
  action: NotificationAction,
  index: number,
  dismiss: () => void
) {
  return (
    <PrimaryButton
      key={`${index}:${action.label}`}
      size="sm"
      color={action.color ?? (index === 0 ? "green" : "gray")}
      icon={action.icon ?? null}
      text={action.label}
      onClick={(event) => {
        event.stopPropagation();
        try {
          const result = action.onClick();
          if (result && typeof (result as Promise<unknown>).catch === "function") {
            (result as Promise<unknown>).catch((err) => console.error(err));
          }
        } catch (err) {
          console.error(err);
        }
        if (action.closeOnClick !== false) dismiss();
      }}
    />
  );
}

function show(variant: Variant, options: NotificationOptions) {
  const actions = options.actions ?? [];
  const hasActions = actions.length > 0;
  return SubframeCore.toast.custom(
    (id) => {
      const dismiss = () => SubframeCore.toast.dismiss(id);
      const trailing =
        options.trailing || hasActions ? (
          <>
            {options.trailing}
            {actions.map((action, index) => renderAction(action, index, dismiss))}
          </>
        ) : undefined;
      return (
        <Toast
          className="cursor-pointer"
          variant={variant}
          icon={icons[variant]}
          title={options.title}
          description={options.description}
          trailing={trailing}
          onClick={dismiss}
        />
      );
    },
    {
      duration:
        options.duration ?? (variant === "error" ? 8000 : hasActions ? 10000 : 4000),
    }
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
      return show(variant, titleOrOptions);
    }

    console[variant === "success" ? "log" : variant](titleOrOptions, description, trailing);
    return show(variant, { title: titleOrOptions, description, trailing });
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
