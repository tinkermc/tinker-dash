import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useFocusScopeBranch } from "@radix-ui/react-focus-scope";
import ChevronRight12Filled from "@/ui/icons/ChevronRight12Filled";
import RoundCheck from "@/ui/icons/RoundCheck";
import { errorMessage } from "../../../lib/agent";
import { notify } from "../../../lib/notify";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ContextMenuTone = "default" | "danger" | "warning" | "success";

export type ContextMenuAction = {
  type?: "item";
  label: string;
  icon?: ReactNode;
  onSelect?: () => void | Promise<void>;
  disabled?: boolean;
  /** Shown as a native tooltip when the item is disabled. */
  disabledReason?: string;
  /** Matches the existing primary button colors (red delete, amber kick, green success). */
  tone?: ContextMenuTone;
  /** Right-aligned shortcut hint. Only set this when the shortcut is actually wired up. */
  shortcut?: string;
  /** When defined, renders a checkmark on the right (on/off item). */
  checked?: boolean;
  submenu?: ContextMenuItems;
  /** Escape hatch: fully replace the inner row content while keeping hover/disabled handling. */
  render?: (state: { disabled: boolean; active: boolean }) => ReactNode;
};

export type ContextMenuSeparator = { type: "separator" };
export type ContextMenuLabel = { type: "label"; label: string };
export type ContextMenuEntry =
  | ContextMenuAction
  | ContextMenuSeparator
  | ContextMenuLabel;
export type ContextMenuItems = ContextMenuEntry[] | (() => ContextMenuEntry[]);

export type ContextMenuHeader = {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
};
export type ContextMenuHeaderSource =
  | ContextMenuHeader
  | (() => ContextMenuHeader | undefined)
  | undefined;

export type ContextMenuOpenEvent = {
  preventDefault(): void;
  stopPropagation(): void;
  clientX: number;
  clientY: number;
  target: EventTarget | null;
};

// ---------------------------------------------------------------------------
// Store / host plumbing
// ---------------------------------------------------------------------------

const MENU_ATTR = "data-tinker-context-menu";

type ContextMenuRequest = {
  id: number;
  x: number;
  y: number;
  items: ContextMenuEntry[];
  header?: ContextMenuHeader;
};

type ContextMenuDispatcher = (request: Omit<ContextMenuRequest, "id">) => void;

const ContextMenuHostContext = createContext<ContextMenuDispatcher | null>(null);

// The root provider is the fallback for the imperative openContextMenu() helper.
// Modal-local providers are pushed on top while a dialog is open.
const fallbackDispatchers: ContextMenuDispatcher[] = [];
let nextRequestId = 0;

function currentFallbackDispatcher(): ContextMenuDispatcher | null {
  return fallbackDispatchers[fallbackDispatchers.length - 1] ?? null;
}

function resolveItems(source: ContextMenuItems): ContextMenuEntry[] {
  return typeof source === "function" ? source() : source;
}

function resolveHeader(
  source: ContextMenuHeaderSource,
): ContextMenuHeader | undefined {
  return typeof source === "function" ? source() : source;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("input, textarea, select")) return true;
  const editable = target.closest("[contenteditable]");
  return editable instanceof HTMLElement && editable.isContentEditable;
}

function dispatchMenu(
  dispatcher: ContextMenuDispatcher | null,
  event: ContextMenuOpenEvent,
  items: ContextMenuItems,
  header: ContextMenuHeaderSource,
): boolean {
  // Keep the native menu (cut/copy/paste) in text fields, search boxes, etc.
  if (isEditableTarget(event.target)) return false;
  if (!dispatcher) return false;

  event.preventDefault();
  event.stopPropagation();

  let x = event.clientX;
  let y = event.clientY;
  // The context-menu key / Shift+F10 gives 0,0 coordinates; anchor the menu
  // to the focused target instead of the top-left corner of the window.
  if (x === 0 && y === 0 && event.target instanceof Element) {
    const rect = event.target.getBoundingClientRect();
    x = rect.left + 8;
    y = rect.bottom + 4;
  }

  dispatcher({
    x,
    y,
    items: resolveItems(items),
    header: resolveHeader(header),
  });
  return true;
}

