"use client";

import { PrimaryButton } from "@/ui/components/PrimaryButton";
import RoundArrowForward from "@/ui/icons/RoundArrowForward";
import RoundSettingsEthernet from "@/ui/icons/RoundSettingsEthernet";

function OnboardingWelcome({
  onNext,
  onSkip,
}: {
  onNext: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0d10] px-6 py-12 min-h-full mobile:px-4">
      <section className="flex w-full max-w-[560px] flex-col items-center gap-8 rounded-3xl border border-solid border-[#1f242b] bg-[#111418] px-10 py-10 mobile:px-5 mobile:py-8">
        <div className="flex flex-col items-center gap-4">
          <img
            className="h-16 w-16 flex-none object-cover"
            src="https://res.cloudinary.com/subframe/image/upload/v1794531803/uploads/47820/cavgqvvvw2v5poqdwrgx.png"
          />
          <div className="flex flex-col items-center gap-2">
            <h1 className="font-['Inter'] text-[32px] font-[800] leading-[40px] text-[#ffffff] text-center mobile:text-[26px] mobile:leading-[32px] mobile:tracking-normal">
              Welcome to Tinker Dash
            </h1>
            <span className="max-w-[420px] font-['Inter'] text-[15px] font-[400] leading-[22px] text-[#9ca3af] text-center">
              Let&#39;s get you connected to your server PC. It takes about a
              minute, and you can skip anything.
            </span>
          </div>
        </div>
        <div className="flex w-full items-center gap-3 rounded-xl border border-solid border-[#1f242b] bg-[#12151a] px-5 py-5 mobile:flex-col mobile:px-4">
          <div className="flex grow shrink-0 basis-0 flex-col items-center gap-2">
            <span className="font-['Inter'] text-[11px] font-[600] leading-[14px] text-[#7a828e] text-center">
              THIS PC
            </span>
            <span className="font-['Inter'] text-[15px] font-[700] leading-[22px] text-[#ffffff] text-center">
              Tinker Dash
            </span>
            <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e] text-center">
              Where you click, browse and manage
            </span>
          </div>
          <div className="flex items-center justify-center rounded-[9999px] bg-[#7a828e0d] px-2 py-2">
            <RoundSettingsEthernet className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#86efac]" />
          </div>
          <div className="flex grow shrink-0 basis-0 flex-col items-center gap-2">
            <span className="font-['Inter'] text-[11px] font-[600] leading-[14px] text-[#7a828e] text-center">
              SERVER PC
            </span>
            <span className="font-['Inter'] text-[15px] font-[700] leading-[22px] text-[#ffffff] text-center">
              Tinker Agent
            </span>
            <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e] text-center">
              Runs the Minecraft server(s)
            </span>
          </div>
        </div>
        <div className="flex w-full flex-col items-center gap-3">
          <PrimaryButton
            className="h-11 w-full flex-none"
            tooltip=""
            icon={<RoundArrowForward />}
            text="Get started"
            onClick={onNext}
          />
          <PrimaryButton
            tooltip=""
            icon={null}
            text="Skip"
            color="transparent-whitetext"
            onClick={onSkip}
          />
        </div>
      </section>
    </div>
  );
}

export default OnboardingWelcome;