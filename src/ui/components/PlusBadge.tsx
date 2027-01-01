"use client";

/**
 * PlusBadge — Purple Halo Badge component
 * Badge with layout animation, live status dot, and animated gradient rim
 * Replicated from cult-ui's Halo Badge with purple branding
 */
import React, { useMemo, useState, type ComponentProps, type ReactNode, type SVGProps } from "react";
import { motion, useReducedMotion } from "motion/react";

import * as SubframeUtils from "@/ui/utils";
// import PlusSparkle from "@/ui/icons/PlusSparkle"; // Used via icon prop but TypeScript doesn't track usage through JSX

/* ─── Purple Rim Gradients (cult-ui color scheme adapted to purple) ─── */

type RimVariant = "default" | "success" | "destructive";

const RIM_BLOB_GRADIENTS: Record<
  RimVariant,
  { primaryBg: string; secondaryBg: string; tertiaryBg: string }
> = {
  default: {
    // Purple halo palette matching Plus branding
    primaryBg:
      "linear-gradient(90deg, #a855f7, #ec4899, #d946ef, #8b5cf6)",
    secondaryBg:
      "linear-gradient(90deg, #c084fc, #e879f9, #d946ef, #f0abfc)",
    tertiaryBg:
      "linear-gradient(90deg, #7c3aed, #a855f7, #c084fc)",
  },
  success: {
    primaryBg:
      "linear-gradient(90deg, #047857, #059669, #10b981, #14b8a6, #0d9488)",
    secondaryBg:
      "linear-gradient(90deg, #34d399, #6ee7b7, #2dd4bf, #5eead4)",
    tertiaryBg:
      "linear-gradient(90deg, #065f46, #047857, #0f766e)",
  },
  destructive: {
    primaryBg:
      "linear-gradient(90deg, #991b1b, #dc2626, #e11d48, #f43f5e, #be123c)",
    secondaryBg:
      "linear-gradient(90deg, #fb7185, #fda4af, #f87171, #fecdd3)",
    tertiaryBg:
      "linear-gradient(90deg, #7f1d1d, #b91c1c, #dc2626)",
  },
};

function badgeBorderGlowConfig(
  translucent: boolean,
  rimEmphasis: boolean,
  rimVariant: RimVariant = "default"
) {
  let idleOpacity: number;
  if (translucent) {
    idleOpacity = rimEmphasis ? 0.92 : 0.72;
  } else {
    idleOpacity = rimEmphasis ? 0.78 : 0.5;
  }
  const gradients = RIM_BLOB_GRADIENTS[rimVariant];
  return {
    opacityIdle: idleOpacity,
    primaryBg: gradients.primaryBg,
    secondaryBg: gradients.secondaryBg,
    tertiaryBg: gradients.tertiaryBg,
    primaryLeft: ["-5%", "75%", "-5%"],
    secondaryLeft: ["65%", "10%", "65%"],
    tertiaryLeft: ["25%", "55%", "25%"],
    durationMain: 6,
    durationSec: 5,
    durationTer: 4,
  };
}

function badgeFillBackgroundFor(
  translucent: boolean,
  interactive: boolean,
  rimEmphasis: boolean
) {
  if (translucent) {
    if (interactive && rimEmphasis) {
      return "linear-gradient(to bottom, color-mix(in oklch, var(--card) 88%, transparent) 0%, color-mix(in oklch, var(--card) 74%, transparent) 100%)";
    }
    return "linear-gradient(to bottom, color-mix(in oklch, var(--card) 82%, transparent) 0%, color-mix(in oklch, var(--card) 70%, transparent) 100%)";
  }
  if (interactive && rimEmphasis) {
    return "linear-gradient(to bottom, var(--card) 0%, color-mix(in oklch, var(--card) 90%, var(--muted)) 100%)";
  }
  return "linear-gradient(to bottom, var(--card) 0%, color-mix(in oklch, var(--card) 94%, var(--muted)) 100%)";
}

const layoutTransition = {
  type: "spring" as const,
  bounce: 0,
  duration: 0.32,
};

/** Variant style tokens for PlusBadge variants (default, secondary, destructive, outline). */
const BADGE_STYLES = {
  default: {},
  secondary: {},
  destructive: {},
  outline: {},
} as const;

/** Variants that use gradient rim + frosted surface (ghost/link stay minimal). */
const CHROMED_BADGE_VARIANTS = new Set<keyof typeof BADGE_STYLES>([
  "default",
  "secondary",
  "destructive",
  "outline",
]);

