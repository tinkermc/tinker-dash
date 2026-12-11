"use client";
/*
 * Documentation:
 * SelectableOptionCard — https://app.subframe.com/8707573e90c5/library?component=SelectableOptionCard_7844bdfc-59c3-412a-b7a8-4ac33d131f04
 */

import React from "react";
import * as SubframeCore from "@subframe/core";
import RoundMemory from "../../icons/RoundMemory";
import * as SubframeUtils from "../../utils";

export interface SelectableOptionCardRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  isActive?: boolean;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}

const SelectableOptionCardRoot = React.forwardRef<
  HTMLDivElement,
  SelectableOptionCardRootProps
>(function SelectableOptionCardRoot(
  {
    isActive = false,
    icon = <RoundMemory />,
    title,
    description,
    className,
    ...otherProps
  }: SelectableOptionCardRootProps,
  ref
) {
  return (
    <div
      className={SubframeUtils.twClassNames(
        "group/7844bdfc flex h-full flex-col items-start gap-2 rounded-xl border-2 border-solid border-[#1f242b] bg-[#12151a] px-4 py-4 cursor-pointer transition-all duration-150 hover:border-[#2a3038] active:scale-[0.99]",
        {
          "border-2 border-solid border-[#22c55e] bg-[#0f2418] hover:border-[#22C55E]":
            isActive,
        },
        className
      )}
      ref={ref}
      {...otherProps}
    >
      <div className="flex w-full items-center justify-between select-none">
        {icon ? (
          <SubframeCore.IconWrapper className="font-['Inter'] text-[22px] font-[400] leading-[24px] text-[#86efac]">
            {icon}
          </SubframeCore.IconWrapper>
        ) : null}
      </div>
      {title ? (
        <span className="font-['Inter'] text-[14px] font-[700] leading-[20px] text-[#ffffff] select-none">
          {title}
        </span>
      ) : null}
      {description ? (
        <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#9ca3af] select-none">
          {description}
        </span>
      ) : null}
    </div>
  );
});

export const SelectableOptionCard = SelectableOptionCardRoot;
