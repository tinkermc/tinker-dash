"use client";

import { useState } from "react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import RoundCheckCircleOutline from "@/ui/icons/RoundCheckCircleOutline";
import RoundLogIn from "@/ui/icons/RoundLogIn";
import { useAgent } from "../../lib/AgentContext";
import { errorMessage, isUnauthenticated, loginToAgent, saveAutoConnect } from "../../lib/agent";

type Mode = "master" | "user";

function OnboardingSignIn({
  address,
  port,
  latencyMs,
  token,
  autoConnect,
  onTokenChange,
  onAutoConnectChange,
  onNext,
  onBack,
  onSkip,
}: {
  address: string;
  port: string;
  latencyMs: number | null;
  token: string;
  autoConnect: boolean;
  onTokenChange: (token: string) => void;
  onAutoConnectChange: (autoConnect: boolean) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const { connect } = useAgent();
  const [mode, setMode] = useState<Mode>("master");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    if (busy || next === mode) return;
    setMode(next);
    setError(null);
  }

  async function handleSignIn() {
    if (busy) return;

    if (mode === "master") {
      const cleanToken = token.trim();
      if (!cleanToken) {
        setError("Paste the Agent token from your server PC.");
        return;
      }
      setError(null);
      setBusy(true);
      try {
        await connect({ address, port, token: cleanToken });
        saveAutoConnect(autoConnect);
        onNext();
      } catch (err) {
        if (isUnauthenticated(err)) {
          setError("That token didn't work. Copy it again from your server PC.");
        } else {
          setError(errorMessage(err));
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Enter your username and password.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const sessionToken = await loginToAgent(address, port, cleanUsername, password);
      await connect({ address, port, token: sessionToken });
      saveAutoConnect(autoConnect);
      onNext();
    } catch (err) {
      if (isUnauthenticated(err)) {
        setError("That username or password didn't work.");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-app px-6 py-12 min-h-full mobile:px-4">
      <section className="flex w-full max-w-[560px] flex-col items-start gap-6 rounded-3xl border border-solid border-stroke bg-card px-10 py-10 mobile:px-5 mobile:py-8">
        <div className="flex w-full items-center gap-2">
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-brand" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-brand" />
          <div className="flex h-1 grow shrink-0 basis-0 items-start rounded-[9999px] bg-skeleton" />
        </div>
        <div className="flex w-full flex-col items-start gap-2">
          <span className="font-['Inter'] text-[12px] font-[600] leading-[16px] text-[#22c55e]">
            STEP 2 OF 3
          </span>
          <h1 className="font-['Inter'] text-[28px] font-[700] leading-[36px] text-[#ffffff]">
            Sign in to your Agent
          </h1>
          <span className="font-['Inter'] text-[14px] font-[400] leading-[20px] text-[#9ca3af]">
            Use your user account, or the pairing token from your server PC. Run
            &quot;sudo cat /etc/tinker-agent.env&quot; there to get the master token.
          </span>
        </div>
        <div className="flex w-full items-center gap-2 rounded-[8px] border border-solid border-brand/25 bg-success-soft px-3 py-2">
          <RoundCheckCircleOutline className="font-['Inter'] text-[16px] font-[400] leading-[16px] text-[#86efac]" />
          <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#86efac]">
            Found Tinker Agent at {address}:{port}
            {latencyMs !== null ? ` · ${latencyMs} ms` : ""}
          </span>
        </div>

        <div className="grid w-full grid-cols-2 gap-1 rounded-[10px] border border-solid border-stroke bg-app p-1">
          <button
            type="button"
            onClick={() => switchMode("master")}
            className={`h-9 cursor-pointer rounded-[7px] font-['Inter'] text-[13px] font-[600] transition-colors ${
              mode === "master" ? "bg-hover text-[#ffffff]" : "text-[#9ca3af] hover:text-[#ffffff]"
            }`}
          >
            Master key
          </button>
          <button
            type="button"
            onClick={() => switchMode("user")}
            className={`h-9 cursor-pointer rounded-[7px] font-['Inter'] text-[13px] font-[600] transition-colors ${
              mode === "user" ? "bg-hover text-[#ffffff]" : "text-[#9ca3af] hover:text-[#ffffff]"
            }`}
          >
            Username &amp; password
          </button>
        </div>

        <div className="flex w-full flex-col items-start gap-4">
          {mode === "master" ? (
            <div className="flex w-full flex-col items-start gap-2">
              <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#c4c9d1]">
                Agent master key
              </span>
              <input
                autoFocus
                className="h-10 w-full flex-none rounded-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus-within:border-brand"
                placeholder="e.g. d1bce..."
                value={token}
                onChange={(e) => {
                  onTokenChange(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSignIn();
                }}
                type="password"
                autoComplete="off"
              />
              <span className="font-['Inter'] text-[12px] leading-[16px] text-[#7a828e]">
                The master key grants every permission, works on every Agent restart, and is saved under
                Connection → Saved Agents.
              </span>
            </div>
          ) : (
            <>
              <div className="flex w-full flex-col items-start gap-2">
                <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#c4c9d1]">
                  Username
                </span>
                <input
                  autoFocus
                  className="h-10 w-full flex-none rounded-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus-within:border-brand"
                  placeholder="Your username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  autoComplete="username"
                  type="text"
                />
              </div>
              <div className="flex w-full flex-col items-start gap-2">
                <span className="font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#c4c9d1]">
                  Password
                </span>
                <input
                  className="h-10 w-full flex-none rounded-[8px] border border-solid border-stroke-strong bg-app px-3 font-['Inter'] text-[14px] font-[400] leading-[21px] text-[#ffffff] outline-none placeholder:text-[#7a828e] focus-within:border-brand"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleSignIn();
                  }}
                  type="password"
                  autoComplete="current-password"
                />
              </div>
              <span className="font-['Inter'] text-[12px] leading-[16px] text-[#7a828e]">
                Use the account an administrator created for you in the Tinker tab.
              </span>
            </>
          )}
          {error ? (
            <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#fca5a5]">
              {error}
            </span>
          ) : null}
        </div>
        <div className="flex w-full items-center gap-4 rounded-xl border border-solid border-stroke bg-panel px-4 py-3">
          <div className="flex grow shrink-0 basis-0 flex-col items-start gap-0.5">
            <span className="font-['Inter'] text-[14px] font-[600] leading-[20px] text-[#ffffff]">
              Auto connect next time
            </span>
            <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">
              Remember this Agent when Tinker opens.
            </span>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4 accent-[color:var(--color-brand,#22c55e)]"
            checked={autoConnect}
            onChange={(e) => {
              onAutoConnectChange(e.target.checked);
              saveAutoConnect(e.target.checked);
            }}
          />
        </div>
        <div className="flex w-full items-center justify-between border-t border-solid border-stroke pt-6 gap-3 mobile:gap-3 mobile:flex-col-reverse mobile:items-stretch">
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer font-['Inter'] text-[14px] font-[500] leading-[20px] text-[#9ca3af] hover:text-[#ffffff] mobile:text-center"
          >
            Skip for now (default config)
          </button>
          <div className="flex items-center gap-2 mobile:w-full mobile:flex-none">
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={null}
              text="Back"
              color="gray"
              disabled={busy}
              onClick={onBack}
            />
            <PrimaryButton
              className="h-10 w-auto flex-none mobile:grow mobile:shrink-0 mobile:basis-0"
              tooltip=""
              icon={<RoundLogIn />}
              text={busy ? "Signing in…" : "Sign in"}
              disabled={busy}
              onClick={() => void handleSignIn()}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

export default OnboardingSignIn;
