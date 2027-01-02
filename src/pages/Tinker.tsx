import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/ui/components/Badge";
import { EmptyState } from "@/ui/components/EmptyState";
import { Loader } from "@/ui/components/Loader";
import { PageShell } from "@/ui/components/PageShell";
import { PrimaryButton } from "@/ui/components/PrimaryButton";
import { SectionCard } from "@/ui/components/SectionCard";
import { SettingRow } from "@/ui/components/SettingRow";
import { StatCard } from "@/ui/components/StatCard";
import { StatusPill } from "@/ui/components/StatusPill";
import { TabBar } from "@/ui/components/TabBar";
import RoundAdminPanelSettings from "@/ui/icons/RoundAdminPanelSettings";
import RoundDelete from "@/ui/icons/RoundDelete";
import RoundLabel from "@/ui/icons/RoundLabel";
import RoundLock from "@/ui/icons/RoundLock";
import RoundLogIn from "@/ui/icons/RoundLogIn";
import RoundLogOut from "@/ui/icons/RoundLogOut";
import RoundModeEditOutline from "@/ui/icons/RoundModeEditOutline";
import RoundNewLabel from "@/ui/icons/RoundNewLabel";
import RoundPeople from "@/ui/icons/RoundPeople";
import RoundPersonAddAlt1 from "@/ui/icons/RoundPersonAddAlt1";
import RoundRefresh from "@/ui/icons/RoundRefresh";
import RoundSearch from "@/ui/icons/RoundSearch";
import RoundServerX1 from "@/ui/icons/RoundServerX1";
import RoundStarFilled from "@/ui/icons/RoundStarFilled";
import RoundWifi from "@/ui/icons/RoundWifi";
import { ConnectedHeader } from "../components/ConnectedHeader";
import { blockInputClass } from "../components/fields";
import { ShellDialog } from "../components/Modal";
import { usePrompt } from "../components/PromptDialog";
import { useAgent } from "../lib/AgentContext";
import { errorMessage } from "../lib/agent";
import { connectionKind } from "../lib/minecraft";
import { notify } from "../lib/notify";
import type { Role, Permission } from "../gen/tinker/v1/roles_pb";
import type { User } from "../gen/tinker/v1/users_pb";
import type { Timestamp } from "@bufbuild/protobuf/wkt";
import type { PageProps } from "./types";
import { IconButton } from "@/ui/components/IconButton/IconButton";

type BadgeVariant = "plus" | "green" | "gray" | "red" | "amber" | "blue";

const roleVariant: Record<string, BadgeVariant> = {
  gray: "gray",
  blue: "blue",
  green: "green",
  amber: "amber",
  red: "red",
  purple: "plus",
};

const EXPIRY_OPTIONS: { label: string; seconds: number }[] = [
  { label: "Never expire (recommended)", seconds: 0 },
  { label: "1 day", seconds: 24 * 60 * 60 },
  { label: "7 days", seconds: 7 * 24 * 60 * 60 },
  { label: "30 days", seconds: 30 * 24 * 60 * 60 },
  { label: "90 days", seconds: 90 * 24 * 60 * 60 },
  { label: "1 year", seconds: 365 * 24 * 60 * 60 },
];

const COLORS = ["gray", "blue", "green", "amber", "red", "purple"] as const;

function dateFromTimestamp(ts?: Timestamp): Date | null {
  if (!ts) return null;
  return new Date(Number(ts.seconds) * 1000 + Math.floor((ts.nanos || 0) / 1_000_000));
}

function formatDate(ts?: Timestamp): string {
  const date = dateFromTimestamp(ts);
  if (!date) return "Never";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return date.toLocaleDateString();
}

function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return <span className="font-['Inter'] text-[12px] font-[500] leading-[16px] text-[#fca5a5]">{message}</span>;
}

function Label({ children }: { children: ReactNode }) {
  return <span className="font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#c4c9d1]">{children}</span>;
}

