"use client";
/*
 * Documentation:
 * IconSync — https://app.subframe.com/8707573e90c5/library?component=IconSync_6364d96b-2285-4786-9732-c26c940a914e
 */

import React from "react";
import PlugDisconnected16Filled from "../../icons/PlugDisconnected16Filled";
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
          "flex flex-col items-start gap-2",
          className
        )}
        ref={ref}
        {...otherProps}
      >
        <PlugDisconnected16Filled className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#171717]" />
      </div>
    );
  }
);

export const IconSync = IconSyncRoot;
