import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

export interface DirectionAwareTabItem {
  id: string | number;
  label: ReactNode;
  content: ReactNode;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction === 0 ? 0 : direction > 0 ? "100%" : "-100%",
    opacity: 0,
    filter: "blur(4px)",
  }),
  center: {
    x: 0,
    opacity: 1,
    filter: "none",
  },
  exit: (direction: number) => ({
    x: direction === 0 ? 0 : direction > 0 ? "-100%" : "100%",
    opacity: 0,
    filter: "blur(4px)",
  }),
};

/**
 * Measures an element's height via ResizeObserver so containers can smoothly
 * animate their height when switching between views of different sizes.
 */
function useMeasureHeight<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const next = el.getBoundingClientRect().height;
      if (next > 0) setHeight(next);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, height };
}

/**
 * Slides keyed content left or right based on `direction` (+1 = forward/right,
 * -1 = backward/left) and smoothly resizes height to fit the active content.
 */
export function DirectionAwareContent({
  activeKey,
  direction,
  children,
  className = "",
  smoothHeight = true,
}: {
  activeKey: string | number;
  direction: number;
  children: ReactNode;
  className?: string;
  smoothHeight?: boolean;
}) {
  const { ref, height } = useMeasureHeight<HTMLDivElement>();

  return (
    <MotionConfig transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}>
      <motion.div
        animate={smoothHeight ? { height } : undefined}
        className={`relative w-full overflow-hidden ${className}`}
      >
        <div ref={ref} className="w-full">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.div
              key={activeKey}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </MotionConfig>
  );
}

/**
 * Animated tabs for React + shadcn/ui-style layouts that slide content left
 * or right based on tab direction and smoothly resize to fit.
 */
export function DirectionAwareTabs({
  tabs,
  value,
  onChange,
  className = "",
  tabListClassName = "",
  contentClassName = "",
}: {
  tabs: DirectionAwareTabItem[];
  value?: string | number;
  onChange?: (id: string | number) => void;
  className?: string;
  tabListClassName?: string;
  contentClassName?: string;
}) {
  const [internalId, setInternalId] = useState<string | number>(tabs[0]?.id ?? 0);
  const activeId = value ?? internalId;

  const [direction, setDirection] = useState(0);
  const prevIndexRef = useRef(
    Math.max(
      0,
      tabs.findIndex((t) => t.id === activeId),
    ),
  );

  const activeIndex = useMemo(
    () => Math.max(0, tabs.findIndex((t) => t.id === activeId)),
    [tabs, activeId],
  );

  useEffect(() => {
    if (activeIndex !== prevIndexRef.current) {
      setDirection(activeIndex > prevIndexRef.current ? 1 : -1);
      prevIndexRef.current = activeIndex;
    }
  }, [activeIndex]);

  const handleSelect = (id: string | number) => {
    const nextIndex = tabs.findIndex((t) => t.id === id);
    if (nextIndex !== -1 && nextIndex !== activeIndex) {
      setDirection(nextIndex > activeIndex ? 1 : -1);
      prevIndexRef.current = nextIndex;
    }
    if (value === undefined) setInternalId(id);
    onChange?.(id);
  };

  const activeTab = tabs[activeIndex] ?? tabs[0];

  return (
    <div className={`flex w-full flex-col gap-3 ${className}`}>
      <div
        role="tablist"
        className={`relative flex w-fit items-center gap-1 rounded-xl border border-solid border-[#1f242b] bg-[#12151a] p-1 ${tabListClassName}`}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelect(tab.id)}
              className={`relative z-10 cursor-pointer rounded-lg px-3 py-1.5 font-['Inter'] text-[13px] font-[500] leading-[18px] transition-colors duration-150 ${
                isActive ? "text-[#04130a]" : "text-[#9ca3af] hover:text-[#ffffff]"
              }`}
            >
              {isActive ? (
                <motion.span
                  layoutId="direction-aware-tab-pill"
                  transition={{ type: "spring", bounce: 0.18, duration: 0.35 }}
                  className="absolute inset-0 -z-10 rounded-lg bg-[#22c55e] shadow-sm"
                />
              ) : null}
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab ? (
        <DirectionAwareContent
          activeKey={activeTab.id}
          direction={direction}
          className={contentClassName}
        >
          {activeTab.content}
        </DirectionAwareContent>
      ) : null}
    </div>
  );
}
