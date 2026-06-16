import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { clearOrganizerSession } from "@/services/api";
import { buildOrganizerAuthUrl, clearRedirectGuard } from "@/lib/organizerAuth";
import {
  changeOrganizerEmail,
  changeOrganizerPassword,
  deleteOrganizerAccount,
  exportOrganizerData,
  fetchOrganizerAccount,
  fetchOrganizerSessions,
  logoutOrganizerSession,
  removeOrganizerLogo,
  revokeOrganizerSession,
  revokeOtherOrganizerSessions,
  disableTwoFactor,
  regenerateBackupCodes,
  updateOrganizerAccount,
  uploadOrganizerLogo,
  type OrganizerAccount,
  type OrganizerSession,
  type TwoFactorMethod,
} from "@/services/organizerApi";
import { PageHeader, RefreshControl, ErrorState, SectionIcon } from "@/components/vendor/VendorKit";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { TwoFactorSetup } from "@/components/vendor/TwoFactorSetup";
import { fmtDate, fmtTimeAgo } from "@/lib/format";
import { downloadWorkbook, type SheetSpec } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Camera,
  Trash2,
  Shield,
  Mail,
  Monitor,
  Smartphone,
  FileDown,
  Scale,
  TriangleAlert,
  LogOut,
  UserCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";

const MAX_LOGO_BYTES = 8 * 1024 * 1024;
const TERMS_URL = "https://tazaker.co/terms";
const PRIVACY_URL = "https://tazaker.co/privacy";
const MIN_PASSWORD_LENGTH = 6;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------------- Data export (Excel workbook) ---------------- */

/** "organizationName" → "Organization Name", "logo_url" → "Logo Url". */
function prettyKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

/** Cell-ready value: numbers/strings pass through, booleans → Yes/No, objects → JSON. */
function cellValue(value: unknown): string | number {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return JSON.stringify(value);
}

/** A single object → a two-column Field/Value sheet. */
function kvRows(obj: Record<string, unknown>): unknown[][] {
  return [["Field", "Value"], ...Object.entries(obj).map(([k, v]) => [prettyKey(k), cellValue(v)])];
}

/** An array of objects → a header row (union of keys) + one row each. */
function tableRows(items: Record<string, unknown>[]): unknown[][] {
  const keys: string[] = [];
  for (const item of items) for (const k of Object.keys(item)) if (!keys.includes(k)) keys.push(k);
  return [keys.map(prettyKey), ...items.map((item) => keys.map((k) => cellValue(item[k])))];
}

/**
 * Turn the /account/export payload into one Excel tab per data category so the
 * organizer's whole account — profile, every settings section, and activity —
 * lands in a single, readable workbook.
 */
function organizerDataToSheets(data: Record<string, unknown>): SheetSpec[] {
  const sheets: SheetSpec[] = [];
  const org = (data.organization ?? data.profile) as Record<string, unknown> | null | undefined;
  const meta = { exportedAt: data.exportedAt };

  if (org && typeof org === "object") {
    const { socials, ...rest } = org;
    sheets.push({ name: "Profile", rows: kvRows({ ...meta, ...rest }) });
    if (socials && typeof socials === "object") {
      sheets.push({ name: "Socials", rows: kvRows(socials as Record<string, unknown>) });
    }
  } else {
    sheets.push({ name: "Export", rows: kvRows(meta) });
  }

  if (data.notifications && typeof data.notifications === "object") {
    sheets.push({ name: "Notifications", rows: kvRows(data.notifications as Record<string, unknown>) });
  }

  const tables: [string, string][] = [
    ["venues", "Venues"],
    ["team", "Team"],
    ["events", "Events"],
    ["orders", "Orders"],
    ["audit", "Audit log"],
  ];
  for (const [key, name] of tables) {
    const arr = data[key];
    if (Array.isArray(arr) && arr.length > 0) {
      sheets.push({ name, rows: tableRows(arr as Record<string, unknown>[]) });
    }
  }
  return sheets;
}

/** Pulse skeleton standing in for an account card on first load (never disabled-empty inputs). */
function SectionSkeleton({ fieldRows = 2 }: { fieldRows?: number }) {
  return (
    <div className="glass-card rounded-xl p-6 space-y-4" aria-hidden>
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-[#F6F6D6]/10 animate-pulse" />
        <div className="h-5 w-40 rounded-md bg-[#F6F6D6]/10 animate-pulse" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: fieldRows }).map((_, i) => (
          <div key={i} className="h-14 rounded-lg bg-[#F6F6D6]/[0.06] animate-pulse" />
        ))}
      </div>
    </div>
  );
}

