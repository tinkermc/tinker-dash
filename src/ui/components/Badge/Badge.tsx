"use client";
/*
 * Documentation:
 * Badge — https://app.subframe.com/8707573e90c5/library?component=Badge_c5ada507-3852-4c54-9032-fd52fad4b3f6
 */

import React from "react";
import * as SubframeCore from "@subframe/core";
import * as SubframeUtils from "../../utils";

export interface BadgeRootProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: "plus" | "green" | "gray" | "red" | "amber" | "blue";
  className?: string;
}

const BadgeRoot = React.forwardRef<HTMLDivElement, BadgeRootProps>(
  function BadgeRoot(
    {
      label,
      icon = null,
      variant = "plus",
      className,
      ...otherProps
    }: BadgeRootProps,
    ref
  ) {
    return (
      <div
        className={SubframeUtils.twClassNames(
          "group/c5ada507 flex items-center gap-1 rounded-[9999px] border border-solid border-purple bg-purple-soft-strong px-2 py-0.5 group/badge",
          {
            "border border-solid border-info/50 bg-info-soft":
              variant === "blue",
            "border border-solid border-warning/50 bg-warning-soft":
              variant === "amber",
            "border border-solid border-danger/50 bg-danger-soft":
              variant === "red",
            "border border-solid border-stroke-strong bg-hover":
              variant === "gray",
            "border border-solid border-brand/50 bg-success-soft":
              variant === "green",
          },
          className
        )}
        ref={ref}
        {...otherProps}
      >
        {icon ? (
          <SubframeCore.IconWrapper
            className={SubframeUtils.twClassNames(
              "font-['Inter'] text-[12px] font-[400] leading-[14px] text-[#e9d5ff]",
              {
                "text-[#7cbcff]": variant === "blue",
                "text-[#fcd34d]": variant === "amber",
                "text-[#fca5a5]": variant === "red",
                "text-[#c4c9d1]": variant === "gray",
                "text-[#86efac]": variant === "green",
              }
            )}
          >
            {icon}
          </SubframeCore.IconWrapper>
        ) : null}
        {label ? (
          <span
            className={SubframeUtils.twClassNames(
              "whitespace-nowrap font-['Inter'] text-[11px] font-[600] leading-[14px] text-[#e9d5ff]",
              {
                "text-[#7cbcff]": variant === "blue",
                "text-[#fcd34d]": variant === "amber",
                "text-[#fca5a5]": variant === "red",
                "text-[#c4c9d1]": variant === "gray",
                "text-[#86efac]": variant === "green",
              }
            )}
          >
            {label}
          </span>
        ) : null}
      </div>
    );
  }
);

export const Badge = BadgeRoot;
