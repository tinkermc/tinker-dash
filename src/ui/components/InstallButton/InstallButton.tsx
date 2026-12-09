"use client";
/*
 * Documentation:
 * Badge — https://app.subframe.com/8707573e90c5/library?component=Badge_c5ada507-3852-4c54-9032-fd52fad4b3f6
 * InstallButton — https://app.subframe.com/8707573e90c5/library?component=InstallButton_2f115465-883d-4fb6-93d0-480d7f61ca98
 */

import React from "react";
import RoundCheckCircleOutline from "../../icons/RoundCheckCircleOutline";
import RoundDownloadDone from "../../icons/RoundDownloadDone";
import * as SubframeUtils from "../../utils";
import { Badge } from "../Badge";

export interface InstallButtonRootProps
  extends React.HTMLAttributes<HTMLDivElement> {
  isInstalled?: "false" | "true";
  installButton?: React.ReactNode;
  installSpecifyVersionButton?: React.ReactNode;
  deleteButton?: React.ReactNode;
  className?: string;
}

const InstallButtonRoot = React.forwardRef<
  HTMLDivElement,
  InstallButtonRootProps
>(function InstallButtonRoot(
  {
    isInstalled = "false",
    installButton,
    installSpecifyVersionButton,
    deleteButton,
    className,
    ...otherProps
  }: InstallButtonRootProps,
  ref
) {
  return (
    <div
      className={SubframeUtils.twClassNames(
        "group/2f115465 flex items-center gap-[3px]",
        className
      )}
      ref={ref}
      {...otherProps}
    >
      {installButton ? (
        <div
          className={SubframeUtils.twClassNames(
            "flex items-center justify-center gap-1 rounded-l-[8px] border border-solid border-[#22c55e] bg-[#22c55e] px-3 py-1 hover:bg-[#16a34a]",
            { hidden: isInstalled === "true" }
          )}
        >
          {installButton}
        </div>
      ) : null}
      {installSpecifyVersionButton ? (
        <div
          className={SubframeUtils.twClassNames(
            "flex items-center justify-center gap-1 rounded-r-[8px] border border-solid border-[#22c55e] bg-[#22c55e] px-1 py-1.5 hover:bg-[#16a34a]",
            { hidden: isInstalled === "true" }
          )}
        >
          {installSpecifyVersionButton}
        </div>
      ) : null}
      <div
        className={SubframeUtils.twClassNames(
          "hidden items-center justify-center gap-1 rounded-l-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] px-3 py-1 opacity-100",
          { flex: isInstalled === "true" }
        )}
      >
        {isInstalled === "true" ? (
          <RoundDownloadDone className="font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#ffffff] select-none" />
        ) : (
          <RoundCheckCircleOutline className="font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#ffffff] select-none" />
        )}
        <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff] select-none">
          {isInstalled === "true" ? "Installed" : "Confirm"}
        </span>
        <Badge className="hidden" label="Plus" variant="plus" />
      </div>
      {deleteButton ? (
        <div
          className={SubframeUtils.twClassNames(
            "hidden items-center justify-center gap-1 rounded-r-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] px-1 py-1.5 hover:bg-[#2A1215] hover:border-[#ef4444]",
            { flex: isInstalled === "true" }
          )}
        >
          {deleteButton}
        </div>
      ) : null}
    </div>
  );
});

export const InstallButton = InstallButtonRoot;
