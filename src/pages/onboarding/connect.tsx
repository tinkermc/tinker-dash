"use client";

import { useState } from "react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import BaselineHelp from "@/ui/icons/BaselineHelp";
import RoundArrowBack from "@/ui/icons/RoundArrowBack";
import RoundOpenInNew from "@/ui/icons/RoundOpenInNew";
import RoundWifi from "@/ui/icons/RoundWifi";
import { ShellDialog } from "../../components/Modal";
import { errorMessage, isUnauthenticated, makeClients } from "../../lib/agent";

function OnboardingConnect({
  address,
  port,
  onAddressChange,
  onPortChange,
  onNext,
  onBack,
  onSkip,
}: {
  address: string;
  port: string;
  onAddressChange: (address: string) => void;
  onPortChange: (port: string) => void;
  onNext: (latencyMs: number | null) => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  async function handleConnect() {
    if (busy) return;
    const cleanAddress = address.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const cleanPort = port.trim() || "7122";

    if (!cleanAddress) {
      setError("Enter the Agent's address, like 192.168.1.50.");
      return;
    }
    if (!/^\d+$/.test(cleanPort) || Number(cleanPort) < 1 || Number(cleanPort) > 65535) {
      setError("The port must be a number between 1 and 65535.");
      return;
    }

    onAddressChange(cleanAddress);
    onPortChange(cleanPort);
    setError(null);
    setBusy(true);

    const started = performance.now();
    try {
      const clients = makeClients({ address: cleanAddress, port: cleanPort, token: "" });
      await clients.agent.getInfo({}, { timeoutMs: 6000 });
      onNext(Math.round(performance.now() - started));
    } catch (err) {
      if (isUnauthenticated(err)) {
        // Agent is reachable and responded, just requires a token on the next step.
        onNext(Math.round(performance.now() - started));
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0d10] px-6 py-12 min-h-full mobile:px-4">
      <section className="flex w-full max-w-[560px] flex-col items-start gap-6 rounded-3xl border border-solid border-[#1f242b] bg-[#111418] px-10 py-10 mobile:px-5 mobile:py-8">
        <div className="flex w-full items-center gap-2">
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#22c55e]" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#232830]" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-[#232830]" />
        </div>
        <div className="flex w-full flex-col items-start gap-2">
          <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#22c55e]">
            STEP 1 OF 3
          </span>
          <h1 className="font-['Inter'] text-[28px] font-[700] leading-[36px] text-[#ffffff]">
            Connect to the server
          </h1>
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#9ca3af]">
            Enter the address of the PC running Tinker Agent. You&#39;ll find it
            in the Agent&#39;s startup message.
          </span>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex cursor-pointer items-center gap-1.5 text-left hover:underline"
          >
            <RoundOpenInNew className="font-['Inter'] text-[18px] font-[400] leading-[20px] text-[#0080ff]" />
            <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#0080ff]">
              Click here for setup guide.
            </span>
          </button>
        </div>
        <div className="flex w-full items-start gap-2 mobile:flex-col mobile:gap-3">
          <div className="flex grow shrink-0 basis-0 flex-col items-start gap-2">
            <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#c4c9d1]">
              Address
            </span>
            <input
              autoFocus
              className="h-10 w-full flex-none rounded-l-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] px-3 font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus-within:border-[#22c55e] mobile:rounded-[8px]"
              placeholder="192.168.1.xxx"
              value={address}
              onChange={(e) => {
                onAddressChange(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleConnect();
              }}
              type="text"
            />
          </div>
          <div className="flex w-32 flex-none flex-col items-start gap-2 mobile:w-full mobile:flex-none">
            <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#c4c9d1]">
              Port
            </span>
            <input
              className="h-10 w-full flex-none rounded-r-[8px] border border-solid border-[#2a3038] bg-[#0b0d10] px-3 font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus-within:border-[#22c55e] mobile:rounded-[8px]"
              placeholder="7122"
              value={port}
              onChange={(e) => {
                onPortChange(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleConnect();
              }}
              type="text"
            />
          </div>
        </div>
        {error ? (
          <div className="w-full rounded-[8px] border border-solid border-[#ef444440] bg-[#2a1215] px-3 py-2 font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#fca5a5]">
            {error}
          </div>
        ) : null}
        <div className="flex w-full items-center justify-between border-t border-solid border-[#1f242b] pt-6 gap-3 mobile:gap-3 mobile:flex-col-reverse mobile:items-stretch">
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#9ca3af] hover:text-[#ffffff] mobile:text-center"
          >
            Skip for now
          </button>
          <div className="flex items-center gap-2 mobile:w-full mobile:flex-none">
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={<RoundArrowBack />}
              text="Back"
              color="gray"
              disabled={busy}
              onClick={onBack}
            />
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={<RoundWifi />}
              text={busy ? "Connecting…" : "Connect"}
              disabled={busy}
              onClick={() => void handleConnect()}
            />
          </div>
        </div>
      </section>

      <ShellDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        icon={<BaselineHelp />}
        title="Agent setup guide"
        description="Make sure Tinker Agent is installed and running on your server PC."
        className="w-[560px]"
        footer={<PrimaryButton icon={null} text="Close" color="gray" onClick={() => setGuideOpen(false)} />}
      >
        {[
          ["Is the Agent running?", "On the server PC, run: systemctl status tinker-agent — it should say “active (running)”."],
          ["Find the server IP", "Use the server PC's local IP, like 192.168.1.50. On Linux, run: hostname -I"],
          ["Open port 7122", "On the server PC, run: sudo ufw allow from 192.168.0.0/16 to any port 7122 proto tcp"],
          ["Same network", "This computer and the server PC need to be on the same Wi-Fi, or both on Tailscale."],
        ].map(([title, body], index) => (
          <div key={title} className="flex w-full items-start gap-3">
            <div className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-solid border-[#22c55e80] bg-[#0f2418]">
              <span className="font-['Inter'] text-[12px] font-[700] leading-[16px] text-[#86efac]">{index + 1}</span>
            </div>
            <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
              <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">{title}</span>
              <span className="font-['Inter'] text-[13px] font-[400] leading-[18px] text-[#9ca3af]">{body}</span>
            </div>
          </div>
        ))}
      </ShellDialog>
    </div>
  );
}

export default OnboardingConnect;