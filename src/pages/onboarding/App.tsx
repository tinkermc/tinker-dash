// src/pages/onboarding/App.tsx
import { useState } from "react";
import { DirectionAwareContent } from "../../components/DirectionAwareTabs";
import { useAgent } from "../../lib/AgentContext";
import { loadAutoConnect } from "../../lib/agent";
import { notify } from "../../lib/notify";
import { readPref, writePref } from "../../lib/prefs";
import type { TabId } from "../types";
import OnboardingAboutYou, { type OnboardingDiscovery, type OnboardingReason } from "./aboutyou";
import OnboardingAllSet from "./allset";
import OnboardingConnect from "./connect";
import OnboardingSignIn from "./signin";
import OnboardingWelcome from "./welcome";

const PROFILE_PREF_KEY = "tinker.onboardingProfile";

export type OnboardingCompletion = {
  tab?: TabId;
  openCreateServer?: boolean;
};

export function OnboardingFlow({
  onComplete,
}: {
  onComplete: (options?: OnboardingCompletion) => void;
}) {
  const { connection, status } = useAgent();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(0);

  const goToStep = (nextStep: number) => {
    setDirection(nextStep > step ? 1 : nextStep < step ? -1 : 0);
    setStep(nextStep);
  };

  const savedProfile = readPref<{
    reason: OnboardingReason | null;
    discovery: OnboardingDiscovery | null;
  }>(PROFILE_PREF_KEY, { reason: null, discovery: null });

  const [reason, setReason] = useState<OnboardingReason | null>(savedProfile.reason);
  const [discovery, setDiscovery] = useState<OnboardingDiscovery | null>(savedProfile.discovery);
  const [address, setAddress] = useState(connection?.address ?? "");
  const [port, setPort] = useState(connection?.port ?? "7122");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [token, setToken] = useState(connection?.token ?? "");
  const [autoConnect, setAutoConnect] = useState(loadAutoConnect);

  const isConnected = status === "connected";

  const handleAboutYouNext = () => {
    writePref(PROFILE_PREF_KEY, { reason, discovery });
    goToStep(2);
  };

  const handleCreateServer = () => {
    if (!isConnected) {
      notify.warn("Connect to your Agent first to create a server.");
      return;
    }
    onComplete({ tab: "Server", openCreateServer: true });
  };

  const handleBrowseMods = () => {
    onComplete({ tab: "Mods" });
  };

  const connectToFriends = () => notify.info("Friend invites are coming soon!");
  const inviteFriends = () => notify.info("Friend invites are coming soon!");

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <OnboardingWelcome
            onNext={() => goToStep(1)}
            onSkip={() => onComplete()}
          />
        );
      case 1:
        return (
          <OnboardingAboutYou
            reason={reason}
            discovery={discovery}
            onReasonChange={setReason}
            onDiscoveryChange={setDiscovery}
            onNext={handleAboutYouNext}
            onBack={() => goToStep(0)}
            onSkip={() => goToStep(2)}
          />
        );
      case 2:
        return (
          <OnboardingConnect
            address={address}
            port={port}
            onAddressChange={setAddress}
            onPortChange={setPort}
            onNext={(measuredMs) => {
              setLatencyMs(measuredMs);
              goToStep(3);
            }}
            onBack={() => goToStep(1)}
            onSkip={() => goToStep(4)}
          />
        );
      case 3:
        return (
          <OnboardingSignIn
            address={address}
            port={port}
            latencyMs={latencyMs}
            token={token}
            autoConnect={autoConnect}
            onTokenChange={setToken}
            onAutoConnectChange={setAutoConnect}
            onNext={() => goToStep(4)}
            onBack={() => goToStep(2)}
            onSkip={() => goToStep(4)}
          />
        );
      case 4:
        return (
          <OnboardingAllSet
            isConnected={isConnected}
            connectedAddress={connection?.address || address || null}
            onComplete={() =>
              onComplete({ tab: isConnected ? "Server" : "Connection" })
            }
            onConnectToFriends={connectToFriends}
            onCreateServer={handleCreateServer}
            onBrowseMods={handleBrowseMods}
            onInviteFriends={inviteFriends}
            onNavigateTab={(tab) => onComplete({ tab })}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-full w-full bg-[#0b0d10]">
      <DirectionAwareContent activeKey={step} direction={direction} smoothHeight={true}>
        {renderStep()}
      </DirectionAwareContent>
    </div>
  );
}
