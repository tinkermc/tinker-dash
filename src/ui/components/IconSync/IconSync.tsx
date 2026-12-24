"use client";
/*
 * Documentation:
 * IconSync — https://app.subframe.com/8707573e90c5/library?component=IconSync_6364d96b-2285-4786-9732-c26c940a914e
 */

import React from "react";
import BrowserUpdatedRounded from "../../icons/BrowserUpdatedRounded";
import RoundCompareArrows from "../../icons/RoundCompareArrows";
import TabCloseRightOutlineRounded from "../../icons/TabCloseRightOutlineRounded";
import WarningBold from "../../icons/WarningBold";
import * as SubframeUtils from "../../utils";

export interface IconSyncRootProps
  extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

const IconSyncRoot = React.forwardRef<HTMLDivElement, IconSyncRootProps>(
  function IconSyncRoot({ className, ...otherProps }: IconSyncRootProps, ref) {
    return (
      <div
        className={SubframeUtils.twClassNames(
          "group/6364d96b flex cursor-pointer items-start gap-2",
          className
        )}
        ref={ref}
        {...otherProps}
      >
        <div className="flex flex-col items-start gap-2">
          <TabCloseRightOutlineRounded className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]" />
        </div>
        <div className="flex flex-col items-start gap-2">
          <BrowserUpdatedRounded className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]" />
        </div>
        <div className="flex flex-col items-start gap-2">
          <WarningBold className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]" />
        </div>
        <div className="flex flex-col items-start gap-2">
          <RoundCompareArrows className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]" />
        </div>
        <div className="flex grow shrink-0 basis-0 flex-col items-start gap-2 px-2 py-2 group-hover/6364d96b:flex-row group-hover/6364d96b:justify-center">
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]">
            Text
          </span>
        </div>
      </div>
    );
  }
);

export const IconSync = IconSyncRoot;
