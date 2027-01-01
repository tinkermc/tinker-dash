// Shown instead of the dashboard when an administrator requires a user to
// choose a new password before they can use the Agent.
import { useState, type ReactNode } from "react";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import RoundLock from "@/ui/icons/RoundLock";
import RoundLogOut from "@/ui/icons/RoundLogOut";
import { blockInputClass } from "./fields";
import { useAgent } from "../lib/AgentContext";
import { errorMessage } from "../lib/agent";
import { notify } from "../lib/notify";

function Label({ children }: { children: ReactNode }) {
  return <span className="font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#c4c9d1]">{children}</span>;
}

export function ForcedPasswordChange() {
  const { principal, changePassword, logout } = useAgent();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (next.length < 8) {
      setError("The new password must be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("The new passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      notify.success("Password changed", "You can use the Agent now.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await logout();
    } catch (err) {
      notify.error("Couldn't sign out", errorMessage(err));
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-app px-6 py-12 mobile:px-4">
      <section className="flex w-full max-w-[480px] flex-col items-start gap-5 rounded-3xl border border-solid border-stroke bg-card px-8 py-8 mobile:px-5 mobile:py-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-solid border-brand/50 bg-success-soft">
          <RoundLock className="text-[22px] text-[#86efac]" />
        </div>
        <div className="flex w-full flex-col items-start gap-1.5">
          <h1 className="font-['Inter'] text-[24px] font-[700] leading-[32px] text-[#ffffff]">
            Choose a new password
          </h1>
          <span className="font-['Inter'] text-[14px] leading-[20px] text-[#9ca3af]">
            {principal?.user?.username ? `Signed in as ${principal.user.username}. ` : ""}
            Your administrator asked you to change your password before continuing.
          </span>
        </div>
        <div className="flex w-full flex-col gap-1.5">
          <Label>Current password</Label>
          <input
            className={blockInputClass}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>
        <div className="flex w-full flex-col gap-1.5">
          <Label>New password</Label>
          <input
            className={blockInputClass}
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => {
              setNext(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>
        <div className="flex w-full flex-col gap-1.5">
          <Label>Confirm new password</Label>
          <input
            className={blockInputClass}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit();
            }}
          />
        </div>
        {error ? (
          <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#fca5a5]">{error}</span>
        ) : null}
        <div className="flex w-full items-center justify-between gap-3 border-t border-solid border-stroke pt-4">
          <PrimaryButton icon={<RoundLogOut />} text="Sign out" color="gray" onClick={() => void signOut()} />
          <PrimaryButton
            icon={<RoundLock />}
            text={busy ? "Saving…" : "Change password"}
            disabled={busy}
            onClick={() => void submit()}
          />
        </div>
      </section>
    </div>
  );
}
