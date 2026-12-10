"use client";
/*
 * Documentation:
 * Badge — https://app.subframe.com/8707573e90c5/library?component=Badge_c5ada507-3852-4c54-9032-fd52fad4b3f6
 * InstallButton — https://app.subframe.com/8707573e90c5/library?component=InstallButton_2f115465-883d-4fb6-93d0-480d7f61ca98
 * Loader — https://app.subframe.com/8707573e90c5/library?component=Loader_d7096a1e-060f-402f-9118-607b034e3686
 */

import React from "react";
import ChevronDown12Filled from "../../icons/ChevronDown12Filled";
import RoundCheckCircleOutline from "../../icons/RoundCheckCircleOutline";
import RoundDelete from "../../icons/RoundDelete";
import RoundDownload from "../../icons/RoundDownload";
import * as SubframeUtils from "../../utils";
import { Badge } from "../Badge";
import { Loader } from "../Loader";

export interface InstallButtonRootProps extends React.HTMLAttributes<HTMLDivElement> {
  tooltip?: React.ReactNode;
  text?: React.ReactNode;
  state?: "notinstalled" | "installing" | "installed";
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
  onSecondaryClick?: (e: React.MouseEvent) => void;
}

const InstallButtonRoot = React.forwardRef<
  HTMLDivElement,
  InstallButtonRootProps
>(function InstallButtonRoot(
  {
    tooltip,
    text,
    state = "notinstalled",
    className,
    onClick,
    onSecondaryClick,
    ...otherProps
  }: InstallButtonRootProps,
  ref,
) {
  return (
    <div
      className={SubframeUtils.twClassNames(
        "group/2f115465 flex items-center gap-[3px]",
        className,
      )}
      ref={ref}
      {...otherProps}
    >
      <div
        className={SubframeUtils.twClassNames(
          "cursor-pointer flex min-h-[30px] items-center justify-center gap-1 rounded-l-[8px] border border-solid border-[#22c55e] bg-[#22c55e] pl-[5px] pr-1.5 py-1 hover:bg-[#16a34a]",
          {
            "hidden border border-solid border-[#2a3038] bg-[#1a1e23] hover:bg-[#1A1E23]":
              state === "installed",
            "max-h-[30px] flex-none rounded-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] pl-1.5 hover:bg-[#1A1E23]":
              state === "installing",
          },
        )}

        onClick={onClick}
      >
        <div
          className={SubframeUtils.twClassNames("flex items-center gap-0.5", {
            "gap-[5px]": state === "installing",
          })}
        >
          <RoundDownload
            className={SubframeUtils.twClassNames(
              "font-['Inter'] text-[16px] font-[600] leading-[20px] text-[#04130a] select-none",
              {
                "text-[#ffffff]": state === "installed",
                hidden: state === "installing",
              },
            )}
          />
          <Loader
            className={SubframeUtils.twClassNames("hidden text-[#FFF]", {
              flex: state === "installing",
            })}
          />
          {text ? (
            <span
              className={SubframeUtils.twClassNames(
                "font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#04130a] select-none",
                {
                  "text-[#ffffff]":
                    state === "installed" || state === "installing",
                },
              )}
            >
              {text}
            </span>
          ) : null}
        </div>
        <Badge className="hidden" label="Plus" variant="plus" />
      </div>
      <div
        className={SubframeUtils.twClassNames(
          "cursor-pointer flex max-h-[30px] min-h-[30px] items-center justify-center gap-1 rounded-r-[8px] border border-solid border-[#22c55e] bg-[#22c55e] px-1 py-1.5 hover:bg-[#16a34a]",
          {
            "min-h-0 flex-none gap-0.5 rounded-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] pr-[7px] select-none hover:border-[#ef4444] hover:bg-[#2A1215]":
              state === "installed",
            "hidden border border-solid border-[#2a3038] bg-[#1a1e23]":
              state === "installing",
          },
        )}

        onClick={(e) => {
          e.stopPropagation(); // Prevents triggering parent onClick
          onSecondaryClick?.(e);
        }}
      >
        {state === "installed" ? (
          <RoundDelete
            className={SubframeUtils.twClassNames(
              "font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#04130a] select-none",
              { "text-[#ffffff]": state === "installed" },
            )}
          />
        ) : (
          <ChevronDown12Filled
            className={SubframeUtils.twClassNames(
              "font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#04130a] select-none",
              { "text-[#ffffff]": state === "installed" },
            )}
          />
        )}
        {text ? (
          <span
            className={SubframeUtils.twClassNames(
              "hidden font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]",
              { inline: state === "installed" },
            )}
          >
            {text}
          </span>
        ) : null}
      </div>
      <div className="hidden items-center justify-center gap-1 rounded-l-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] px-3 py-1 opacity-100">
        <RoundCheckCircleOutline className="font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#ffffff] select-none" />
        <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff] select-none">
          Confirm
        </span>
        <Badge className="hidden" label="Plus" variant="plus" />
      </div>
      <div className="hidden items-center justify-center gap-1 rounded-r-[8px] border border-solid border-[#2a3038] bg-[#1a1e23] px-1 py-1.5 hover:bg-[#2A1215] hover:border-[#ef4444]">
        <ChevronDown12Filled className="font-['Inter'] text-[16px] font-[400] leading-[20px] text-[#ffffff]" />
      </div>
    </div>
  );
});

export const InstallButton = InstallButtonRoot;
