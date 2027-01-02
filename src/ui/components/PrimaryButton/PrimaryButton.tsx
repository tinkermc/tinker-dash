"use client";
/*
 * Documentation:
 * Badge — https://app.subframe.com/8707573e90c5/library?component=Badge_c5ada507-3852-4c54-9032-fd52fad4b3f6
 * PrimaryButton — https://app.subframe.com/8707573e90c5/library?component=PrimaryButton_fd8dbcfe-8313-4878-b3a2-c6c084a47f95
 */

import React from "react";
import * as SubframeCore from "@subframe/core";
import RoundCheckCircleOutline from "../../icons/RoundCheckCircleOutline";
import * as SubframeUtils from "../../utils";
import PlusBadge from "../PlusBadge";

export interface PrimaryButtonRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "color"> {
  includePlusBadge?: boolean;
  tooltip?: string;
  icon?: React.ReactNode;
  text?: React.ReactNode;
  color?:
    | "green"
    | "red"
    | "gray"
    | "purple"
    | "blue"
    | "gray-transparent"
    | "gray-dangerous"
    | "gray-success"
    | "gray-warning"
    | "transparent-blacktext"
    | "transparent-whitetext";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  className?: string;
}

const PrimaryButtonRoot = React.forwardRef<
  HTMLDivElement,
  PrimaryButtonRootProps
>(function PrimaryButtonRoot(
  {
    includePlusBadge = false,
    tooltip,
    icon = <RoundCheckCircleOutline />,
    text,
    color = "green",
    size = "md",
    disabled = false,
    className,
    ...otherProps
  }: PrimaryButtonRootProps,
  ref
) {
  return (
    <div
      title={tooltip}
      className={SubframeUtils.twClassNames(
        "group/fd8dbcfe flex cursor-pointer items-center justify-center gap-1 rounded-[8px] border border-solid border-brand bg-brand px-3 py-1 transition-all duration-150 hover:bg-brand-hover active:scale-[0.98]",
        {
          "opacity-50": disabled,
          "h-11 gap-1.5 px-4 py-2": size === "lg",
          "rounded-[6px] px-2 py-0.5": size === "sm",
          "border-none bg-transparent hover:bg-transparent":
            color === "transparent-whitetext" ||
            color === "transparent-blacktext",
          "border border-solid border-stroke-strong bg-hover hover:bg-warning-soft hover:border-warning":
            color === "gray-warning",
          "border border-solid border-stroke-strong bg-hover hover:bg-success-ghost-hover hover:border-brand-hover":
            color === "gray-success",
          "border border-solid border-stroke-strong bg-hover hover:bg-danger-soft hover:border-danger":
            color === "gray-dangerous",
          "border border-solid border-stroke-strong bg-transparent shadow-[0px_12px_32px_-4px_#2a303880] bg-gradient-to-b from-raised to-hover":
            color === "gray-transparent",
          "border border-solid border-stroke-info-deep bg-transparent shadow-[0px_12px_32px_-4px_#0173d480] bg-gradient-to-b from-[#00c6ff] to-[#0072ff] hover:from-[#00b4e6] hover:to-[#0062db]":
            color === "blue",
          "border border-solid border-purple bg-transparent shadow-[0px_12px_32px_-4px_#a855f773] bg-gradient-to-b from-[#a855f7] to-[#7c3aed] hover:from-[#9333ea] hover:to-[#6d28d9]":
            color === "purple",
          "border border-solid border-stroke-strong bg-hover hover:bg-hover hover:border-stroke-hover":
            color === "gray",
          "border border-solid border-danger bg-danger hover:bg-danger-hover":
            color === "red",
        },
        className
      )}
      ref={ref}
      {...otherProps}
    >
      {icon ? (
        <SubframeCore.IconWrapper
          className={SubframeUtils.twClassNames(
            "font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#04130a] select-none",
            {
              "text-[18px] leading-[20px] tracking-normal": size === "lg",
              "text-[14px] leading-[16px] tracking-normal": size === "sm",
              "text-[#ffffff]":
                color === "transparent-whitetext" ||
                color === "gray-warning" ||
                color === "gray-success" ||
                color === "gray-dangerous" ||
                color === "gray-transparent" ||
                color === "blue" ||
                color === "purple" ||
                color === "gray" ||
                color === "red",
            }
          )}
        >
          {icon}
        </SubframeCore.IconWrapper>
      ) : null}
      {text ? (
        <span
          className={SubframeUtils.twClassNames(
            "font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#04130a] select-none",
            {
              "text-[15px] leading-[22px] tracking-normal": size === "lg",
              "text-[13px] leading-[18px] tracking-normal": size === "sm",
              "text-[#ffffff]":
                color === "transparent-whitetext" ||
                color === "gray-warning" ||
                color === "gray-success" ||
                color === "gray-dangerous" ||
                color === "gray-transparent" ||
                color === "blue" ||
                color === "purple" ||
                color === "gray" ||
                color === "red",
            }
          )}
        >
          {text}
        </span>
      ) : null}
      <PlusBadge
        className={SubframeUtils.twClassNames("hidden", {
          flex: includePlusBadge,
        })}
      >
        Plus
      </PlusBadge>
    </div>
  );
});

export const PrimaryButton = PrimaryButtonRoot;
