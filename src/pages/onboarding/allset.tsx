"use client";

import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SelectableOptionCard } from "@/ui/components/SelectableOptionCard";
import RoundAdd from "@/ui/icons/RoundAdd";
import RoundArrowForward from "@/ui/icons/RoundArrowForward";
import RoundCheckCircleOutline from "@/ui/icons/RoundCheckCircleOutline";
import RoundCompass from "@/ui/icons/RoundCompass";
import RoundFolderZip from "@/ui/icons/RoundFolderZip";
import RoundLogIn from "@/ui/icons/RoundLogIn";
import RoundPersonAddAlt1 from "@/ui/icons/RoundPersonAddAlt1";
import RoundServerX2 from "@/ui/icons/RoundServerX2";
import RoundTerminal from "@/ui/icons/RoundTerminal";
import type { TabId } from "../types";

function OnboardingAllSet({
  isConnected,
  connectedAddress,
  onComplete,
  onConnectToFriends,
  onCreateServer,
  onBrowseMods,
  onInviteFriends,
  onNavigateTab,
}: {
  isConnected: boolean;
  connectedAddress: string | null;
  onComplete: () => void;
  onConnectToFriends: () => void;
  onCreateServer: () => void;
  onBrowseMods: () => void;
  onInviteFriends: () => void;
  onNavigateTab: (tab: TabId) => void;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0d10] px-6 py-12 min-h-full mobile:px-4">
      <section className="flex w-full max-w-[720px] flex-col items-start gap-8 rounded-3xl border border-solid border-[#1f242b] bg-[#111418] px-10 py-10 mobile:gap-6 mobile:px-5 mobile:py-8">
        <div className="flex w-full items-center gap-2">
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#22c55e]" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#22c55e]" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#22c55e]" />
        </div>
        <div className="flex w-full flex-col items-start gap-2">
          <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#22c55e]">
            STEP 3 OF 3
          </span>
          <h1 className="font-['Inter'] text-[28px] font-[700] leading-[36px] text-[#ffffff]">
            You&#39;re all set
          </h1>
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#9ca3af]">
            Nothing else is required. Here are some ideas if you want them, at
            your own pace.
          </span>
        </div>
        <div className="flex w-full items-center gap-4 rounded-xl border border-solid border-[#0173d4] px-5 py-4 bg-gradient-to-r from-[#0b1d33] to-[#111418] mobile:flex-col mobile:items-start">
          <div className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] bg-[#0b234080]">
            <svg
              className="font-['Inter'] text-[22px] font-[400] leading-[24px] text-[#7cbcff]"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0 2c-3.3 0-7 1.6-7 4v2h14v-2c0-2.4-3.7-4-7-4m7.5-2a3.5 3.5 0 1 0-1.3-6.8 5.9 5.9 0 0 1 0 6.6c.4.1.8.2 1.3.2m1.7 2.2c1.4.8 2.3 2 2.3 3.8v2H22v-2c0-1.8-2-3.1-3.8-3.8"
                fill="currentColor"
                fillOpacity="1"
              />
            </svg>
          </div>
          <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
            <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff]">
              Joining a friend&#39;s server too?
            </span>
            <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#9ca3af]">
              Paste their invite code and you&#39;re in. No address, no pairing.
            </span>
          </div>
          <PrimaryButton
            className="h-10 w-auto flex-none mobile:w-full"
            tooltip=""
            icon={<RoundLogIn />}
            text="Connect to a friend's server"
            color="blue"
            onClick={onConnectToFriends}
          />
        </div>
        <div className="flex w-full flex-col items-start gap-3">
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff]">
              Try these when you&#39;re ready
            </span>
            <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#7a828e]">
              Optional · {isConnected ? 1 : 0} of 4 done
            </span>
          </div>
          <div className="flex w-full flex-col items-start rounded-xl border border-solid border-[#1f242b] bg-[#12151a]">
            <div className="flex w-full items-center gap-4 border-b border-solid border-[#1f242b] px-5 py-4 mobile:px-4">
              {isConnected ? (
                <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[9999px] bg-[#0f2418]">
                  <RoundCheckCircleOutline className="font-['Inter'] text-[20px] font-[400] leading-[20px] text-[#22c55e]" />
                </div>
              ) : (
                <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[9999px] border border-solid border-[#2a3038] bg-[#0b0d10]">
                  <RoundCheckCircleOutline className="font-['Inter'] text-[20px] font-[400] leading-[20px] text-[#7a828e]" />
                </div>
              )}
              <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
                <span
                  className={
                    isConnected
                      ? "font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#7a828e] line-through"
                      : "font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]"
                  }
                >
                  Connect to your server PC
                </span>
                <span
                  className={
                    isConnected
                      ? "font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#5b636e]"
                      : "font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]"
                  }
                >
                  {isConnected && connectedAddress
                    ? `Connected to ${connectedAddress}`
                    : "Skipped for now — you can connect anytime from the Connection tab."}
                </span>
              </div>
              {!isConnected ? (
                <PrimaryButton
                  className="h-9 w-auto flex-none"
                  tooltip=""
                  icon={<RoundLogIn />}
                  text="Connect"
                  color="gray-success"
                  onClick={() => onNavigateTab("Connection")}
                />
              ) : null}
            </div>
            <div className="flex w-full items-center gap-4 border-b border-solid border-[#1f242b] px-5 py-4 mobile:px-4">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[9999px] border border-solid border-[#2a3038] bg-[#0b0d10]">
                <RoundServerX2 className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#86efac]" />
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
                <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                  Create your first server
                </span>
                <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                  Pick Vanilla, Paper, Fabric or Forge and a version.
                </span>
              </div>
              <PrimaryButton
                className="h-9 w-auto flex-none"
                tooltip=""
                icon={<RoundAdd />}
                text="Create"
                color="gray-success"
                onClick={onCreateServer}
              />
            </div>
            <div className="flex w-full items-center gap-4 border-b border-solid border-[#1f242b] px-5 py-4 mobile:px-4">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[9999px] border border-solid border-[#2a3038] bg-[#0b0d10]">
                <svg
                  className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#86efac]"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M12 2 3 7v10l9 5 9-5V7zm0 2.3L18.6 8 12 11.7 5.4 8zM5 9.7l6 3.3v6.6l-6-3.3zm8 9.9V13l6-3.3v6.6z"
                    fill="currentColor"
                    fillOpacity="1"
                  />
                </svg>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
                <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                  Add your first mods
                </span>
                <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                  Search Modrinth and CurseForge, install in one click.
                </span>
              </div>
              <PrimaryButton
                className="h-9 w-auto flex-none"
                tooltip=""
                icon={<RoundCompass />}
                text="Browse"
                color="gray-success"
                onClick={onBrowseMods}
              />
            </div>
            <div className="flex w-full items-center gap-4 px-5 py-4 mobile:px-4">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[9999px] border border-solid border-[#2a3038] bg-[#0b0d10]">
                <svg
                  className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#86efac]"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M15 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4m-9-4V7H4v3H1v2h3v3h2v-3h3v-2z"
                    fill="currentColor"
                    fillOpacity="1"
                  />
                </svg>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
                <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
                  Invite your friends
                </span>
                <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
                  Share an invite code so they can help manage your server.
                </span>
              </div>
              <PrimaryButton
                className="h-9 w-auto flex-none"
                tooltip=""
                icon={<RoundPersonAddAlt1 />}
                text="Invite"
                color="gray-success"
                onClick={onInviteFriends}
              />
            </div>
          </div>
        </div>
        <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff] -mb-5 mobile:-mb-3">
          Where everything lives
        </span>
        <div className="w-full items-start gap-3 grid grid-cols-4 mobile:grid mobile:grid-cols-2">
          <SelectableOptionCard
            icon={<RoundServerX2 />}
            title="Server"
            description="Start, stop and tweak your Minecraft servers."
            onClick={() => onNavigateTab("Server")}
          />
          <SelectableOptionCard
            icon={<RoundTerminal />}
            title="Console"
            description="Watch live logs, generate and send commands."
            onClick={() => onNavigateTab("Console")}
          />
          <SelectableOptionCard
            icon={<RoundCompass />}
            title="Mods"
            description="Browse Modrinth and CurseForge, install in one click."
            onClick={() => onNavigateTab("Mods")}
          />
          <SelectableOptionCard
            icon={<RoundFolderZip />}
            title="Backups"
            description="Save and restore your worlds anytime."
            onClick={() => onNavigateTab("Backups")}
          />
        </div>
        <div className="flex w-full items-center justify-between border-t border-solid border-[#1f242b] pt-6 gap-3 mobile:gap-3 mobile:flex-col-reverse mobile:items-stretch">
          <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#7a828e] mobile:text-center">
            You can come back to these steps anytime from Help &amp; Support.
          </span>
          <PrimaryButton
            className="h-10 w-auto flex-none mobile:w-full"
            tooltip=""
            icon={<RoundArrowForward />}
            text="Go to dashboard"
            onClick={onComplete}
          />
        </div>
      </section>
    </div>
  );
}

export default OnboardingAllSet;