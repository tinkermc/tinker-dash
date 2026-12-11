"use client";

import { OptionList } from "@/ui/components/OptionList";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SelectableOptionCard } from "@/ui/components/SelectableOptionCard";
import GoogleMono from "@/ui/icons/GoogleMono";
import RoundArrowForward from "@/ui/icons/RoundArrowForward";
import RoundCompass from "@/ui/icons/RoundCompass";
import RoundMemory from "@/ui/icons/RoundMemory";
import RoundPeople from "@/ui/icons/RoundPeople";
import YoutubeMono from "@/ui/icons/YoutubeMono";

export type OnboardingReason = "host" | "friend" | "explore";
export type OnboardingDiscovery = "google" | "youtube" | "friend" | "other" | "prefer_not";

function OnboardingAboutYou({
  reason,
  discovery,
  onReasonChange,
  onDiscoveryChange,
  onNext,
  onBack,
  onSkip,
}: {
  reason: OnboardingReason | null;
  discovery: OnboardingDiscovery | null;
  onReasonChange: (reason: OnboardingReason) => void;
  onDiscoveryChange: (discovery: OnboardingDiscovery) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0d10] px-6 py-12 min-h-full mobile:px-4">
      <section className="flex w-full max-w-[720px] flex-col items-start gap-8 rounded-3xl border border-solid border-[#1f242b] bg-[#111418] px-10 py-10 mobile:gap-6 mobile:px-5 mobile:py-8">
        <div className="flex w-full flex-col items-start gap-2">
          <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#22c55e]">
            ABOUT YOU · 30 SECONDS
          </span>
          <h1 className="font-['Inter'] text-[28px] font-[700] leading-[36px] text-[#ffffff]">
            Tell us about you
          </h1>
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#9ca3af]">
            Three quick questions so we show you the stuff you&#39;ll actually
            use. Skip any of them.
          </span>
        </div>
        <div className="flex w-full flex-col items-start gap-3">
          <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff]">
            1. What brings you to Tinker?
          </span>
          <div className="w-full items-start gap-3 grid grid-cols-3 mobile:grid mobile:grid-cols-1">
            <SelectableOptionCard
              icon={<RoundMemory />}
              title="Host my own server"
              description="I have another PC I want to run my server on."
              isActive={reason === "host"}
              onClick={() => onReasonChange("host")}
            />
            <SelectableOptionCard
              icon={<RoundPeople />}
              title="Join a friend's server"
              description="Someone sent me an invite code for their Tinker server"
              isActive={reason === "friend"}
              onClick={() => onReasonChange("friend")}
            />
            <SelectableOptionCard
              icon={<RoundCompass />}
              title="Just looking around"
              description="Show me what Tinker can do first."
              isActive={reason === "explore"}
              onClick={() => onReasonChange("explore")}
            />
          </div>
        </div>
        <div className="flex w-full flex-col items-start gap-3">
          <span className="font-['Inter'] text-[16px] font-[700] leading-[24px] text-[#ffffff]">
            One more question... how&#39;d you discover Tinker? 
          </span>
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#9ca3af]">
            No additional information is sent, just your response.
          </span>
          <OptionList>
            <OptionList.Item
              icon={<GoogleMono />}
              label="Google"
              description=""
              selected={discovery === "google"}
              onClick={() => onDiscoveryChange("google")}
            />
            <OptionList.Item
              icon={<YoutubeMono />}
              label="YouTube"
              description=""
              selected={discovery === "youtube"}
              onClick={() => onDiscoveryChange("youtube")}
            />
            <OptionList.Item
              icon={<RoundPeople />}
              label="From a friend"
              description=""
              selected={discovery === "friend"}
              onClick={() => onDiscoveryChange("friend")}
            />
            <OptionList.Item
              label="Other"
              description=""
              selected={discovery === "other"}
              onClick={() => onDiscoveryChange("other")}
            />
            <OptionList.Item
              icon={null}
              label="I'd rather not answer"
              description=""
              selected={discovery === "prefer_not"}
              onClick={() => onDiscoveryChange("prefer_not")}
            />
          </OptionList>
        </div>
        <div className="flex w-full items-center justify-between border-t border-solid border-[#1f242b] pt-6 gap-3 mobile:gap-3 mobile:flex-col-reverse mobile:items-stretch">
        <PrimaryButton
          tooltip=""
          icon={null}
          text="Skip"
          color="transparent-whitetext"
          onClick={onSkip}
        />
          <div className="flex items-center gap-2 mobile:w-full mobile:flex-none">
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={null}
              text="Back"
              color="gray"
              onClick={onBack}
            />
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={<RoundArrowForward />}
              text="Continue"
              onClick={onNext}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

export default OnboardingAboutYou;