/** "Unsaved changes" / "Saved Xs ago" status next to a Save button. */
function SaveStatus({ dirty, savedAt }: { dirty: boolean; savedAt: string | null }) {
  if (dirty) {
    return (
      <p className="text-xs text-amber-400/90 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden />
        Unsaved changes
      </p>
    );
  }
  if (savedAt) return <p className="text-xs text-[#A9A983]">Saved {fmtTimeAgo(savedAt)}</p>;
  return null;
}

/** Password input with a show/hide visibility toggle + inline helper/error text. */
function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
  success,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  error?: string | null;
  success?: string | null;
  hint?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={cn("pr-11 h-11 sm:h-10", error && "border-destructive/60 focus-visible:ring-destructive/40")}
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow((s) => !s)}
          className="absolute right-1 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#6E6E54] hover:text-[#E8E8C4]"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error ? (
        <p className="text-xs text-destructive mt-1">{error}</p>
      ) : success ? (
        <p className="text-xs text-success mt-1 flex items-center gap-1">
          <Check className="h-3 w-3" /> {success}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#A9A983] mt-1">{hint}</p>
      ) : null}
    </div>
  );
}

export default function VendorAccount() {
  const { toast } = useToast();
  const { me, refresh } = useOrganizer();
  const fileRef = useRef<HTMLInputElement>(null);

  const [account, setAccount] = useState<OrganizerAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountRefreshing, setAccountRefreshing] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountUpdatedAt, setAccountUpdatedAt] = useState<Date | null>(null);

  const [displayName, setDisplayName] = useState("");
  /** Baseline from the last load/save — dirty-state compares against this. */
  const [savedName, setSavedName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedAt, setProfileSavedAt] = useState<string | null>(null);

  /** Staged profile-picture changes — previewed in the box, committed on Save. */
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [logoRemoved, setLogoRemoved] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState<TwoFactorMethod | null>(null);
  const [twoFactorEmail, setTwoFactorEmail] = useState<string | null>(null);
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [disable2faOpen, setDisable2faOpen] = useState(false);
  const [passwordChangedAt, setPasswordChangedAt] = useState<string | null>(null);
  const [backupCodesRemaining, setBackupCodesRemaining] = useState(0);
  const [regenCodes, setRegenCodes] = useState<string[]>([]);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);
  const [regenCopied, setRegenCopied] = useState(false);

  const [pwOpen, setPwOpen] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });

  const [emailOpen, setEmailOpen] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailForm, setEmailForm] = useState({ password: "", newEmail: "" });

  const [sessions, setSessions] = useState<OrganizerSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsRefreshing, setSessionsRefreshing] = useState(false);
  const [sessionsFailed, setSessionsFailed] = useState(false);
  const [sessionsUpdatedAt, setSessionsUpdatedAt] = useState<Date | null>(null);
  const [sessionBusy, setSessionBusy] = useState<string | null>(null);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const isRoot = account?.isRoot ?? me?.user.isRoot ?? false;
  const logoUrl = account?.logoUrl ?? me?.org.logoUrl ?? null;
  /** What the avatar shows right now: a staged preview/removal wins over the saved URL. */
  const effectiveLogoUrl = logoRemoved ? null : logoPreview ?? logoUrl;
  const publicProfileUrl = account?.publicProfileUrl ?? me?.org.publicProfileUrl ?? null;
  const initial = (displayName || account?.email || me?.user.email || "O").charAt(0).toUpperCase();
  // Permanent deletion is owner-only (root-gated on the server). Confirm by typing the org name.
  const deleteTarget = account?.organizationName || "";
  const deleteMatches = deleteConfirm.trim().toLowerCase() === deleteTarget.trim().toLowerCase() && deleteTarget !== "";

  /* ---------------- Dirty-state (profile) ---------------- */

  const nameValid = displayName.trim().length > 0;
  const nameDirty = account !== null && displayName !== savedName;
  const logoDirty = pendingLogoFile !== null || logoRemoved;
  const profileDirty = nameDirty || logoDirty;
  const nameDirtyRef = useRef(false);
  useEffect(() => {
    nameDirtyRef.current = nameDirty;
  }, [nameDirty]);

  /* Keep "Saved Xs ago" live (bucketed by fmtTimeAgo — never ticks like a clock). */
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!profileSavedAt) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, [profileSavedAt]);

  /* Release the object URL behind a staged photo preview when it's replaced or unmounted. */
  useEffect(() => {
    if (!logoPreview) return;
    return () => URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  /* ---------------- Loading ---------------- */

  const loadAccount = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setAccountRefreshing(true);
      else {
        setAccountLoading(true);
        setAccountError(null);
      }
      try {
        const a = await fetchOrganizerAccount();
        setAccount(a);
        setTwoFactorEnabled(a.security.twoFactorEnabled);
        setTwoFactorMethod(a.security.twoFactorMethod);
        setTwoFactorEmail(a.security.twoFactorEmail);
        setPasswordChangedAt(a.security.passwordChangedAt);
        setBackupCodesRemaining(a.security.backupCodesRemaining ?? 0);
        setSavedName(a.displayName);
        // Don't clobber an in-progress edit on a background refresh.
        if (!(isRefresh && nameDirtyRef.current)) setDisplayName(a.displayName);
        setAccountUpdatedAt(new Date());
        setAccountError(null);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to load account";
        if (isRefresh) toast({ title: "Could not refresh account", description: msg, variant: "destructive" });
        else setAccountError(msg);
      } finally {
        setAccountLoading(false);
        setAccountRefreshing(false);
      }
    },
    [toast]
  );

  /* Sessions are a secondary fetch — soft-fail so the page never breaks because of them. */
  const loadSessions = useCallback(async (isRefresh = false) => {
    if (isRefresh) setSessionsRefreshing(true);
    else setSessionsLoading(true);
    try {
      const list = await fetchOrganizerSessions();
      setSessions(list);
      setSessionsFailed(false);
      setSessionsUpdatedAt(new Date());
    } catch {
      setSessionsFailed((failed) => (isRefresh ? failed : true));
    } finally {
      setSessionsLoading(false);
      setSessionsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
    void loadSessions();
  }, [loadAccount, loadSessions]);

  const anyRefreshing = accountRefreshing || sessionsRefreshing;
  const lastUpdated = useMemo(() => {
    const dates = [accountUpdatedAt, sessionsUpdatedAt].filter((d): d is Date => d != null);
    if (dates.length === 0) return null;
    return dates.sort((a, b) => b.getTime() - a.getTime())[0];
  }, [accountUpdatedAt, sessionsUpdatedAt]);

  const refreshAll = () => {
    void loadAccount(true);
    void loadSessions(true);
  };

  /* ---------------- Profile picture (staged until Save) ---------------- */

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // let the same file be picked again after a remove
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Choose an image file", variant: "destructive" });
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast({ title: "Image must be under 8 MB", variant: "destructive" });
      return;
    }
    // Preview locally; the upload itself waits for "Save profile".
    setLogoPreview(URL.createObjectURL(file));
    setPendingLogoFile(file);
    setLogoRemoved(false);
  };

  /* Staged removal — reversible until Save, so it needs no confirmation. */
  const stageRemoveLogo = () => {
    setLogoPreview(null);
    setPendingLogoFile(null);
    setLogoRemoved(true);
  };

  /* ---------------- Identity ---------------- */

  const handleSaveProfile = async () => {
    const trimmed = displayName.trim();
    if (!profileDirty || !nameValid) return;
    setProfileSaving(true);
    try {
      // Save the name FIRST: it is the most likely to fail (validation/server), and doing
      // it before the photo means a name failure never leaves the logo already changed
      // server-side. Commit it to local state immediately so a later photo failure can't
      // roll the name back — the still-staged photo keeps the form dirty for a retry.
      if (nameDirty) {
        await updateOrganizerAccount({ displayName: trimmed });
        setAccount((a) => (a ? { ...a, displayName: trimmed } : a));
        setDisplayName(trimmed);
        setSavedName(trimmed);
      }

      // Then commit the staged photo — the picked image uploads only now.
      let nextLogoUrl = logoUrl;
      if (pendingLogoFile) {
        const { url } = await uploadOrganizerLogo(pendingLogoFile);
        nextLogoUrl = url;
        localStorage.setItem("organizerLogo", url);
      } else if (logoRemoved) {
        await removeOrganizerLogo();
        nextLogoUrl = null;
        localStorage.removeItem("organizerLogo");
      }

      setAccount((a) => (a ? { ...a, logoUrl: nextLogoUrl } : a));
      setLogoPreview(null);
      setPendingLogoFile(null);
      setLogoRemoved(false);
      setProfileSavedAt(new Date().toISOString());
      toast({ title: "Profile saved" });
      void refresh();
    } catch (e) {
      toast({ title: "Could not save profile", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setProfileSaving(false);
    }
  };

  /* Inline email validation — submit stays disabled until everything checks out. */
  const newEmailTrimmed = emailForm.newEmail.trim();
  const emailFormatOk = EMAIL_RE.test(newEmailTrimmed);
  const emailSameAsCurrent =
    emailFormatOk && account !== null && newEmailTrimmed.toLowerCase() === account.email.toLowerCase();
  const emailError =
    newEmailTrimmed === ""
      ? null
      : !emailFormatOk
        ? "Enter a valid email address."
        : emailSameAsCurrent
          ? "This is already your sign-in email."
          : null;
  const emailFormValid = emailForm.password !== "" && emailFormatOk && !emailSameAsCurrent;

  const closeEmailDialog = (open: boolean) => {
    if (emailBusy) return;
    setEmailOpen(open);
    if (!open) setEmailForm({ password: "", newEmail: "" });
  };

  const handleChangeEmail = async () => {
    if (!emailFormValid) return;
    setEmailBusy(true);
    try {
      const { email } = await changeOrganizerEmail({ currentPassword: emailForm.password, newEmail: newEmailTrimmed });
      setAccount((a) => (a ? { ...a, email } : a));
      localStorage.setItem("organizerEmail", email);
      setEmailOpen(false);
      setEmailForm({ password: "", newEmail: "" });
      toast({ title: "Email updated" });
      void refresh();
    } catch (e) {
      toast({ title: "Could not change email", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setEmailBusy(false);
    }
  };

  /* ---------------- Security ---------------- */

  /* Inline password validation — submit stays disabled until everything checks out. */
  const pwLengthOk = pwForm.next.length >= MIN_PASSWORD_LENGTH;
  const pwLengthError = pwForm.next !== "" && !pwLengthOk ? `At least ${MIN_PASSWORD_LENGTH} characters.` : null;
  const pwMatch = pwForm.confirm !== "" && pwForm.confirm === pwForm.next;
  const pwMatchError = pwForm.confirm !== "" && !pwMatch ? "Passwords do not match." : null;
  const pwFormValid = pwForm.current !== "" && pwLengthOk && pwMatch;

  const closePwDialog = (open: boolean) => {
    if (pwBusy) return;
    setPwOpen(open);
    if (!open) setPwForm({ current: "", next: "", confirm: "" });
  };

  const handleChangePassword = async () => {
    if (!pwFormValid) return;
    setPwBusy(true);
    try {
      await changeOrganizerPassword({ currentPassword: pwForm.current, newPassword: pwForm.next });
      setPasswordChangedAt(new Date().toISOString());
      setPwOpen(false);
      setPwForm({ current: "", next: "", confirm: "" });
      toast({ title: "Password changed" });
    } catch (e) {
      toast({ title: "Could not change password", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setPwBusy(false);
    }
  };

  /* Disabling clears the method server-side; no code needed (session proves identity). */
  const disable2fa = async () => {
    const prev = { enabled: twoFactorEnabled, method: twoFactorMethod, email: twoFactorEmail };
    setTwoFactorEnabled(false); // optimistic
    setTwoFactorMethod(null);
    setTwoFactorEmail(null);
    setTwoFaBusy(true);
    try {
      await disableTwoFactor();
      toast({ title: "Two-factor disabled" });
    } catch (e) {
      setTwoFactorEnabled(prev.enabled); // revert
      setTwoFactorMethod(prev.method);
      setTwoFactorEmail(prev.email);
      toast({ title: "Could not update 2FA", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setTwoFaBusy(false);
    }
  };

  /* Regenerate recovery codes — invalidates the old set and shows the new one once. */
  const regenerateCodes = async () => {
    setRegenBusy(true);
    try {
      const res = await regenerateBackupCodes();
      setRegenCodes(res.codes);
      setBackupCodesRemaining(res.backupCodesRemaining);
      setRegenOpen(true);
    } catch (e) {
      toast({ title: "Could not regenerate codes", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setRegenBusy(false);
    }
  };

  const copyRegenCodes = async () => {
    if (!regenCodes.length) return;
    try {
      await navigator.clipboard.writeText(regenCodes.join("\n"));
      setRegenCopied(true);
      setTimeout(() => setRegenCopied(false), 1500);
    } catch {
      /* clipboard blocked — codes are visible to copy manually */
    }
  };

  /* Enabling is a verified flow (the wizard); disabling just confirms. The switch
     only reflects `twoFactorEnabled`, so it won't appear on until setup succeeds. */
  const handle2faChange = (checked: boolean) => {
    if (checked) {
      setSetupOpen(true);
      return;
    }
    setDisable2faOpen(true);
  };

  /* ---------------- Sessions ---------------- */

  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) =>
          Number(b.current) - Number(a.current) ||
          new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
      ),
    [sessions]
  );
  const otherSessionCount = sessions.filter((s) => !s.current).length;

  const handleRevokeSession = async (id: string) => {
    setSessionBusy(id);
    try {
      await revokeOrganizerSession(id);
      setSessions((list) => list.filter((s) => s.id !== id));
      toast({ title: "Device signed out" });
    } catch (e) {
      toast({ title: "Could not sign out device", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setSessionBusy(null);
    }
  };

  const handleRevokeOthers = async () => {
    setSessionBusy("others");
    try {
      const { revoked } = await revokeOtherOrganizerSessions();
      setSessions((list) => list.filter((s) => s.current));
      setRevokeOthersOpen(false);
      toast({ title: revoked ? `Signed out ${revoked} other device${revoked === 1 ? "" : "s"}` : "No other devices" });
    } catch (e) {
      toast({ title: "Could not sign out devices", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setSessionBusy(null);
    }
  };

  /* ---------------- Data & danger zone ---------------- */

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await exportOrganizerData();
      downloadWorkbook(`tazaker-organizer-data-${new Date().toISOString().slice(0, 10)}`, organizerDataToSheets(data));
      toast({ title: "Your data export has downloaded" });
    } catch (e) {
      toast({ title: "Could not export data", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logoutOrganizerSession().catch(() => {});
      clearOrganizerSession();
      localStorage.removeItem("organizerLogo");
      clearRedirectGuard();
      window.location.assign(buildOrganizerAuthUrl());
    } finally {
      setSigningOut(false);
    }
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    try {
      await deleteOrganizerAccount({ confirmName: deleteConfirm.trim() });
      clearOrganizerSession();
      localStorage.removeItem("organizerLogo");
      clearRedirectGuard();
      window.location.assign(buildOrganizerAuthUrl());
    } catch (e) {
      toast({ title: "Could not delete account", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
      setDeleteBusy(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-4xl">
      {/* Header */}
      <div className="space-y-2">
        <Link to="/vendor/settings" className="inline-flex items-center gap-1 text-sm text-[#A9A983] hover:text-[#F6F6D6]">
          <ArrowLeft className="h-4 w-4" /> Panel settings
        </Link>
        <PageHeader
          title="Account settings"
          subtitle="Your profile, sign-in security, devices and data"
          actions={<RefreshControl refreshing={anyRefreshing} onRefresh={refreshAll} lastUpdated={lastUpdated} />}
        />
      </div>

      {accountLoading ? (
        <>
          {/* Skeleton sections on first load — never disabled-empty inputs. */}
          <SectionSkeleton fieldRows={3} />
          <SectionSkeleton fieldRows={2} />
        </>
      ) : accountError && account === null ? (
        <div className="glass-card rounded-xl">
          <ErrorState message={accountError} onRetry={() => void loadAccount()} />
        </div>
      ) : (
        <>
          {/* Profile picture + identity */}
          <div className={cn("glass-card rounded-xl p-6 space-y-5", accountRefreshing && "opacity-60")}>
            <div className="flex items-center gap-3 mb-1">
              <SectionIcon icon={UserCircle} />
              <h2 className="text-lg font-semibold">Profile</h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {effectiveLogoUrl ? (
                <img src={effectiveLogoUrl} alt="Your organizer avatar" className="h-20 w-20 rounded-full object-cover border border-[#E8E8C4]/20" />
              ) : (
                <div className="h-20 w-20 rounded-full bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] flex items-center justify-center text-[#13130D] text-2xl font-semibold shadow-md">
                  {initial}
                </div>
              )}
              <div className="space-y-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} aria-hidden tabIndex={-1} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 sm:h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
                    onClick={() => fileRef.current?.click()}
                    disabled={profileSaving}
                  >
                    <Camera className="h-4 w-4 mr-2" /> {effectiveLogoUrl ? "Change photo" : "Upload photo"}
                  </Button>
                  {effectiveLogoUrl && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-11 sm:h-9 text-[#A9A983] hover:text-destructive"
                      onClick={stageRemoveLogo}
                      disabled={profileSaving}
                    >
                      <Trash2 className="h-4 w-4 mr-2" /> Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-[#A9A983]">JPG, PNG, WEBP or GIF up to 8 MB. Changes apply when you save. Shown across the panel and on your public page.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="displayName">Display name</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={cn("h-11 sm:h-10", !nameValid && "border-destructive/60 focus-visible:ring-destructive/40")}
                />
                {!nameValid && <p className="text-xs text-destructive mt-1">Display name is required.</p>}
              </div>
              <div>
                <Label htmlFor="acc-email">Email</Label>
                <div className="flex gap-2">
                  <Input id="acc-email" type="email" value={account?.email || ""} readOnly disabled className="flex-1 h-11 sm:h-10" />
                  <Button
                    variant="outline"
                    aria-label="Change email"
                    className="h-11 sm:h-10 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A] shrink-0"
                    onClick={() => setEmailOpen(true)}
                  >
                    <Mail className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Change</span>
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {account && (
                <Badge variant="secondary" className="bg-muted text-muted-foreground">
                  {isRoot ? "Root owner" : account.role}
                </Badge>
              )}
              {account?.memberSince && <span className="text-xs text-[#A9A983]">Member since {fmtDate(account.memberSince)}</span>}
              {publicProfileUrl && (
                <a href={publicProfileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80">
                  View public profile <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Button
                onClick={handleSaveProfile}
                disabled={profileSaving || !profileDirty || !nameValid}
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
              >
                {profileSaving ? "Saving..." : "Save profile"}
              </Button>
              <SaveStatus dirty={profileDirty} savedAt={profileSavedAt} />
            </div>
          </div>

          {/* Security */}
          <div className={cn("glass-card rounded-xl p-6 space-y-4", accountRefreshing && "opacity-60")}>
            <div className="flex items-center gap-3 mb-2">
              <SectionIcon icon={Shield} />
              <h2 className="text-lg font-semibold">Security</h2>
            </div>

            <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
              <div className="min-w-0">
                <p className="font-medium text-sm">Password</p>
                <p className="text-xs text-[#A9A983]">
                  {passwordChangedAt ? `Last changed ${fmtDate(passwordChangedAt)}` : "Never changed"}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-11 sm:h-9 shrink-0 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
                onClick={() => setPwOpen(true)}
              >
                Change password
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
              <div className="min-w-0">
                <p className="font-medium text-sm">Two-Factor Authentication</p>
                <p className="text-xs text-[#A9A983]">
                  {twoFactorEnabled
                    ? twoFactorMethod === "email"
                      ? `On · code emailed to ${twoFactorEmail ?? "your address"}`
                      : "On · authenticator app"
                    : "Require a code at sign-in — an authenticator app or email"}
                </p>
              </div>
              <Switch
                checked={twoFactorEnabled}
                disabled={twoFaBusy}
                aria-label="Two-factor authentication"
                onCheckedChange={handle2faChange}
              />
            </div>

            {twoFactorEnabled && (
              <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
                <div className="min-w-0">
                  <p className="font-medium text-sm">Recovery codes</p>
                  <p className="text-xs text-[#A9A983]">
                    {backupCodesRemaining > 0
                      ? `${backupCodesRemaining} one-time code${backupCodesRemaining === 1 ? "" : "s"} left for signing in if you lose your second factor`
                      : "No recovery codes left — regenerate a new set"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 sm:h-9 shrink-0 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
                  disabled={regenBusy}
                  onClick={() => setRegenConfirmOpen(true)}
                >
                  {regenBusy ? "Generating…" : "Regenerate"}
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Active sessions */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-3 min-w-0">
            <SectionIcon icon={Monitor} />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">Active devices</h2>
              {!sessionsLoading && !sessionsFailed && (
                <p className="text-xs text-[#A9A983]">
                  {sessions.length} active device{sessions.length === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-11 sm:h-9 shrink-0 text-[#A9A983] hover:text-[#F6F6D6]"
            onClick={() => setRevokeOthersOpen(true)}
            disabled={sessionBusy === "others" || otherSessionCount === 0}
          >
            Sign out other devices
          </Button>
        </div>

        {sessionsLoading ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-14 rounded-lg bg-[#F6F6D6]/[0.06] animate-pulse" />
            ))}
          </div>
        ) : sessionsFailed && sessions.length === 0 ? (
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
            <p className="text-sm text-[#A9A983]">Couldn't load your devices.</p>
            <Button
              variant="outline"
              size="sm"
              className="h-11 sm:h-9 shrink-0 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
              onClick={() => void loadSessions()}
            >
              Retry
            </Button>
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-[#A9A983]">No active devices.</p>
        ) : (
          <div className={cn("space-y-2", sessionsRefreshing && "opacity-60")}>
            {sortedSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
                <div className="flex items-center gap-3 min-w-0">
                  {s.current ? <Monitor className="h-4 w-4 text-[#A9A983] shrink-0" /> : <Smartphone className="h-4 w-4 text-[#A9A983] shrink-0" />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium flex items-center gap-2">
                      Session {s.id.slice(0, 8)}
                      {s.current && (
                        <Badge variant="secondary" className="bg-primary/15 text-primary text-[10px]">
                          This device
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-[#A9A983]">
                      {s.createdAt ? `Started ${fmtTimeAgo(s.createdAt)}` : "Active"}
                      {s.expiresAt ? ` · expires ${fmtDate(s.expiresAt)}` : ""}
                    </p>
                  </div>
                </div>
                {!s.current && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 sm:h-9 text-[#A9A983] hover:text-destructive shrink-0"
                    onClick={() => handleRevokeSession(s.id)}
                    disabled={sessionBusy === s.id}
                  >
                    {sessionBusy === s.id ? "Signing out…" : "Sign out"}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="pt-1">
          <Button
            variant="outline"
            size="sm"
            className="h-11 sm:h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <LogOut className="h-4 w-4 mr-2" /> {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>

      {/* Data & legal */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={Scale} />
          <h2 className="text-lg font-semibold">Data &amp; privacy</h2>
        </div>

        <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-[#F6F6D6]/10 bg-black/20">
          <div className="min-w-0">
            <p className="font-medium text-sm">Download my data</p>
            <p className="text-xs text-[#A9A983]">Export your organization profile, settings, events and activity as an Excel workbook.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-11 sm:h-9 shrink-0 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
            onClick={handleExport}
            disabled={exporting}
          >
            <FileDown className="h-4 w-4 mr-2" /> {exporting ? "Preparing…" : "Export"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <a href={TERMS_URL} target="_blank" rel="noreferrer" className="text-primary hover:text-primary/80 underline underline-offset-2">
            Terms of Service
          </a>
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer" className="text-primary hover:text-primary/80 underline underline-offset-2">
            Privacy Policy
          </a>
        </div>
      </div>

      {/* Danger zone — owner only. Permanent deletion is root-gated on the server; team members never see it. */}
      {isRoot && (
      <div className="glass-card rounded-xl p-6 space-y-4 border border-destructive/30">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={TriangleAlert} tone="danger" />
          <h2 className="text-lg font-semibold text-destructive">Danger zone</h2>
        </div>

        <p className="text-sm text-[#A9A983]">
          Deleting permanently removes your organization, its team, events and public listings. This cannot be undone.
        </p>

        <Button
          variant="outline"
          size="sm"
          className="h-11 sm:h-9 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => {
            setDeleteConfirm("");
            setDeleteOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4 mr-2" /> Delete account
        </Button>
      </div>
      )}

      {/* Change password dialog */}
      <ResponsiveModal
        open={pwOpen}
        onOpenChange={closePwDialog}
        title="Change password"
        description={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
        dismissible={!pwBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={pwBusy} onClick={() => closePwDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleChangePassword}
              disabled={pwBusy || !pwFormValid}
              className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
            >
              {pwBusy ? "Saving…" : "Change password"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 py-1">
          <PasswordField
            id="pw-current"
            label="Current password"
            value={pwForm.current}
            autoComplete="current-password"
            onChange={(v) => setPwForm((f) => ({ ...f, current: v }))}
          />
          <PasswordField
            id="pw-next"
            label="New password"
            value={pwForm.next}
            autoComplete="new-password"
            onChange={(v) => setPwForm((f) => ({ ...f, next: v }))}
            error={pwLengthError}
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          />
          <PasswordField
            id="pw-confirm"
            label="Confirm new password"
            value={pwForm.confirm}
            autoComplete="new-password"
            onChange={(v) => setPwForm((f) => ({ ...f, confirm: v }))}
            error={pwMatchError}
            success={pwMatch ? "Passwords match." : null}
          />
        </div>
      </ResponsiveModal>

      {/* Change email dialog */}
      <ResponsiveModal
        open={emailOpen}
        onOpenChange={closeEmailDialog}
        title="Change email"
        description="Confirm your password to update your sign-in email."
        dismissible={!emailBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={emailBusy} onClick={() => closeEmailDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleChangeEmail}
              disabled={emailBusy || !emailFormValid}
              className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
            >
              {emailBusy ? "Saving…" : "Update email"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 py-1">
          <PasswordField
            id="email-pw"
            label="Current password"
            value={emailForm.password}
            autoComplete="current-password"
            onChange={(v) => setEmailForm((f) => ({ ...f, password: v }))}
          />
          <div>
            <Label htmlFor="email-new">New email</Label>
            <Input
              id="email-new"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={emailForm.newEmail}
              onChange={(e) => setEmailForm((f) => ({ ...f, newEmail: e.target.value }))}
              className={cn("h-11 sm:h-10", emailError && "border-destructive/60 focus-visible:ring-destructive/40")}
            />
            {emailError ? (
              <p className="text-xs text-destructive mt-1">{emailError}</p>
            ) : account ? (
              <p className="text-xs text-[#A9A983] mt-1">Currently {account.email}</p>
            ) : null}
          </div>
        </div>
      </ResponsiveModal>

      {/* Regenerate confirmation — old codes are invalidated the moment this runs. */}
      <ResponsiveConfirm
        open={regenConfirmOpen}
        onOpenChange={(open) => {
          if (!regenBusy) setRegenConfirmOpen(open);
        }}
        title="Regenerate recovery codes?"
        description="Your current recovery codes stop working immediately and a new set is shown once. Save the new codes somewhere safe."
        confirmLabel="Regenerate"
        busyLabel="Generating…"
        destructive
        busy={regenBusy}
        onConfirm={() => {
          setRegenConfirmOpen(false);
          void regenerateCodes();
        }}
      />

      {/* Newly regenerated recovery codes — shown exactly once, so closing is gated to an
          explicit action (non-dismissible) to avoid losing them to a stray backdrop tap. */}
      <ResponsiveModal
        open={regenOpen}
        onOpenChange={setRegenOpen}
        dismissible={false}
        title="Your new recovery codes"
        description="Save these now — the old codes no longer work and these won't be shown again."
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" onClick={copyRegenCodes}>
              {regenCopied ? <Check className="h-4 w-4 mr-1.5 text-success" /> : null}
              {regenCopied ? "Copied" : "Copy codes"}
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={() => setRegenOpen(false)}>
              Done
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-[#E8E8C4]/15 bg-black/30 p-3">
          {regenCodes.map((c) => (
            <code key={c} className="text-center text-sm tracking-wider text-[#F6F6D6] tabular-nums">{c}</code>
          ))}
        </div>
      </ResponsiveModal>

      {/* Two-factor setup wizard — enabling goes through verified enrollment. */}
      <TwoFactorSetup
        open={setupOpen}
        accountEmail={account?.email ?? ""}
        onOpenChange={setSetupOpen}
        onEnabled={({ method, email }) => {
          setTwoFactorEnabled(true);
          setTwoFactorMethod(method);
          setTwoFactorEmail(email);
          void loadAccount(true); // pull the masked method/email straight from the server
        }}
      />

      {/* Disable 2FA confirmation */}
      <ResponsiveConfirm
        open={disable2faOpen}
        onOpenChange={(open) => {
          if (!twoFaBusy) setDisable2faOpen(open);
        }}
        title="Disable two-factor authentication?"
        description="Your account will rely on your password alone. You can re-enable 2FA at any time."
        confirmLabel="Disable 2FA"
        cancelLabel="Keep it on"
        destructive
        busy={twoFaBusy}
        onConfirm={() => {
          setDisable2faOpen(false);
          void disable2fa();
        }}
      />

      {/* Sign out other devices confirmation */}
      <ResponsiveConfirm
        open={revokeOthersOpen}
        onOpenChange={(open) => {
          if (sessionBusy !== "others") setRevokeOthersOpen(open);
        }}
        title="Sign out other devices?"
        description={`${otherSessionCount} other device${otherSessionCount === 1 ? "" : "s"} will be signed out immediately. This device stays signed in.`}
        confirmLabel="Sign out others"
        busyLabel="Signing out…"
        destructive
        busy={sessionBusy === "others"}
        onConfirm={handleRevokeOthers}
      />

      {/* Delete account confirmation (typed match required) */}
      <ResponsiveModal
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!deleteBusy) setDeleteOpen(open);
        }}
        title="Delete organization?"
        description={
          <>
            This action is permanent and cannot be undone. Type{" "}
            <span className="font-semibold text-[#F6F6D6]">{deleteTarget || "—"}</span> to confirm.
          </>
        }
        dismissible={!deleteBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={deleteBusy} onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={deleteBusy || !deleteMatches}
              className="h-11 sm:h-10 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
              onClick={() => void handleDelete()}
            >
              {deleteBusy ? "Deleting…" : "Delete permanently"}
            </Button>
          </>
        }
      >
        <div className="py-1">
          <Label htmlFor="delete-confirm" className="sr-only">
            Organization name
          </Label>
          <Input
            id="delete-confirm"
            value={deleteConfirm}
            autoComplete="off"
            placeholder={deleteTarget}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            className="h-11 sm:h-10"
          />
        </div>
      </ResponsiveModal>
    </div>
  );
}