/**
 * Wraps the app (and each Modal) and renders the single context menu surface
 * for triggers inside it. The menu itself is portalled to document.body so it
 * is never clipped by overflow-hidden containers.
 */
export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ContextMenuRequest | null>(null);

  const dispatch = useCallback<ContextMenuDispatcher>((next) => {
    nextRequestId += 1;
    setRequest({ ...next, id: nextRequestId });
  }, []);

  const close = useCallback(() => setRequest(null), []);

  useEffect(() => {
    fallbackDispatchers.push(dispatch);
    return () => {
      const index = fallbackDispatchers.lastIndexOf(dispatch);
      if (index !== -1) fallbackDispatchers.splice(index, 1);
    };
  }, [dispatch]);

  return (
    <ContextMenuHostContext.Provider value={dispatch}>
      {children}
      {request
        ? createPortal(
            <RootContextMenu request={request} onClose={close} />,
            document.body,
          )
        : null}
    </ContextMenuHostContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Hook version. Spread triggerProps on any element:
 *
 *   const menu = useContextMenu(() => [...items], header);
 *   <div {...menu.triggerProps}>...</div>
 */
export function useContextMenu(
  items: ContextMenuItems,
  header?: ContextMenuHeaderSource,
) {
  const hostDispatch = useContext(ContextMenuHostContext);

  const open = useCallback(
    (event: ContextMenuOpenEvent) => {
      const dispatcher = hostDispatch ?? currentFallbackDispatcher();
      return dispatchMenu(dispatcher, event, items, header);
    },
    [header, hostDispatch, items],
  );

  return useMemo(
    () => ({
      triggerProps: { onContextMenu: open },
      open,
    }),
    [open],
  );
}

type TriggerProps = {
  onContextMenu?: (event: ReactMouseEvent<HTMLElement>) => void;
};

/**
 * Wrapper version. Clones its single child (no extra DOM node) and merges an
 * onContextMenu handler with any the child already has:
 *
 *   <ContextMenu items={fileMenu} header={fileHeader}>
 *     <ExplorerItem ... />
 *   </ContextMenu>
 */
export function ContextMenu({
  items,
  header,
  children,
}: {
  items: ContextMenuItems;
  header?: ContextMenuHeaderSource;
  children: ReactElement;
}) {
  const { triggerProps } = useContextMenu(items, header);

  if (!isValidElement<TriggerProps>(children)) {
    return <>{children}</>;
  }

  const childHandler = children.props.onContextMenu;
  return cloneElement(children, {
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => {
      childHandler?.(event);
      if (event.defaultPrevented) return;
      triggerProps.onContextMenu?.(event);
    },
  });
}

/**
 * Imperative escape hatch. Uses the nearest/root ContextMenuProvider:
 *
 *   openContextMenu(event, [{ label: "Copy", onSelect: () => copyText(...) }]);
 */
export function openContextMenu(
  event: ContextMenuOpenEvent,
  items: ContextMenuItems,
  header?: ContextMenuHeaderSource,
): boolean {
  return dispatchMenu(currentFallbackDispatcher(), event, items, header);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const TONE_STYLES: Record<
  ContextMenuTone,
  { text: string; icon: string; activeText: string; activeIcon: string }
> = {
  default: {
    text: "text-[#d8dde4]",
    icon: "text-[#8b93a1]",
    activeText: "text-white",
    activeIcon: "text-white",
  },
  danger: {
    text: "text-[#ef4444]",
    icon: "text-[#ef4444]",
    activeText: "text-[#f87171]",
    activeIcon: "text-[#f87171]",
  },
  warning: {
    text: "text-[#f59e0b]",
    icon: "text-[#f59e0b]",
    activeText: "text-[#fbbf24]",
    activeIcon: "text-[#fbbf24]",
  },
  success: {
    text: "text-[#4ade80]",
    icon: "text-[#4ade80]",
    activeText: "text-[#86efac]",
    activeIcon: "text-[#86efac]",
  },
};

function RootContextMenu({
  request,
  onClose,
}: {
  request: ContextMenuRequest;
  onClose: () => void;
}) {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(`[${MENU_ATTR}]`)) {
        return;
      }
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    };
    const handleBlur = () => onClose();
    const handleResize = () => onClose();
    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(`[${MENU_ATTR}]`)) {
        return;
      }
      onClose();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [onClose]);

  return (
    <MenuPanel
      key={request.id}
      entries={request.items}
      header={request.header}
      anchor={{ kind: "point", x: request.x, y: request.y }}
      level={0}
      onCloseAll={onClose}
    />
  );
}