function SmallButton({
  children,
  onClick,
  tone = "gray",
  disabled,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "gray" | "danger" | "green" | "blue";
  disabled?: boolean;
  title?: string;
}) {
  const toneClass =
    tone === "danger"
      ? "border-danger/60 text-[#fca5a5] hover:bg-danger-soft"
      : tone === "green"
        ? "border-brand/60 text-[#86efac] hover:bg-success-soft"
        : tone === "blue"
          ? "border-info/60 text-[#7cbcff] hover:bg-info-soft"
          : "border-stroke-strong text-[#e5e7eb] hover:bg-hover";
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-[6px] border border-solid bg-app px-2 font-['Inter'] text-[12px] font-[500] leading-[16px] outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${toneClass}`}
    >
      {children}
    </button>
  );
}

function CheckboxRow({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-2.5 py-1 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-[2px] h-4 w-4 flex-none accent-[color:var(--color-brand,#22c55e)]"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-['Inter'] text-[13px] font-[500] leading-[18px] text-[#e5e7eb]">{label}</span>
        {description ? (
          <span className="font-['Inter'] text-[12px] font-[400] leading-[16px] text-[#7a828e]">{description}</span>
        ) : null}
      </span>
    </label>
  );
}

// ---- Change password --------------------------------------------------------

function ChangePasswordDialog({
  open,
  onClose,
  changePassword,
}: {
  open: boolean;
  onClose: () => void;
  changePassword: (current: string, next: string) => Promise<void>;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCurrent("");
    setNext("");
    setConfirm("");
    setError(null);
    setBusy(false);
  }, [open]);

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
      notify.success("Password changed", "Other sessions for your account were signed out.");
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      title="Change password"
      description="Your other signed-in devices will be signed out."
      icon={<RoundLock />}
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton icon={<RoundLock />} text={busy ? "Saving…" : "Change password"} disabled={busy} onClick={() => void submit()} />
        </>
      }
    >
      <div className="flex w-full flex-col gap-1.5">
        <Label>Current password</Label>
        <input
          className={blockInputClass}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <Label>New password</Label>
        <input
          className={blockInputClass}
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <Label>Confirm new password</Label>
        <input
          className={blockInputClass}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      <ErrorText message={error} />
    </ShellDialog>
  );
}

function ForcedPasswordChange({
  changePassword,
  onChanged,
}: {
  changePassword: (current: string, next: string) => Promise<void>;
  onChanged: () => void;
}) {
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
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard title="Change your password" description="Your administrator asked you to choose a new password before continuing.">
      <div className="flex w-full max-w-[420px] flex-col gap-4 px-5 py-5 mobile:px-4">
        <div className="flex flex-col gap-1.5">
          <Label>Current password</Label>
          <input className={blockInputClass} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>New password</Label>
          <input className={blockInputClass} type="password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Confirm new password</Label>
          <input className={blockInputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <ErrorText message={error} />
        <div>
          <PrimaryButton icon={<RoundLock />} text={busy ? "Saving…" : "Change password"} disabled={busy} onClick={() => void submit()} />
        </div>
      </div>
    </SectionCard>
  );
}

// ---- User dialog ------------------------------------------------------------

function UserDialog({
  open,
  onClose,
  target,
  roles,
  createUser,
  updateUser,
  totalPermissions,
}: {
  open: boolean;
  onClose: () => void;
  target: User | null;
  roles: Role[];
  totalPermissions: number;
  createUser: (input: { username: string; password: string; roleIds: string[]; mustChangePassword: boolean }) => Promise<void>;
  updateUser: (input: { id: string; username: string; roleIds: string[]; disabled: boolean; mustChangePassword: boolean }) => Promise<void>;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [disabled, setDisabled] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = target !== null;

  useEffect(() => {
    if (!open) return;
    setUsername(target?.username ?? "");
    setPassword("");
    setConfirm("");
    setRoleIds(target?.roleIds ?? []);
    setDisabled(target?.disabled ?? false);
    setMustChange(target?.mustChangePassword ?? false);
    setError(null);
    setBusy(false);
  }, [open, target]);

  function toggleRole(id: string) {
    setRoleIds((old) => (old.includes(id) ? old.filter((r) => r !== id) : [...old, id]));
  }

  async function submit() {
    if (busy) return;
    if (!editing) {
      if (username.trim().length < 3) {
        setError("Username must be at least 3 characters.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirm) {
        setError("The passwords don't match.");
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (editing && target) {
        await updateUser({ id: target.id, username: username.trim(), roleIds, disabled, mustChangePassword: mustChange });
      } else {
        await createUser({ username: username.trim(), password, roleIds, mustChangePassword: mustChange });
      }
      notify.success(editing ? `Updated ${username.trim()}` : `Created ${username.trim()}`);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${target?.username}` : "Create user"}
      description="Users can have several roles. Their permissions are the union of those roles."
      icon={<RoundPersonAddAlt1 />}
      className="w-[560px]"
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton
            icon={<RoundPersonAddAlt1 />}
            text={busy ? "Saving…" : editing ? "Save changes" : "Create user"}
            disabled={busy}
            onClick={() => void submit()}
          />
        </>
      }
    >
      <div className="flex w-full flex-col gap-1.5">
        <Label>Username</Label>
        <input
          className={blockInputClass}
          autoFocus
          placeholder="e.g. RedstoneRita"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>
      {!editing ? (
        <div className="grid w-full grid-cols-2 gap-3 mobile:grid-cols-1">
          <div className="flex flex-col gap-1.5">
            <Label>Password</Label>
            <input className={blockInputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Confirm password</Label>
            <input className={blockInputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
        </div>
      ) : null}
      <div className="flex w-full flex-col gap-1.5">
        <Label>Roles</Label>
        <div className="flex max-h-44 w-full flex-col gap-0.5 overflow-y-auto rounded-[8px] border border-solid border-stroke bg-well px-3 py-2">
          {roles.length === 0 ? (
            <span className="font-['Inter'] text-[12px] text-[#7a828e]">No roles yet. Create one first.</span>
          ) : (
            roles.map((role) => (
              <CheckboxRow
                key={role.id}
                checked={roleIds.includes(role.id)}
                onChange={() => toggleRole(role.id)}
                label={
                  <span className="flex items-center gap-2">
                    {role.name}
                    {role.builtIn ? <RoundLock className="text-[11px] text-[#7a828e]" /> : null}
                  </span>
                }
                description={`${role.permissions.filter((p) => p !== "administrator").length} of ${totalPermissions} permissions`}
              />
            ))
          )}
        </div>
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <CheckboxRow checked={mustChange} onChange={setMustChange} label="Require password change on next login" />
        {editing ? (
          <CheckboxRow
            checked={disabled}
            onChange={setDisabled}
            label="Disable this account"
            description="Disabling signs the user out everywhere immediately."
          />
        ) : null}
      </div>
      <ErrorText message={error} />
    </ShellDialog>
  );
}

// ---- Reset password dialog --------------------------------------------------

