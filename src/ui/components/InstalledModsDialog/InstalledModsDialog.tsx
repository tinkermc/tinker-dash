"use client";
/*
 * Documentation:
 * InstalledModsDialog — https://app.subframe.com/8707573e90c5/library?component=InstalledModsDialog_97f8adad-5a94-4531-abba-75d2910fe58e
 */

import React from "react";
import RoundList from "../../icons/RoundList";
import RoundSearch from "../../icons/RoundSearch";
import * as SubframeUtils from "../../utils";

export interface InstalledModsDialogRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  modsInstalledCount?: React.ReactNode;
  closeButton?: React.ReactNode;
  searchInput?: React.ReactNode;
  sortSelect?: React.ReactNode;
  filters?: React.ReactNode;
  children?: React.ReactNode;
  footerSummary?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

const InstalledModsDialogRoot = React.forwardRef<
  HTMLDivElement,
  InstalledModsDialogRootProps
>(function InstalledModsDialogRoot(
  {
    title,
    subtitle,
    modsInstalledCount,
    closeButton,
    searchInput,
    sortSelect,
    filters,
    children,
    footerSummary,
    actions,
    className,
    ...otherProps
  }: InstalledModsDialogRootProps,
  ref
) {
  return (
    <div
      className={SubframeUtils.twClassNames(
        "flex min-w-[600px] flex-col items-start rounded-2xl border border-solid border-[#1f242b] bg-[#111418] shadow-[0px_24px_64px_-12px_#000000] max-w-full relative z-50 mobile:w-full",
        className
      )}
      ref={ref}
      {...otherProps}
    >
      <div className="flex w-full max-w-[718px] items-start gap-3 border-b border-solid border-[#1f242b] px-6 py-4 mobile:px-4">
        <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[8px] border border-solid border-[#22c55e80] bg-[#0f2418]">
          <RoundList className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#86efac]" />
        </div>
        <div className="flex min-w-[0px] grow shrink-0 basis-0 flex-col items-start gap-0.5">
          <div className="flex items-center gap-1">
            {title ? (
              <h2 className="font-['Inter'] text-[18px] font-[700] leading-[26px] text-[#ffffff]">
                {title}
              </h2>
            ) : null}
            <div className="flex items-center gap-px">
              <span className="font-['Inter'] text-[18px] font-[700] leading-[26px] text-[#ffffff]">
                (
              </span>
              {modsInstalledCount ? (
                <span className="font-['Inter'] text-[18px] font-[700] leading-[26px] text-[#ffffff]">
                  {modsInstalledCount}
                </span>
              ) : null}
              <span className="font-['Inter'] text-[18px] font-[700] leading-[26px] text-[#ffffff]">
                )
              </span>
            </div>
          </div>
          {subtitle ? (
            <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#7a828e]">
              {subtitle}
            </span>
          ) : null}
        </div>
        {closeButton ? (
          <div className="flex items-center">{closeButton}</div>
        ) : null}
      </div>
      <div className="flex w-full max-w-[718px] flex-col items-start gap-3 px-6 py-4 mobile:px-4">
        <div className="flex w-full items-center gap-3 mobile:flex-col mobile:items-stretch">
          <div className="flex h-10 grow shrink-0 basis-0 items-center gap-2 rounded-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] px-3 focus-within:border-[#22c55e]">
            <RoundSearch className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#7a828e]" />
            {searchInput ? (
              <div className="flex grow shrink-0 basis-0 items-center self-stretch">
                {searchInput}
              </div>
            ) : null}
          </div>
          {sortSelect ? (
            <div className="flex items-center mobile:w-full mobile:flex-none">
              {sortSelect}
            </div>
          ) : null}
        </div>
        {filters ? (
          <div className="flex w-full flex-wrap items-center gap-2">
            {filters}
          </div>
        ) : null}
        <div className="flex h-[380px] w-full flex-none flex-col items-start gap-2 rounded-xl border border-solid border-[#1f242b] bg-[#0d1013] px-2.5 py-2.5 overflow-auto">
          {children ? (
            <div className="flex w-full flex-col items-start gap-2">
              {children}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex w-full max-w-[718px] items-center justify-between border-t border-solid border-[#1f242b] px-6 py-4 gap-3 mobile:flex-col mobile:px-4 mobile:items-stretch">
        {footerSummary ? (
          <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
            {footerSummary}
          </span>
        ) : null}
        {actions ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
});

export const InstalledModsDialog = InstalledModsDialogRoot;