type PanelAnchor =
  | { kind: "point"; x: number; y: number }
  | { kind: "submenu"; rect: DOMRect };

type SubmenuState = {
  index: number;
  entries: ContextMenuEntry[];
  rect: DOMRect;
};

function runAction(entry: ContextMenuAction) {
  if (entry.disabled || !entry.onSelect) return;
  try {
    const result = entry.onSelect();
    if (result && typeof (result as Promise<void>).then === "function") {
      void Promise.resolve(result).catch((error: unknown) => {
        notify.error("Couldn't run that action", errorMessage(error));
      });
    }
  } catch (error) {
    notify.error("Couldn't run that action", errorMessage(error));
  }
}

function MenuPanel({
  entries,
  header,
  anchor,
  level,
  onCloseAll,
  onBack,
}: {
  entries: ContextMenuEntry[];
  header?: ContextMenuHeader;
  anchor: PanelAnchor;
  level: number;
  onCloseAll: () => void;
  onBack?: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelNode, setPanelNode] = useState<HTMLDivElement | null>(null);
  const setPanelRef = useCallback((el: HTMLDivElement | null) => {
    panelRef.current = el;
    if (el) setPanelNode(el);
  }, []);
  // Portalled menus live outside a modal's DOM subtree. Registering the panel
  // as a Radix focus-scope branch lets the menu take focus without the dialog
  // pulling focus back out of it.
  useFocusScopeBranch(panelNode);
  const rowRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const hoverTimerRef = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [submenu, setSubmenu] = useState<SubmenuState | null>(null);
  const [position, setPosition] = useState({
    left: 0,
    top: 0,
    originX: 0,
    originY: 0,
    ready: false,
  });

  const isSubmenu = anchor.kind === "submenu";
  const anchorLeft = anchor.kind === "point" ? anchor.x : anchor.rect.left;
  const anchorRight = anchor.kind === "point" ? anchor.x : anchor.rect.right;
  const anchorTop = anchor.kind === "point" ? anchor.y : anchor.rect.top;

  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    const margin = 8;
    const rect = el.getBoundingClientRect();
    let left: number;
    let top: number;

    if (anchor.kind === "point") {
      left = anchor.x;
      top = anchor.y;
    } else {
      left = anchor.rect.right + 6;
      top = anchor.rect.top - 5;
      if (left + rect.width > window.innerWidth - margin) {
        left = anchor.rect.left - rect.width - 6;
      }
    }

    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    const clampedLeft = Math.max(margin, Math.min(left, maxLeft));
    const clampedTop = Math.max(margin, Math.min(top, maxTop));

    setPosition((current) => {
      if (
        current.ready &&
        current.left === clampedLeft &&
        current.top === clampedTop
      ) {
        return current;
      }
      return {
        left: clampedLeft,
        top: clampedTop,
        originX: clampedLeft < left ? 100 : 0,
        originY: clampedTop < top ? 100 : 0,
        ready: true,
      };
    });
    // Primitive anchor values keep this from re-running every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorLeft, anchorRight, anchorTop, isSubmenu, entries, header]);

  useEffect(() => {
    // Wait a frame so Radix's focus-scope branch registry has the panel node
    // before we move focus into it.
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };
  }, []);

  const actionableIndices = useMemo(() => {
    const indices: number[] = [];
    entries.forEach((entry, index) => {
      if (entry.type === "separator" || entry.type === "label") return;
      if (entry.disabled) return;
      indices.push(index);
    });
    return indices;
  }, [entries]);

  function clearHoverTimer() {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  function openSubmenuNow(index: number, entry: ContextMenuAction) {
    clearHoverTimer();
    if (!entry.submenu) return;
    const row = rowRefs.current.get(index);
    if (!row) return;
    const nextEntries = resolveItems(entry.submenu);
    setSubmenu({ index, entries: nextEntries, rect: row.getBoundingClientRect() });
  }

  function scheduleSubmenu(index: number, entry: ContextMenuAction) {
    clearHoverTimer();
    if (submenu?.index === index) return;
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      const row = rowRefs.current.get(index);
      if (!row || !entry.submenu) return;
      const nextEntries = resolveItems(entry.submenu);
      setSubmenu({
        index,
        entries: nextEntries,
        rect: row.getBoundingClientRect(),
      });
    }, 110);
  }

  function activate(entry: ContextMenuAction) {
    if (entry.disabled) return;
    clearHoverTimer();
    onCloseAll();
    runAction(entry);
  }

  function handleRowMouseEnter(index: number, entry: ContextMenuAction) {
    if (entry.disabled) return;
    setActiveIndex(index);
    panelRef.current?.focus({ preventScroll: true });
    if (entry.submenu) {
      scheduleSubmenu(index, entry);
    } else {
      clearHoverTimer();
      if (submenu && submenu.index !== index) setSubmenu(null);
    }
  }

  function handleRowClick(index: number, entry: ContextMenuAction) {
    if (entry.disabled) return;
    if (entry.submenu) {
      openSubmenuNow(index, entry);
      return;
    }
    activate(entry);
  }

  function selectIndex(index: number) {
    if (index < 0) return;
    setActiveIndex(index);
    rowRefs.current.get(index)?.scrollIntoView({ block: "nearest" });
  }

  function moveActive(delta: 1 | -1) {
    if (actionableIndices.length === 0) return;
    const currentPos = actionableIndices.indexOf(activeIndex);
    let nextPos: number;
    if (currentPos === -1) {
      nextPos = delta === 1 ? 0 : actionableIndices.length - 1;
    } else {
      nextPos =
        (currentPos + delta + actionableIndices.length) %
        actionableIndices.length;
    }
    clearHoverTimer();
    setSubmenu(null);
    selectIndex(actionableIndices[nextPos]);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveActive(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveActive(-1);
        break;
      case "Home":
        event.preventDefault();
        clearHoverTimer();
        setSubmenu(null);
        selectIndex(actionableIndices[0] ?? -1);
        break;
      case "End":
        event.preventDefault();
        clearHoverTimer();
        setSubmenu(null);
        selectIndex(actionableIndices[actionableIndices.length - 1] ?? -1);
        break;
      case "ArrowRight": {
        const entry = entries[activeIndex];
        if (
          entry &&
          entry.type !== "separator" &&
          entry.type !== "label" &&
          !entry.disabled &&
          entry.submenu
        ) {
          event.preventDefault();
          openSubmenuNow(activeIndex, entry);
        }
        break;
      }
      case "ArrowLeft":
        if (onBack) {
          event.preventDefault();
          event.stopPropagation();
          onBack();
        }
        break;
      case "Enter":
      case " ": {
        const entry = entries[activeIndex];
        if (
          !entry ||
          entry.type === "separator" ||
          entry.type === "label" ||
          entry.disabled
        ) {
          break;
        }
        event.preventDefault();
        if (entry.submenu) openSubmenuNow(activeIndex, entry);
        else activate(entry);
        break;
      }
      case "Tab":
        onCloseAll();
        break;
      default:
        break;
    }
  }

  function renderHeader() {
    if (!header) return null;
    return (
      <div className="mb-1 flex min-w-0 items-center gap-2.5 border-b border-solid border-stroke px-2 pt-1.5 pb-2.5">
        {header.icon ? (
          <span className="flex h-7 w-7 flex-none items-center justify-center overflow-hidden rounded-[6px] text-[16px] leading-none text-[#9aa2ae] [&_img]:h-7 [&_img]:w-7 [&_img]:rounded-[6px] [&_img]:object-cover">
            {header.icon}
          </span>
        ) : null}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-['Inter'] text-[13px] font-[600] leading-[18px] text-white">
            {header.title}
          </span>
          {header.subtitle ? (
            <span className="truncate font-['Inter'] text-[11px] font-[400] leading-[15px] text-[#7a828e]">
              {header.subtitle}
            </span>
          ) : null}
        </span>
      </div>
    );
  }

  function renderEntry(entry: ContextMenuEntry, index: number) {
    if (entry.type === "separator") {
      return (
        <div
          key={`separator-${index}`}
          role="separator"
          className="my-1 h-px w-full flex-none bg-divider"
        />
      );
    }

    if (entry.type === "label") {
      return (
        <div
          key={`label-${index}-${entry.label}`}
          className="px-2 pt-1.5 pb-1 font-['Inter'] text-[10.5px] font-[600] uppercase leading-[14px] tracking-[0.06em] text-[#6b7280]"
        >
          {entry.label}
        </div>
      );
    }

    const tone = TONE_STYLES[entry.tone ?? "default"];
    const active = !entry.disabled && activeIndex === index;
    const rowToneText = active ? tone.activeText : tone.text;
    const rowToneIcon = active ? tone.activeIcon : tone.icon;

    return (
      <div
        key={`item-${index}-${entry.label}`}
        ref={(el) => {
          if (el) rowRefs.current.set(index, el);
          else rowRefs.current.delete(index);
        }}
        role={entry.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
        aria-checked={entry.checked !== undefined ? entry.checked : undefined}
        aria-disabled={entry.disabled || undefined}
        title={entry.disabled ? entry.disabledReason : undefined}
        onMouseEnter={() => handleRowMouseEnter(index, entry)}
        onClick={() => handleRowClick(index, entry)}
        className={`flex min-h-[32px] w-full cursor-default items-center gap-2 rounded-[6px] px-2 py-1.5 text-left outline-none transition-colors duration-100 ${
          active ? "bg-menu-active" : ""
        } ${entry.disabled ? "opacity-45" : ""}`}
      >
        {entry.render ? (
          <div className="flex min-w-0 flex-1 items-center">
            {entry.render({ disabled: Boolean(entry.disabled), active })}
          </div>
        ) : (
          <>
            <span
              className={`flex h-4 w-4 flex-none items-center justify-center text-[16px] leading-none ${
                entry.icon ? rowToneIcon : ""
              }`}
            >
              {entry.icon}
            </span>
            <span
              className={`min-w-0 flex-1 truncate font-['Inter'] text-[13px] font-[400] leading-[18px] ${rowToneText}`}
            >
              {entry.label}
            </span>
            {entry.checked !== undefined ? (
              <span
                className={`flex h-4 w-4 flex-none items-center justify-center text-[14px] leading-none ${
                  entry.checked ? "text-[#22c55e]" : "text-transparent"
                }`}
              >
                <RoundCheck />
              </span>
            ) : null}
            {entry.shortcut ? (
              <span className="flex-none font-['Inter'] text-[11px] font-[400] leading-[16px] tracking-wide text-[#6b7280]">
                {entry.shortcut}
              </span>
            ) : null}
            {entry.submenu ? (
              <ChevronRight12Filled className="flex-none text-[12px] text-[#6b7280]" />
            ) : null}
          </>
        )}
      </div>
    );
  }

  const panel = (
    <div
      ref={setPanelRef}
      data-tinker-context-menu=""
      role="menu"
      aria-orientation="vertical"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      className="pointer-events-auto fixed flex min-w-[224px] max-w-[360px] flex-col overflow-hidden rounded-[10px] border border-solid border-stroke-strong bg-app p-1 font-['Inter'] text-[#d8dde4] shadow-[0px_18px_48px_-6px_#000000cc,0px_6px_16px_-4px_#00000080] outline-none select-none"
      style={{
        left: position.left,
        top: position.top,
        visibility: position.ready ? "visible" : "hidden",
        zIndex: 300 + level,
        transformOrigin: `${position.originX}% ${position.originY}%`,
        animation: position.ready
          ? "tinker-menu-in 120ms cubic-bezier(0.22, 1, 0.36, 1)"
          : undefined,
      }}
    >
      {renderHeader()}
      <div className="flex max-h-[min(480px,calc(100vh-84px))] flex-col overflow-y-auto">
        {entries.length > 0 ? (
          entries.map((entry, index) => renderEntry(entry, index))
        ) : (
          <div className="px-2 py-2 font-['Inter'] text-[12px] text-[#7a828e]">
            No actions available
          </div>
        )}
      </div>
      {submenu ? (
        <MenuPanel
          key={submenu.index}
          entries={submenu.entries}
          anchor={{ kind: "submenu", rect: submenu.rect }}
          level={level + 1}
          onCloseAll={onCloseAll}
          onBack={() => {
            setSubmenu(null);
            panelRef.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </div>
  );

  return createPortal(panel, document.body);
}
