"use client";
/*
 * Documentation:
 * IconButton — https://app.subframe.com/8707573e90c5/library?component=IconButton_9c9654bc-cc90-459f-a6b2-b30c7daa77dd
 * ModCardMod Frame — https://app.subframe.com/8707573e90c5/library?component=ModCardMod+Frame_d50fc3f4-eef5-4ebc-8758-28dbfe1e92d9
 * PrimaryButton — https://app.subframe.com/8707573e90c5/library?component=PrimaryButton_fd8dbcfe-8313-4878-b3a2-c6c084a47f95
 */

import React from "react";
import OutlineInfo from "../../icons/OutlineInfo";
import RoundDownload from "../../icons/RoundDownload";
import RoundDownloadDone from "../../icons/RoundDownloadDone";
import * as SubframeUtils from "../../utils";
import { IconButton } from "../IconButton";
import { PrimaryButton } from "../PrimaryButton";
import { notify } from "../../../lib/notify";
import { errorMessage } from "../../../lib/agent";
import { openExternal } from "../../../lib/external";
import { FeatherTrash2 } from "@subframe/core";

export interface ModCardModFrameRootProps
  extends React.HTMLAttributes<HTMLDivElement> {
  name?: React.ReactNode;
  author?: React.ReactNode;
  description?: React.ReactNode;
  downloadCount?: React.ReactNode;
  installed?: boolean;
  installing?: boolean;
  installDisabled?: boolean;
  installDisabledReason?: string;
  onInstall?: () => void;
  projectUrl?: string;
  image?: string;
  className?: string;
  serverName?: string; // Add serverName prop
}

const ModCardModFrameRoot = React.forwardRef<
  HTMLDivElement,
  ModCardModFrameRootProps
>(function ModCardModFrameRoot(
  {
    name,
    author,
    description,
    downloadCount,
    installed = false,
    installing = false,
    installDisabled = false,
    installDisabledReason,
    onInstall,
    projectUrl,
    image,
    className,
    serverName, // Destructure serverName
    ...otherProps
  }: ModCardModFrameRootProps,
  ref
) {
  const installBlocked = installDisabled || installing || !onInstall;

  async function openProjectPage() {
    if (!projectUrl) return;
    try {
      await openExternal(projectUrl);
    } catch (error) {
      notify.error("Couldn't open Modrinth page", errorMessage(error));
    }
  }

  async function removeProject() {
    notify.error("merp");
  }

  return (
    <div
      className={SubframeUtils.twClassNames(
        "group/d50fc3f4 flex h-full flex-col items-start gap-2 rounded-xl border border-solid border-[#232830] bg-[#1a1e23] px-3 py-3",
        className
      )}
      ref={ref}
      {...otherProps}
    >
      <div className="flex w-full items-center gap-3">
        {image ? (
          <img
            className="h-8 w-8 flex-none rounded-[6px] object-cover"
            src={image}
          />
        ) : null}
        <div className="flex grow shrink-0 basis-0 flex-col items-start">
          <div className="flex w-full items-center gap-2">
            {name ? (
              <span className="grow shrink-0 basis-0 whitespace-nowrap font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff] truncate">
                {name}
              </span>
            ) : null}
            <IconButton
              tooltip={`View this mod on Modrinth`}
              icon={<OutlineInfo/>}
              color="gray"
              onClick={() => void openProjectPage()}
            />
          </div>
          <div className="flex items-start">
            <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
              by 
            </span>
            {author ? (
              <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                {author}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {description ? (
        <span className="line-clamp-1 w-full font-['Inter'] text-[12px] font-[400] leading-[18px] text-[#aeb4bd]">
          {description}
        </span>
      ) : null}
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex grow shrink-0 basis-0 items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <RoundDownload className="font-['Inter'] text-[14px] font-[400] leading-[16px] text-[#7a828e]" />
            <div className="flex items-center">
              {downloadCount ? (
                <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                  {downloadCount}
                </span>
              ) : null}
              <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                 downloads
              </span>
            </div>
          </div>
          <div
            className={SubframeUtils.twClassNames("flex items-center gap-0.5", {
              "gap-1": installed,
            })}
          >
            <PrimaryButton
              className={SubframeUtils.twClassNames({ hidden: installed })}
              tooltip=""
              icon={<RoundDownload />}
              text={installing ? "Installing…" : "Install"}
              disabled={installBlocked}
              title={installDisabledReason}
              onClick={installBlocked ? undefined : onInstall}
            />
            <PrimaryButton
              className={SubframeUtils.twClassNames("hidden", {
                flex: installed,
              })}
              tooltip=""
              icon={installed ? <RoundDownloadDone /> : undefined}
              text={installed ? "Installed" : "Confirm"}
              color={installed ? "gray" : undefined}
              disabled={installed ? true : undefined}
            />
            <IconButton
              className={SubframeUtils.twClassNames("hidden", {
                flex: installed,
              })}
              tooltip={`Remove this mod${serverName ? ` from ${serverName}` : ""}`}
              icon={<FeatherTrash2/>}
              color="gray-dangerous"
              onClick={() => void removeProject()}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

export const ModCardModFrame = ModCardModFrameRoot;