function badgeRimVariant(variant: keyof typeof BADGE_STYLES): RimVariant {
  if (variant === "destructive") {
    return "destructive";
  }
  return "default";
}

/**
 * Ambient underglow — radial brand ramps clipped to the pill for depth.
 */
function BadgeAmbientUnderglow({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[9999px]">
      <div
        className={SubframeUtils.twClassNames(
          "absolute inset-0",
          reduceMotion ? "opacity-[0.38]" : "opacity-50"
        )}
      >
        <div
          className="absolute inset-0 blur-2xl"
          style={{
            background:
              "radial-gradient(90% 70% at 50% 100%, rgba(168,85,247,0.35), rgba(139,92,246,0.18) 48%, transparent 62%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-70 blur-xl dark:opacity-50"
          style={{
            background:
              "radial-gradient(70% 55% at 30% 0%, rgba(236,72,153,0.28), rgba(139,92,246,0.12) 45%, transparent 58%)",
          }}
        />
      </div>
    </div>
  );
}

/** Scaled pill blobs for `h-5` badges with animated gradient rims */
function BadgeRimPillBlobs({
  borderGlow,
  reduceMotion,
}: {
  borderGlow: ReturnType<typeof badgeBorderGlowConfig>;
  reduceMotion: boolean;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-full">
      <motion.div
        animate={{
          opacity: reduceMotion
            ? borderGlow.opacityIdle * 0.82
            : borderGlow.opacityIdle,
        }}
        className="absolute inset-x-0 bottom-0 h-1/2"
        transition={{ duration: 0.25, ease: "easeOut" }}
      >
        <motion.div
          animate={{
            left: borderGlow.primaryLeft,
          }}
          className="-bottom-2 absolute h-10 w-28 blur-xl"
          style={{
            background: borderGlow.primaryBg,
          }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationMain,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
        <motion.div
          animate={{
            left: borderGlow.secondaryLeft,
          }}
          className="-bottom-1.5 absolute h-8 w-20 blur-lg"
          style={{
            background: borderGlow.secondaryBg,
          }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationSec,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
        <motion.div
          animate={{
            left: borderGlow.tertiaryLeft,
          }}
          className="-bottom-1 absolute h-6 w-16 blur-md"
          style={{
            background: borderGlow.tertiaryBg,
          }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationTer,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
      </motion.div>
    </div>
  );
}

const chromedLabelClasses: Record<
  "default" | "secondary" | "destructive" | "outline",
  string
> = {
  default: "text-primary",
  secondary: "text-muted-foreground",
  destructive:
    "text-destructive aria-invalid:text-destructive dark:aria-invalid:text-destructive",
  outline: "text-foreground",
};

/** Border tints aligned with purple theme */
const chromedBorderClasses: Record<
  "default" | "secondary" | "destructive" | "outline",
  string
> = {
  default:
    "border-[color-mix(in_oklch,var(--border)_72%,oklch(0.88_0.06_300))]",
  secondary:
    "border-[color-mix(in_oklch,var(--border)_72%,oklch(0.88_0.06_300))]",
  destructive:
    "border-[color-mix(in_oklch,var(--border)_65%,oklch(0.86_0.09_22))]",
  outline:
    "border-[color-mix(in_oklch,var(--border)_72%,oklch(0.88_0.06_300))]",
};

/** Count plain string/number length to pick perfect circle for single-digit */
function plainChildLength(children: ReactNode): number | null {
  if (typeof children === "string" || typeof children === "number") {
    return String(children).length;
  }
  return null;
}

/** Surface base with proper vertical alignment and PlusSparkle sizing */
const chromedSurfaceBase =
  "relative z-[1] flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full px-2 font-medium text-[0.625rem] leading-none tracking-tight antialiased outline-none transition-[background-color,backdrop-filter,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3";

function chromedShapeClasses(
  singleDigitCircle: boolean,
  multiDigitTabular: boolean
): string {
  if (singleDigitCircle) {
    return "size-5 px-0";
  }
  if (multiDigitTabular) {
    return "h-5 min-w-5 px-1.5";
  }
  return "h-5 px-2";
}

export interface PlusBadgeProps
  extends Omit<ComponentProps<typeof motion.span>, "children"> {
  variant?: "default" | "secondary" | "destructive" | "outline";
  children?: ReactNode;
  /** Leading "live" dot — opacity pulse only (respects reduced motion). */
  live?: boolean;
  /**
   * Animate width when label/children change. Prefer off for badges that update very frequently.
   * @default true
   */
  layout?: boolean;
  /** Avoids digit shift when children are numeric strings. */
  tabularNums?: boolean;
  /** Frosted inner surface so gradient blobs read through (matches other animated components). */
  translucent?: boolean;
  /** Icon to display — defaults to PlusSparkle if not provided */
  icon?: React.ReactNode;
  /** Whether the badge is interactive (hover/press states) */
  interactive?: boolean;
}

function PlusBadgeChrome({
  borderGlow,
  body,
  chromedKey,
  className,
  enableLayout,
  fillBackground,
  interactive,
  live,
  onMouseEnter,
  onMouseLeave,
  pulseTransition,
  reduceMotion,
  singleDigitCircle,
  multiDigitTabular,
  translucent,
  icon,
  ...props
}: {
  borderGlow: ReturnType<typeof badgeBorderGlowConfig>;
  body: ReactNode;
  chromedKey: keyof typeof chromedLabelClasses;
  className?: string;
  enableLayout: boolean;
  fillBackground: string;
  interactive: boolean;
  live: boolean;
  onMouseEnter?: ComponentProps<typeof motion.span>["onMouseEnter"];
  onMouseLeave?: ComponentProps<typeof motion.span>["onMouseLeave"];
  pulseTransition: { duration: number; ease: "easeInOut"; repeat: number };
  reduceMotion: boolean;
  singleDigitCircle: boolean;
  multiDigitTabular: boolean;
  translucent: boolean;
  icon?: React.ReactNode;
} & Omit<ComponentProps<typeof motion.span>, "children">) {
  const shapeClasses = chromedShapeClasses(singleDigitCircle, multiDigitTabular);

  return (
    <motion.span
      className={SubframeUtils.twClassNames(
        "relative inline-flex max-w-full items-center self-center leading-none",
        className
      )}
      data-slot="halo-badge"
      layout={enableLayout}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      transition={layoutTransition}
      {...props}
    >
      {translucent ? (
        <BadgeAmbientUnderglow reduceMotion={reduceMotion} />
      ) : null}
      {/*
        Inline baseline/line-height on the rim wrapper skews the inner pill inside `p-px`.
        `inline-flex` + `leading-none` + `text-[0]` keeps the ring concentric; text size is set on the inner surface.
      */}
      <span className="relative z-[1] inline-flex items-center justify-center rounded-full p-px text-[0] leading-none">
        <BadgeRimPillBlobs borderGlow={borderGlow} reduceMotion={reduceMotion} />
        <span
          className={SubframeUtils.twClassNames(
            chromedSurfaceBase,
            chromedLabelClasses[chromedKey],
            shapeClasses,
            interactive && "touch-manipulation",

            /* Shell border + shadows aligned with purple theme */
            "border",
            chromedBorderClasses[chromedKey],
            "shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,0_1px_2px_rgba(0,0,0,0.03),0_6px_18px_rgba(0,0,0,0.04)]",
            "dark:border-border/80 dark:shadow-[0_1px_0_rgba(255,255,255,0.05)_inset,0_1px_2px_rgba(0,0,0,0.28),0_6px_22px_rgba(0,0,0,0.32)]",
            interactive &&
              "fine-hover:hover:border-ring/50 fine-hover:hover:shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_1px_3px_rgba(0,0,0,0.05),0_8px_22px_rgba(0,0,0,0.06)]",
            interactive &&
              "dark:fine-hover:hover:border-zinc-500/60 dark:fine-hover:hover:shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_2px_4px_rgba(0,0,0,0.38),0_10px_28px_rgba(0,0,0,0.42)]",
            translucent && "backdrop-blur-xl backdrop-saturate-150"
          )}
          style={{ background: fillBackground }}
        >
          {live ? (
            <motion.span
              animate={
                reduceMotion ? { opacity: 1 } : { opacity: [0.35, 1, 0.35] }
              }
              aria-hidden
              className="size-1.5 shrink-0 translate-y-[0.5px] self-center rounded-full bg-current opacity-90"
              transition={pulseTransition}
            />
          ) : null}
          {/* Icon slot for PlusSparkle or custom icon */}
          {icon && (
            <span className="text-purple-300 shrink-0">
              {React.cloneElement(icon as React.ReactElement<SVGProps<SVGSVGElement>>, {
                className: "h-3 w-3 sm:h-4 sm:w-4",
              })}
            </span>
          )}
          {body}
        </span>
      </span>
    </motion.span>
  );
}

export function PlusBadge({
  variant = "default",
  className,
  live = false,
  layout = true,
  tabularNums = false,
  translucent = true,
  interactive = true,
  onMouseEnter,
  onMouseLeave,
  icon,
  ...props
}: PlusBadgeProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const enableLayout = layout && !reduceMotion;
  const [isHovered, setIsHovered] = useState(false);

  const pulseTransition = useMemo(
    () => ({
      duration: reduceMotion ? 0 : 1.15,
      ease: "easeInOut" as const,
      repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
    }),
    [reduceMotion]
  );

  const badgeLabel = "Plus";
  const body =
    tabularNums || live ? (
      <span
        className={SubframeUtils.twClassNames(
          "inline-flex items-center leading-none text-white select-none",
          tabularNums && "font-variant-numeric tabular-nums tracking-tight",
          live && "min-w-[1ch]"
        )}
      >
        {badgeLabel}
      </span>
    ) : (
      <span className="inline-flex items-center leading-none text-white select-none">
        {badgeLabel}
      </span>
    );

  const resolvedVariant = variant ?? ("default" as NonNullable<typeof variant>);
  const useChrome = CHROMED_BADGE_VARIANTS.has(resolvedVariant);
  const rimVariant = badgeRimVariant(resolvedVariant);
  const rimEmphasis = interactive && isHovered;

  const digitLen = plainChildLength(badgeLabel);
  const singleDigitCircle = Boolean(tabularNums) && digitLen === 1 && !live;
  const multiDigitTabular =
    Boolean(tabularNums) && !live && digitLen !== null && digitLen > 1;

  const borderGlow = useMemo(
    () => badgeBorderGlowConfig(translucent, rimEmphasis, rimVariant),
    [translucent, rimEmphasis, rimVariant]
  );

  const fillBackground = useMemo(
    () => badgeFillBackgroundFor(translucent, interactive, rimEmphasis),
    [translucent, interactive, rimEmphasis]
  );

  if (!useChrome) {
    const baseClasses =
      "inline-flex items-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

    const variantClasses = {
      default:
        "bg-zinc-900 text-zinc-50 hover:bg-zinc-900/80 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-50/80",
      secondary:
        "bg-zinc-100 text-zinc-900 hover:bg-zinc-100/80 dark:bg-zinc-800 dark:text-zinc-50 dark:hover:bg-zinc-800/80",
      destructive:
        "bg-red-500 text-zinc-50 hover:bg-red-500/80 dark:bg-red-900 dark:text-zinc-50 dark:hover:bg-red-900/80",
      outline: "text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-800",
    };

    return (
      <motion.span
        className={SubframeUtils.twClassNames(baseClasses, variantClasses[variant], className)}
        layout={enableLayout}
        transition={layoutTransition}
        {...props}
      >
        {live ? (
          <motion.span
            animate={
              reduceMotion ? { opacity: 1 } : { opacity: [0.35, 1, 0.35] }
            }
            aria-hidden
            className="size-1.5 shrink-0 translate-y-[0.5px] self-center rounded-full bg-current opacity-90"
            transition={pulseTransition}
          />
        ) : null}
        {icon && (
          <span className="text-purple-300 shrink-0">
            {React.cloneElement(icon as React.ReactElement<SVGProps<SVGSVGElement>>, {
              className: "h-3 w-3 sm:h-4 sm:w-4",
            })}
          </span>
        )}
        {body}
      </motion.span>
    );
  }

  const chromedKey = resolvedVariant as keyof typeof chromedLabelClasses;

  return (
    <PlusBadgeChrome
      body={body}
      borderGlow={borderGlow}
      chromedKey={chromedKey}
      className={className}
      enableLayout={enableLayout}
      fillBackground={fillBackground}
      interactive={interactive}
      live={live}
      multiDigitTabular={multiDigitTabular}
      onMouseEnter={(e) => {
        setIsHovered(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setIsHovered(false);
        onMouseLeave?.(e);
      }}
      pulseTransition={pulseTransition}
      reduceMotion={reduceMotion}
      singleDigitCircle={singleDigitCircle}
      translucent={translucent}
      icon={icon}
      {...props}
    />
  );
}

export default PlusBadge;