function ResetPasswordDialog({
  open,
  onClose,
  target,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  target: User | null;
  onReset: (id: string, password: string, mustChange: boolean) => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mustChange, setMustChange] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setConfirm("");
    setMustChange(true);
    setError(null);
    setBusy(false);
  }, [open]);

  async function submit() {
    if (!target || busy) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onReset(target.id, password, mustChange);
      notify.success(`Reset ${target.username}'s password`, "All of their sessions were signed out.");
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      title={`Reset password for ${target?.username ?? "user"}`}
      description="The user's existing sessions will be signed out."
      icon={<RoundLock />}
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton icon={<RoundLock />} text={busy ? "Saving…" : "Reset password"} disabled={busy} onClick={() => void submit()} />
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label>New password</Label>
        <input className={blockInputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Confirm new password</Label>
        <input className={blockInputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <CheckboxRow checked={mustChange} onChange={setMustChange} label="Require password change on next login" />
      <ErrorText message={error} />
    </ShellDialog>
  );
}

// ---- Role dialog ------------------------------------------------------------

function RoleDialog({
  open,
  onClose,
  target,
  permissions,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  onClose: () => void;
  target: Role | null;
  permissions: Permission[];
  onCreate: (input: { name: string; color: string; permissions: string[] }) => Promise<void>;
  onUpdate: (input: { id: string; name: string; color: string; permissions: string[] }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("gray");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = target !== null;

  useEffect(() => {
    if (!open) return;
    setName(target?.name ?? "");
    setColor(target?.color || "gray");
    setSelected(target?.permissions ?? []);
    setError(null);
    setBusy(false);
  }, [open, target]);

  const groups = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const permission of permissions) {
      const list = map.get(permission.group) ?? [];
      list.push(permission);
      map.set(permission.group, list);
    }
    return [...map.entries()];
  }, [permissions]);

  function toggle(id: string) {
    if (id === "administrator") {
      setSelected((old) => (old.includes(id) ? old.filter((p) => p !== id) : ["administrator"]));
      return;
    }
    setSelected((old) => {
      const withoutAdmin = old.filter((p) => p !== "administrator");
      return withoutAdmin.includes(id) ? withoutAdmin.filter((p) => p !== id) : [...withoutAdmin, id];
    });
  }

  async function submit() {
    if (busy) return;
    if (!name.trim()) {
      setError("Enter a role name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editing && target) {
        await onUpdate({ id: target.id, name: name.trim(), color, permissions: selected });
      } else {
        await onCreate({ name: name.trim(), color, permissions: selected });
      }
      notify.success(editing ? `Updated ${name.trim()}` : `Created role ${name.trim()}`);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const adminSelected = selected.includes("administrator");

  return (
    <ShellDialog
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${target?.name}` : "Create role"}
      description="Choose what users with this role can do."
      icon={<RoundNewLabel />}
      className="w-[680px]"
      footer={
        <>
          <PrimaryButton icon={null} text="Cancel" color="gray" onClick={onClose} />
          <PrimaryButton
            icon={<RoundNewLabel />}
            text={busy ? "Saving…" : editing ? "Save role" : "Create role"}
            disabled={busy}
            onClick={() => void submit()}
          />
        </>
      }
    >
      <div className="flex w-full items-end gap-4 mobile:flex-col mobile:items-stretch">
        <div className="flex min-w-0 grow flex-col gap-1.5">
          <Label>Role name</Label>
          <input
            className={blockInputClass}
            autoFocus
            placeholder="e.g. Moderator"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Badge color</Label>
          <div className="flex gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => setColor(c)}
                className={`h-8 w-8 cursor-pointer rounded-full border-2 ${color === c ? "border-white" : "border-transparent"}`}
                style={{
                  background:
                    c === "gray"
                      ? "#4b5563"
                      : c === "blue"
                        ? "#3b82f6"
                        : c === "green"
                          ? "#22c55e"
                          : c === "amber"
                            ? "#f59e0b"
                            : c === "red"
                              ? "#ef4444"
                              : "#a855f7",
                }}
              />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Preview</Label>
          <div className="flex h-10 items-center rounded-[8px] border border-dashed border-stroke-strong bg-app px-3">
            <Badge label={name.trim() || "Role"} variant={roleVariant[color] ?? "gray"} />
          </div>
        </div>
      </div>

      <div className="flex w-full items-center justify-between">
        <span className="font-['Inter'] text-[13px] font-[500] text-[#c4c9d1]">
          Permissions ({adminSelected ? permissions.length : selected.length} of {permissions.length})
        </span>
        <div className="flex gap-2">
          <SmallButton onClick={() => setSelected(permissions.filter((p) => p.id !== "administrator").map((p) => p.id))}>
            Select all
          </SmallButton>
          <SmallButton onClick={() => setSelected([])}>Clear</SmallButton>
        </div>
      </div>
      <div className="flex max-h-[380px] w-full flex-col gap-3 overflow-y-auto rounded-[8px] border border-solid border-stroke bg-well px-3 py-3">
        {groups.map(([group, items]) => (
          <div key={group} className="flex w-full flex-col gap-0.5">
            <span className="font-['Inter'] text-[11px] font-[700] uppercase tracking-wider text-[#7a828e]">{group}</span>
            {items.map((permission) => (
              <CheckboxRow
                key={permission.id}
                checked={adminSelected || selected.includes(permission.id)}
                onChange={() => {
                  if (!adminSelected || permission.id === "administrator") toggle(permission.id);
                }}
                label={permission.label}
                description={permission.description}
              />
            ))}
          </div>
        ))}
      </div>
      <ErrorText message={error} />
    </ShellDialog>
  );
}

// ---- Main page --------------------------------------------------------------

function Tinker({ onNavigate }: PageProps) {
  const {
    clients,
    info,
    connection,
    status,
    principal,
    can,
    login,
    logout,
    switchToMaster,
    refreshPrincipal,
    changePassword,
  } = useAgent();
  const [prompt, ask] = usePrompt();

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [expiryDraft, setExpiryDraft] = useState(0);
  const [liveCursorsEnabled, setLiveCursorsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");

  const [userDialog, setUserDialog] = useState<{ open: boolean; target: User | null }>({ open: false, target: null });
  const [resetDialog, setResetDialog] = useState<{ open: boolean; target: User | null }>({ open: false, target: null });
  const [roleDialog, setRoleDialog] = useState<{ open: boolean; target: Role | null }>({ open: false, target: null });
  const [passwordDialog, setPasswordDialog] = useState(false);

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [settingsBusy, setSettingsBusy] = useState(false);

  const connected = status === "connected";
  const isMaster = Boolean(principal?.master);
  const canViewUsers = can("users.view");
  const canManageUsers = can("users.manage");
  const canViewRoles = can("roles.view");
  const canManageRoles = can("roles.manage");
  const canRevokeSessions = can("sessions.revoke");
  const canManageSessions = canManageUsers;
  const mustChangePassword = Boolean(principal && !principal.master && principal.mustChangePassword);

  const refresh = useCallback(async () => {
    if (!clients) return;
    setLoadError(null);
    const tasks: Promise<void>[] = [];
    tasks.push(
      clients.auth
        .getAuthSettings({}, { timeoutMs: 8000 })
        .then((res) => {
          const seconds = Number(res.settings?.sessionExpirySeconds ?? 0n);
          setExpirySeconds(seconds);
          setExpiryDraft(seconds);
          setLiveCursorsEnabled(res.settings?.liveCursorsEnabled ?? true);
        })
        .catch(() => {}),
    );
    if (can("users.view")) {
      tasks.push(
        clients.users
          .listUsers({}, { timeoutMs: 8000 })
          .then((res) => setUsers(res.users))
          .catch((err) => {
            setUsers([]);
            setLoadError(errorMessage(err));
          }),
      );
    } else {
      setUsers([]);
    }
    if (can("roles.view")) {
      tasks.push(
        clients.roles
          .listRoles({}, { timeoutMs: 8000 })
          .then((res) => setRoles(res.roles))
          .catch((err) => {
            setRoles([]);
            setLoadError(errorMessage(err));
          }),
      );
      tasks.push(
        clients.roles
          .listPermissions({}, { timeoutMs: 8000 })
          .then((res) => setPermissions(res.permissions))
          .catch(() => {}),
      );
    } else {
      setRoles([]);
      setPermissions([]);
    }
    setLoading(true);
    try {
      await Promise.all(tasks);
    } finally {
      setLoading(false);
    }
  }, [clients, can]);

  useEffect(() => {
    if (!clients || !principal) {
      setUsers([]);
      setRoles([]);
      setPermissions([]);
      setLoading(false);
      return;
    }
    if (principal.mustChangePassword) {
      setLoading(false);
      return;
    }
    void refresh();
  }, [clients, principal, refresh]);

  const roleById = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);
  const catalogCount = permissions.length || 26;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => u.username.toLowerCase().includes(q));
  }, [users, userSearch]);

  const activeUsers = users.filter((u) => u.activeSessions > 0 && !u.disabled).length;

  async function submitLogin() {
    if (loginBusy) return;
    if (!loginUsername.trim() || !loginPassword) {
      setLoginError("Enter a username and password.");
      return;
    }
    setLoginBusy(true);
    setLoginError(null);
    try {
      await login(loginUsername.trim(), loginPassword);
      setLoginUsername("");
      setLoginPassword("");
      notify.success("Signed in", `You're now using ${loginUsername.trim()}. Use the master key again any time.`);
    } catch (err) {
      setLoginError(errorMessage(err));
    } finally {
      setLoginBusy(false);
    }
  }

  async function onLogout() {
    try {
      await logout();
      notify.success("Signed out");
    } catch (err) {
      notify.error("Couldn't sign out", errorMessage(err));
    }
  }

  async function onSwitchToMaster() {
    try {
      await switchToMaster();
      notify.success("Using the master key", "You have full access again.");
    } catch (err) {
      notify.error("Couldn't switch to the master key", errorMessage(err));
    }
  }

  async function saveExpiry(seconds: number) {
    if (!clients || settingsBusy) return;
    setSettingsBusy(true);
    try {
      const res = await clients.auth.updateAuthSettings({
        sessionExpirySeconds: BigInt(seconds),
        liveCursorsEnabled,
      });
      const stored = Number(res.settings?.sessionExpirySeconds ?? 0n);
      setExpirySeconds(stored);
      setExpiryDraft(stored);
      setLiveCursorsEnabled(res.settings?.liveCursorsEnabled ?? liveCursorsEnabled);
      notify.success("Session setting saved", stored === 0 ? "User sessions never expire." : "New sessions use this lifetime.");
    } catch (err) {
      notify.error("Couldn't save session setting", errorMessage(err));
      setExpiryDraft(expirySeconds);
    } finally {
      setSettingsBusy(false);
    }
  }

  async function saveLiveCursors(enabled: boolean) {
    if (!clients || settingsBusy) return;
    const previous = liveCursorsEnabled;
    setLiveCursorsEnabled(enabled);
    setSettingsBusy(true);
    try {
      const res = await clients.auth.updateAuthSettings({
        sessionExpirySeconds: BigInt(expirySeconds),
        liveCursorsEnabled: enabled,
      });
      const stored = res.settings?.liveCursorsEnabled ?? enabled;
      setLiveCursorsEnabled(stored);
      notify.success(
        "Live cursors updated",
        stored ? "Other users' pointers are shown on the selected server." : "Live cursors are turned off for this Agent.",
      );
    } catch (err) {
      setLiveCursorsEnabled(previous);
      notify.error("Couldn't save live cursor setting", errorMessage(err));
    } finally {
      setSettingsBusy(false);
    }
  }

  if (!clients) {
    return (
      <div className="flex w-full flex-col items-start bg-app min-h-full">
        <PageShell
          header={<ConnectedHeader />}
          tabs={<TabBar selected="tinker" onNavigate={onNavigate} />}
          title="Tinker"
          subtitle="Manage who can access this dashboard and what they can do."
        >
          <EmptyState
            variant="disconnected"
            icon={<RoundWifi />}
            title={status === "connecting" ? "Connecting to your Agent…" : "Not connected"}
            description="Connect to the Tinker Agent on your server PC to manage users and roles."
            actions={<PrimaryButton icon={<RoundLogIn />} text="Go to Connection" onClick={() => onNavigate("Connection")} />}
          />
        </PageShell>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-start bg-app min-h-full">
      <PageShell
        header={<ConnectedHeader />}
        tabs={<TabBar selected="tinker" onNavigate={onNavigate} />}
        title="Tinker"
        subtitle="Manage who can access this dashboard and what they can do."
        actions={
          <>
            <PrimaryButton
              icon={<RoundRefresh />}
              text="Refresh"
              color="gray"
              disabled={loading || mustChangePassword}
              onClick={() => {
                if (!loading && !mustChangePassword) void refresh();
              }}
            />
            {canManageRoles ? (
              <PrimaryButton
                icon={<RoundNewLabel />}
                text="Create role"
                color="gray"
                disabled={mustChangePassword}
                onClick={() => {
                  if (!mustChangePassword) setRoleDialog({ open: true, target: null });
                }}
              />
            ) : null}
            {canManageUsers ? (
              <PrimaryButton
                icon={<RoundPersonAddAlt1 />}
                text="Create user"
                disabled={mustChangePassword}
                onClick={() => {
                  if (!mustChangePassword) setUserDialog({ open: true, target: null });
                }}
              />
            ) : null}
          </>
        }
      >
        {mustChangePassword ? (
          <ForcedPasswordChange changePassword={changePassword} onChanged={() => void refreshPrincipal()} />
        ) : (
          <>
            <div className="grid w-full grid-cols-4 items-start gap-3 mobile:grid-cols-2">
              <StatCard icon={<RoundPeople />} label="Users" value={canViewUsers ? String(users.length) : "—"} />
              <StatCard icon={<RoundLabel />} label="Roles" value={canViewRoles ? String(roles.length) : "—"} />
              <StatCard icon={<RoundPeople />} label="Active now" value={canViewUsers ? String(activeUsers) : "—"} />
              <StatCard icon={<RoundServerX1 />} label="Agent" value={info ? `v${info.agentVersion}` : "—"} />
            </div>

            {loadError ? (
              <div className="w-full rounded-xl border border-solid border-danger/40 bg-danger-panel px-4 py-3 font-['Inter'] text-[13px] text-[#fca5a5]">
                {loadError}
              </div>
            ) : null}

            <div className="flex w-full items-start gap-5 mobile:flex-col">
              <div className="flex min-w-[0px] grow shrink-0 basis-0 flex-col items-start gap-6 mobile:min-w-0 mobile:flex-none">
                {canViewUsers ? (
                  <SectionCard
                    title="Users"
                    description={`${users.length} user${users.length === 1 ? "" : "s"} can sign in to this Agent.`}
                    headerAction={
                      <div className="flex h-8 w-56 flex-none items-center gap-2 rounded-[8px] border border-solid border-stroke-strong bg-app px-3 focus-within:border-brand mobile:w-full">
                        <RoundSearch className="text-[14px] text-[#7a828e]" />
                        <input
                          className="min-w-0 grow bg-transparent font-['Inter'] text-[13px] text-[#ffffff] outline-none placeholder:text-[#7a828e]"
                          placeholder="Search users"
                          value={userSearch}
                          type="search"
                          onChange={(event) => setUserSearch(event.target.value)}
                        />
                      </div>
                    }
                  >
                    <div className="flex w-full items-center gap-3 border-b border-solid border-stroke bg-card px-4 py-2">
                      <span className="min-w-0 grow font-['Inter'] text-[12px] font-[600] text-[#9ca3af]">User</span>
                      <span className="w-28 flex-none font-['Inter'] text-[12px] font-[600] text-[#9ca3af]">Sessions</span>
                      <span className="w-28 flex-none font-['Inter'] text-[12px] font-[600] text-[#9ca3af]">Last active</span>
                      <span className="w-36 flex-none text-right font-['Inter'] text-[12px] font-[600] text-[#9ca3af]">
                        Actions
                      </span>
                    </div>
                    {loading && users.length === 0 ? (
                      <div className="flex w-full justify-center py-8">
                        <Loader className="text-[22px] text-[#22c55e]" />
                      </div>
                    ) : filteredUsers.length === 0 ? (
                      <div className="flex w-full px-4 py-6 font-['Inter'] text-[13px] text-[#7a828e]">
                        {users.length === 0 ? "No users yet. Create one to let someone sign in without the master key." : "No users match that search."}
                      </div>
                    ) : (
                      filteredUsers.map((user) => {
                        const isSelf = principal?.user?.id === user.id;
                        const userRoles = user.roleIds.map((id) => roleById.get(id)).filter((r): r is Role => Boolean(r));
                        return (
                          <div
                            key={user.id}
                            className="flex w-full flex items-center gap-3 border-b border-solid border-stroke px-4 py-3 last:border-b-0 hover:bg-card"
                          >
                            <div className="flex min-w-0 grow gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-['Inter'] text-[14px] font-[600] text-[#ffffff]">{user.username}</span>
                                {isSelf ? <Badge label="You" variant="green" /> : null}
                                {user.disabled ? <Badge label="Disabled" variant="red" /> : null}
                                {user.mustChangePassword ? <Badge label="Must change password" variant="amber" /> : null}
                              </div>
                              <div className="items-center gap-1.5">
                                {userRoles.length === 0 ? (
                                null
                                ) : (
                                  userRoles.map((role) => (
                                    <Badge
                                      key={role.id}
                                      label={role.name}
                                      icon={role.id === "administrator" ? <RoundStarFilled /> : undefined}
                                      variant={roleVariant[role.color] ?? "gray"}
                                    />
                                  ))
                                )}
                              </div>
                            </div>
                            <span className="w-28 flex-none font-['Inter'] text-[12px] text-[#7a828e]">
                              {user.activeSessions ? (user.activeSessions + (user.activeSessions === 1 ? " session" : " sessions")) : "Never"}
                            </span>
                            <span className="w-28 flex-none font-['Inter'] text-[12px] text-[#7a828e]">
                              {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}
                            </span>
                            <div className="flex w-36 flex-none flex-wrap items-center justify-end gap-1.5">
                              {canManageUsers ? (
                                <IconButton
                                  color="gray"
                                  icon={<RoundModeEditOutline></RoundModeEditOutline>}
                                  tooltip="Edit user"
                                  onClick={() => setUserDialog({ open: true, target: user })}
                                ></IconButton>
                              ) : null}
                              {canManageUsers ? (
                                <IconButton
                                  color="gray"
                                  icon={<RoundLock></RoundLock>}
                                  tooltip="Reset password"
                                  onClick={() => setResetDialog({ open: true, target: user })}
                                ></IconButton>
                              ) : null}
                              {canRevokeSessions && user.activeSessions > 0 && !isSelf ? (
                                <IconButton
                                  title="Revoke sessions"
                                  color="gray-dangerous"
                                  icon={<RoundLogOut></RoundLogOut>}
                                  onClick={() => {
                                    if (!clients) return;
                                    ask({
                                      title: `Sign ${user.username} out everywhere?`,
                                      description: `This revokes ${user.activeSessions} active session${user.activeSessions === 1 ? "" : "s"}.`,
                                      confirmText: "Revoke sessions",
                                      confirmColor: "red",
                                      onConfirm: async () => {
                                        const res = await clients.users.revokeUserSessions({ id: user.id });
                                        notify.success(`Revoked ${res.revoked} session${res.revoked === 1 ? "" : "s"}`);
                                        await refresh();
                                      },
                                    });
                                  }}
                                >
                                </IconButton>
                              ) : null}
                              {canManageUsers && !isSelf ? (
                                <IconButton
                                  color="red"
                                  icon={<RoundDelete></RoundDelete>}
                                  title="Delete user"
                                  onClick={() => {
                                    if (!clients) return;
                                    ask({
                                      title: `Delete ${user.username}?`,
                                      description: "This permanently deletes the user and signs them out everywhere. It can't be undone.",
                                      tone: "danger",
                                      confirmText: "Delete user",
                                      confirmColor: "red",
                                      typeToConfirm: { phrase: user.username },
                                      onConfirm: async () => {
                                        await clients.users.deleteUser({ id: user.id });
                                        notify.success(`Deleted ${user.username}`);
                                        await refresh();
                                      },
                                    });
                                  }}
                                >
                                </IconButton>
                              ) : null}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </SectionCard>
                ) : null}

                {canViewRoles ? (
                  <SectionCard
                    title="Roles"
                    description={`Roles decide which of the ${catalogCount} permissions a user has. Users keep the union of all their roles.`}
                  >
                    {loading && roles.length === 0 ? (
                      <div className="flex w-full justify-center py-8">
                        <Loader className="text-[22px] text-[#22c55e]" />
                      </div>
                    ) : roles.length === 0 ? (
                      <div className="flex w-full px-4 py-6 font-['Inter'] text-[13px] text-[#7a828e]">No roles found.</div>
                    ) : (
                      roles.map((role, index) => {
                        const userCount = users.filter((u) => u.roleIds.includes(role.id)).length;
                        const isAdmin = role.permissions.includes("administrator");
                        const permCount = isAdmin ? catalogCount : role.permissions.length;
                        return (
                          <SettingRow
                            key={role.id}
                            title={role.name}
                            description={`${userCount} user${userCount === 1 ? "" : "s"} · ${permCount} of ${catalogCount} permissions${role.builtIn ? " · can't be edited" : ""}`}
                            badge={
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  label={role.name}
                                  icon={role.id === "administrator" ? <RoundStarFilled /> : <RoundAdminPanelSettings />}
                                  variant={roleVariant[role.color] ?? "gray"}
                                />
                                {role.builtIn ? <Badge label="Locked" icon={<RoundLock />} variant="gray" /> : null}
                              </div>
                            }
                            control={
                              role.builtIn ? undefined : canManageRoles ? (
                                <>
                                  <IconButton
                                    title="Edit role"
                                    icon={<RoundModeEditOutline></RoundModeEditOutline>}
                                    color="gray"
                                    onClick={() => setRoleDialog({ open: true, target: role })}
                                  >
                                  </IconButton>
                                  <IconButton
                                    color="red"
                                    icon={<RoundDelete></RoundDelete>}
                                    title="Delete role"
                                    onClick={() => {
                                      if (!clients) return;
                                      ask({
                                        title: `Delete ${role.name}?`,
                                        description: `${userCount} user${userCount === 1 ? " has" : "s have"} this role. It will be removed from them.`,
                                        tone: "danger",
                                        confirmText: "Delete role",
                                        confirmColor: "red",
                                        typeToConfirm: { phrase: role.name },
                                        onConfirm: async () => {
                                          await clients.roles.deleteRole({ id: role.id });
                                          notify.success(`Deleted ${role.name}`);
                                          await refresh();
                                        },
                                      });
                                    }}
                                  >
                                  </IconButton>
                                </>
                              ) : undefined
                            }
                            divider={index < roles.length - 1}
                          />
                        );
                      })
                    )}
                  </SectionCard>
                ) : null}
              </div>

              <div className="flex w-[360px] flex-none flex-col items-start gap-6 mobile:w-full mobile:flex-none">
                <SectionCard
                  title="Account"
                  description={isMaster ? "Connected with the permanent master key." : "Signed in with a user account."}
                  headerAction={
                    <StatusPill
                      variant={connected ? "connected" : "connecting"}
                      size="sm"
                      label={connected ? "Connected" : "Reconnecting…"}
                    />
                  }
                >
                  {isMaster ? (
                    <div className="flex w-full flex-col gap-3 px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Badge label="Master key" icon={<RoundStarFilled />} variant="amber" />
                        <Badge label="Administrator" variant="amber" />
                      </div>
                      <span className="font-['Inter'] text-[13px] leading-[19px] text-[#aeb4bd]">
                        TINKER_TOKEN grants every permission and can't be locked out. Create users below, or sign in as one to test their permissions.
                      </span>
                      <div className="flex h-px w-full bg-skeleton" />
                      <span className="font-['Inter'] text-[13px] font-[600] text-[#e5e7eb]">Sign in as a user</span>
                      <div className="flex flex-col gap-1.5">
                        <Label>Username</Label>
                        <input
                          className={blockInputClass}
                          value={loginUsername}
                          autoComplete="username"
                          onChange={(event) => setLoginUsername(event.target.value)}
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label>Password</Label>
                        <input
                          className={blockInputClass}
                          type="password"
                          value={loginPassword}
                          autoComplete="current-password"
                          onChange={(event) => setLoginPassword(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") void submitLogin();
                          }}
                        />
                      </div>
                      <ErrorText message={loginError} />
                      <PrimaryButton
                        icon={<RoundLogIn />}
                        text={loginBusy ? "Signing in…" : "Sign in as user"}
                        disabled={loginBusy}
                        onClick={() => void submitLogin()}
                      />
                      <span className="font-['Inter'] text-[12px] text-[#7a828e]">
                        Your master key stays saved so you can switch back at any time.
                      </span>
                    </div>
                  ) : (
                    <div className="flex w-full flex-col gap-3 px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Badge label={principal?.user?.username || "User"} variant="green" />
                        {(principal?.roles ?? []).map((role) => (
                          <Badge key={role.id} label={role.name} variant={roleVariant[role.color] ?? "gray"} />
                        ))}
                      </div>
                      <span className="font-['Inter'] text-[13px] leading-[19px] text-[#aeb4bd]">
                        {principal?.master
                          ? "Master key"
                          : `${principal?.permissions.length ?? 0} of ${catalogCount} permissions`}
                        {principal?.user?.lastLoginAt ? ` · signed in ${formatDate(principal.user.lastLoginAt)}` : ""}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <PrimaryButton icon={<RoundLock />} text="Change password" color="gray" size="sm" onClick={() => setPasswordDialog(true)} />
                        {connection?.masterToken ? (
                          <PrimaryButton
                            icon={<RoundStarFilled />}
                            text="Use master key"
                            color="gray"
                            size="sm"
                            onClick={() => void onSwitchToMaster()}
                          />
                        ) : null}
                        <PrimaryButton icon={<RoundLogOut />} text="Sign out" color="red" size="sm" onClick={() => void onLogout()} />
                      </div>
                    </div>
                  )}
                </SectionCard>

                <SectionCard title="User sessions" description="How long signed-in users stay signed in.">
                  <div className="flex w-full flex-col gap-3 px-5 py-4">
                    <div className="flex flex-col gap-1.5">
                      <Label>Session expiry</Label>
                      <select
                        className={blockInputClass}
                        value={expiryDraft}
                        disabled={!canManageSessions || settingsBusy}
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setExpiryDraft(next);
                          void saveExpiry(next);
                        }}
                      >
                        {EXPIRY_OPTIONS.some((option) => option.seconds === expiryDraft) ? null : (
                          <option value={expiryDraft}>{expiryDraft} seconds</option>
                        )}
                        {EXPIRY_OPTIONS.map((option) => (
                          <option key={option.seconds} value={option.seconds}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span className="font-['Inter'] text-[12px] leading-[17px] text-[#7a828e]">
                      {expirySeconds === 0
                        ? "Sessions stay signed in until the user signs out, changes their password, or an admin revokes them. They survive Agent restarts."
                        : `Sessions expire ${EXPIRY_OPTIONS.find((o) => o.seconds === expirySeconds)?.label.toLowerCase() ?? `${expirySeconds} seconds`} after sign-in. They survive Agent restarts until then.`}
                    </span>
                    {!canManageSessions ? (
                      <span className="font-['Inter'] text-[12px] text-[#7a828e]">
                        You need the Manage users permission to change this setting.
                      </span>
                    ) : null}
                    {canRevokeSessions ? (
                      <PrimaryButton
                        icon={<RoundLogOut />}
                        text="Sign out all users"
                        color="gray-dangerous"
                        size="sm"
                        onClick={() => {
                          if (!clients) return;
                          ask({
                            title: "Sign out every user?",
                            description: "This revokes all user sessions. The master key is not affected.",
                            tone: "danger",
                            confirmText: "Sign out everyone",
                            confirmColor: "red",
                            onConfirm: async () => {
                              const res = await clients.auth.revokeAllSessions({});
                              notify.success(`Signed out ${res.revoked} session${res.revoked === 1 ? "" : "s"}`);
                              await refresh();
                            },
                          });
                        }}
                      />
                    ) : null}
                  </div>
                </SectionCard>

                <SectionCard title="Live cursors" description="Pointers from other users on the same selected server.">
                  <div className="flex w-full flex-col gap-3 px-5 py-4">
                    <CheckboxRow
                      checked={liveCursorsEnabled}
                      disabled={!canManageSessions || settingsBusy}
                      onChange={(enabled) => void saveLiveCursors(enabled)}
                      label="Show live cursors"
                      description="Relays cursor positions through this Agent. Applies to everyone connected to this Agent."
                    />
                    <span className="font-['Inter'] text-[12px] leading-[17px] text-[#7a828e]">
                      Each user sees pointers from other users on the same Agent and selected server. Users can also hide them locally from the Connection tab.
                    </span>
                    {!canManageSessions ? (
                      <span className="font-['Inter'] text-[12px] text-[#7a828e]">
                        You need the Manage users permission to change this setting.
                      </span>
                    ) : null}
                  </div>
                </SectionCard>

                <SectionCard title="Agent" description="">
                  <div className="flex w-full flex-col gap-2.5 px-5 py-4">
                    <div className="flex w-full items-center justify-between gap-3">
                      <span className="font-['Inter'] text-[13px] text-[#9ca3af]">Address</span>
                      <span className="font-['Inter'] text-[13px] font-[500] text-[#e5e7eb]">
                        {connection ? `${connection.address}:${connection.port}` : "—"}
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between gap-3">
                      <span className="font-['Inter'] text-[13px] text-[#9ca3af]">Version</span>
                      <span className="font-['Inter'] text-[13px] font-[500] text-[#e5e7eb]">
                        {info ? `v${info.agentVersion}` : "—"}
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between gap-3">
                      <span className="font-['Inter'] text-[13px] text-[#9ca3af]">Connection</span>
                      <span className="font-['Inter'] text-[13px] font-[500] text-[#e5e7eb]">
                        {connection ? connectionKind(connection.address) : "—"}
                      </span>
                    </div>
                  </div>
                </SectionCard>
              </div>
            </div>
          </>
        )}
      </PageShell>

      {prompt}

      <UserDialog
        open={userDialog.open}
        target={userDialog.target}
        roles={roles}
        totalPermissions={catalogCount}
        onClose={() => setUserDialog({ open: false, target: null })}
        createUser={async (input) => {
          if (!clients) throw new Error("Not connected to an Agent.");
          await clients.users.createUser(input);
          await refresh();
        }}
        updateUser={async (input) => {
          if (!clients) throw new Error("Not connected to an Agent.");
          await clients.users.updateUser(input);
          if (principal?.user?.id === input.id) await refreshPrincipal();
          await refresh();
        }}
      />
      <ResetPasswordDialog
        open={resetDialog.open}
        target={resetDialog.target}
        onClose={() => setResetDialog({ open: false, target: null })}
        onReset={async (id, password, mustChange) => {
          if (!clients) throw new Error("Not connected to an Agent.");
          await clients.users.resetPassword({ id, newPassword: password, mustChangePassword: mustChange });
          await refresh();
        }}
      />
      <RoleDialog
        open={roleDialog.open}
        target={roleDialog.target}
        permissions={permissions}
        onClose={() => setRoleDialog({ open: false, target: null })}
        onCreate={async (input) => {
          if (!clients) throw new Error("Not connected to an Agent.");
          await clients.roles.createRole(input);
          await refresh();
        }}
        onUpdate={async (input) => {
          if (!clients) throw new Error("Not connected to an Agent.");
          await clients.roles.updateRole(input);
          await refreshPrincipal();
          await refresh();
        }}
      />
      <ChangePasswordDialog
        open={passwordDialog}
        onClose={() => setPasswordDialog(false)}
        changePassword={changePassword}
      />
    </div>
  );
}

export default Tinker;
