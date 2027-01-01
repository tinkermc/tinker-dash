"use client";
/*
 * Documentation:
 * Toast — https://app.subframe.com/8707573e90c5/library?component=Toast_afd42e3f-894e-4991-a659-baed154530b2
 */

import React from "react";
import * as SubframeCore from "@subframe/core";
import RoundCheckCircleOutline from "../../icons/RoundCheckCircleOutline";
import XBold from "../../icons/XBold";
import * as SubframeUtils from "../../utils";

export interface ToastRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: "success" | "error" | "info" | "warn";
  className?: string;
}

const ToastRoot = React.forwardRef<HTMLDivElement, ToastRootProps>(
  function ToastRoot(
    {
      icon = <RoundCheckCircleOutline />,
      title,
      description,
      variant = "success",
      className,
      trailing,
      ...otherProps
    }: ToastRootProps,
    ref
  ) {
    return (
      <div
        className={SubframeUtils.twClassNames(
          "group/afd42e3f flex w-80 flex-col overflow-hidden rounded-xl border border-solid border-stroke-strong bg-panel shadow-[0px_12px_32px_0px_#00000099]",
          className
        )}
        ref={ref}
        {...otherProps}
      >
        <div className="flex w-full items-start gap-3 px-4 py-3">
          <div
            className={SubframeUtils.twClassNames(
              "flex h-7 w-7 flex-none items-center justify-center rounded-[9999px] bg-success-soft",
              {
                "bg-info-soft": variant === "info",
                "bg-danger-soft": variant === "error",
                "bg-warning-muted": variant === "warn",
              }
            )}
          >
            {icon ? (
              <SubframeCore.IconWrapper
                className={SubframeUtils.twClassNames(
                  "font-['Inter'] text-[16px] font-[400] leading-[16px] text-[#86efac]",
                  {
                    "text-[#7cbcff]": variant === "info",
                    "text-[#fca5a5]": variant === "error",
                    "text-[#fbbf24]": variant === "warn",
                  }
                )}
              >
                {icon}
              </SubframeCore.IconWrapper>
            ) : null}
          </div>
          <div className="flex min-w-0 grow flex-col items-start gap-0.5">
            {title ? (
              <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                {title}
              </span>
            ) : null}
            {description ? (
              <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#9ca3af]">
                {description}
              </span>
            ) : null}
          </div>
          {!trailing ? (
            <XBold className="flex-none font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#7a828e] hover:text-[#ffffff]" />
          ) : null}
        </div>
        {trailing ? (
          <div className="flex w-full items-center justify-end gap-2 border-t border-solid border-stroke-strong bg-hover px-4 py-3">
            {trailing}
          </div>
        ) : null}
      </div>
    );
  }
);

export const Toast = ToastRoot;
