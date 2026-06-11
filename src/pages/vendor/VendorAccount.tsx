import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { clearOrganizerSession } from "@/services/api";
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
  setTwoFactor,
  updateOrganizerAccount,
  uploadOrganizerLogo,
  type OrganizerAccount,
  type OrganizerSession,
} from "@/services/organizerApi";
import { fmtDate, fmtTimeAgo } from "@/lib/format";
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
} from "lucide-react";

const MAX_LOGO_BYTES = 8 * 1024 * 1024;
const TERMS_URL = "https://tazaker.co/terms";
const PRIVACY_URL = "https://tazaker.co/privacy";

export default function VendorAccount() {
  const { toast } = useToast();
  const { me, refresh } = useOrganizer();
  const fileRef = useRef<HTMLInputElement>(null);

  const [account, setAccount] = useState<OrganizerAccount | null>(null);
  const [pageLoading, setPageLoading] = useState(true);

  const [displayName, setDisplayName] = useState("");
  const [nameSaving, setNameSaving] = useState(false);

  const [logoBusy, setLogoBusy] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [disable2faOpen, setDisable2faOpen] = useState(false);
  const [passwordChangedAt, setPasswordChangedAt] = useState<string | null>(null);

  const [pwOpen, setPwOpen] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });

  const [emailOpen, setEmailOpen] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailForm, setEmailForm] = useState({ password: "", newEmail: "" });

  const [sessions, setSessions] = useState<OrganizerSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionBusy, setSessionBusy] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const isRoot = account?.isRoot ?? me?.user.isRoot ?? false;
  const logoUrl = account?.logoUrl ?? me?.org.logoUrl ?? null;
  const publicProfileUrl = account?.publicProfileUrl ?? me?.org.publicProfileUrl ?? null;
  const initial = (displayName || account?.email || me?.user.email || "O").charAt(0).toUpperCase();
  // Root deletes the whole org (confirm with org name); a member deletes only their own login (confirm with email).
  const deleteTarget = isRoot ? account?.organizationName || "" : account?.email || "";
  const deleteMatches = deleteConfirm.trim().toLowerCase() === deleteTarget.trim().toLowerCase() && deleteTarget !== "";

  const applyAccount = (a: OrganizerAccount) => {
    setAccount(a);
    setDisplayName(a.displayName);
    setTwoFactorEnabled(a.security.twoFactorEnabled);
    setPasswordChangedAt(a.security.passwordChangedAt);
  };

  useEffect(() => {
    fetchOrganizerAccount()
      .then(applyAccount)
      .catch((e) =>
        toast({ title: "Failed to load account", description: e instanceof Error ? e.message : undefined, variant: "destructive" })
      )
      .finally(() => setPageLoading(false));
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSessions = () => {
    setSessionsLoading(true);
    fetchOrganizerSessions()
      .then(setSessions)
      .catch(() => setSessions([]))
      .finally(() => setSessionsLoading(false));
  };

  /* ---------------- Profile picture ---------------- */

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // let the same file be picked again after a remove
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      toast({ title: "Image must be under 8 MB", variant: "destructive" });
      return;
    }
    setLogoBusy(true);
    uploadOrganizerLogo(file)
      .then(({ url }) => {
        setAccount((a) => (a ? { ...a, logoUrl: url } : a));
        localStorage.setItem("organizerLogo", url);
        toast({ title: "Profile picture updated" });
        void refresh();
      })
      .catch((err) => toast({ title: "Could not upload picture", description: err instanceof Error ? err.message : undefined, variant: "destructive" }))
      .finally(() => setLogoBusy(false));
  };

  const handleRemoveLogo = () => {
    setLogoBusy(true);
    removeOrganizerLogo()
      .then(() => {
        setAccount((a) => (a ? { ...a, logoUrl: null } : a));
        localStorage.removeItem("organizerLogo");
        toast({ title: "Profile picture removed" });
        void refresh();
      })
      .catch((err) => toast({ title: "Could not remove picture", description: err instanceof Error ? err.message : undefined, variant: "destructive" }))
      .finally(() => setLogoBusy(false));
  };

  /* ---------------- Identity ---------------- */

  const handleSaveName = async () => {
    if (!displayName.trim()) {
      toast({ title: "Display name is required", variant: "destructive" });
      return;
    }
    setNameSaving(true);
    try {
      await updateOrganizerAccount({ displayName: displayName.trim() });
      setAccount((a) => (a ? { ...a, displayName: displayName.trim() } : a));
      toast({ title: "Display name saved" });
      void refresh();
    } catch (e) {
      toast({ title: "Could not save name", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setNameSaving(false);
    }
  };

  const handleChangeEmail = async () => {
    if (!emailForm.password || !emailForm.newEmail) {
      toast({ title: "Enter your password and a new email", variant: "destructive" });
      return;
    }
    setEmailBusy(true);
    try {
      const { email } = await changeOrganizerEmail({ currentPassword: emailForm.password, newEmail: emailForm.newEmail });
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

  const handleChangePassword = async () => {
    if (pwForm.next.length < 6) {
      toast({ title: "New password must be at least 6 characters", variant: "destructive" });
      return;
    }
    if (pwForm.next !== pwForm.confirm) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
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

  const apply2fa = async (next: boolean) => {
    const prev = twoFactorEnabled;
    setTwoFactorEnabled(next); // optimistic
    setTwoFaBusy(true);
    try {
      await setTwoFactor(next);
      toast({ title: next ? "Two-factor enabled" : "Two-factor disabled" });
    } catch (e) {
      setTwoFactorEnabled(prev); // revert
      toast({ title: "Could not update 2FA", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handle2faChange = (checked: boolean) => {
    if (!checked && twoFactorEnabled) {
      setDisable2faOpen(true); // disabling needs confirmation
      return;
    }
    void apply2fa(checked);
  };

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
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tazaker-organizer-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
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
      window.location.assign("/vendor/dashboard");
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
      window.location.assign("/vendor/dashboard");
    } catch (e) {
      toast({ title: "Could not delete account", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
      setDeleteBusy(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="space-y-1">
        <Link to="/vendor/settings" className="inline-flex items-center gap-1 text-sm text-[#A9A983] hover:text-[#F6F6D6]">
          <ArrowLeft className="h-4 w-4" /> Panel settings
        </Link>
        <h1 className="text-2xl font-heading font-bold">Account settings</h1>
        <p className="text-[#A9A983]">Your profile, sign-in security, devices and data</p>
      </div>

      {/* Profile picture + identity */}
      <div className="glass-card rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 rounded-lg bg-primary/10">
            <UserCircle className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-lg font-semibold">Profile</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {logoUrl ? (
            <img src={logoUrl} alt="Your organizer avatar" className="h-20 w-20 rounded-full object-cover border border-[#E8E8C4]/20" />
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
                className="border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
                onClick={() => fileRef.current?.click()}
                disabled={logoBusy}
              >
                <Camera className="h-4 w-4 mr-2" /> {logoUrl ? "Change photo" : "Upload photo"}
              </Button>
              {logoUrl && (
                <Button variant="ghost" size="sm" className="text-[#A9A983] hover:text-destructive" onClick={handleRemoveLogo} disabled={logoBusy}>
                  <Trash2 className="h-4 w-4 mr-2" /> Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-[#A9A983]">JPG, PNG, WEBP or GIF up to 8 MB. Shown across the panel and on your public page.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="displayName">Display name</Label>
            <Input id="displayName" value={displayName} disabled={pageLoading} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="acc-email">Email</Label>
            <div className="flex gap-2">
              <Input id="acc-email" type="email" value={account?.email || ""} readOnly disabled className="flex-1" />
              <Button
                variant="outline"
                className="border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A] shrink-0"
                onClick={() => setEmailOpen(true)}
                disabled={pageLoading}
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
          <Button onClick={handleSaveName} disabled={nameSaving || pageLoading} className="bg-primary hover:bg-primary/90">
            {nameSaving ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </div>

      {/* Security */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-destructive/10">
            <Shield className="h-5 w-5 text-destructive" />
          </div>
          <h2 className="text-lg font-semibold">Security</h2>
        </div>

        <div className="flex items-center justify-between p-4 rounded-lg bg-background/50">
          <div>
            <p className="font-medium text-sm">Password</p>
            <p className="text-xs text-[#A9A983]">
              {passwordChangedAt ? `Last changed ${fmtDate(passwordChangedAt)}` : "Never changed"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
            onClick={() => setPwOpen(true)}
          >
            Change Password
          </Button>
        </div>

        <div className="flex items-center justify-between p-4 rounded-lg bg-background/50">
          <div>
            <p className="font-medium text-sm">Two-Factor Authentication</p>
            <p className="text-xs text-[#A9A983]">
              {twoFactorEnabled ? "Enabled on your account" : "Add an extra layer of security"}
            </p>
          </div>
          <Switch
            checked={twoFactorEnabled}
            disabled={pageLoading || twoFaBusy}
            aria-label="Two-factor authentication"
            onCheckedChange={handle2faChange}
          />
        </div>
      </div>

      {/* Active sessions */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/10">
              <Monitor className="h-5 w-5 text-accent" />
            </div>
            <h2 className="text-lg font-semibold">Active devices</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-[#A9A983] hover:text-[#F6F6D6]"
            onClick={handleRevokeOthers}
            disabled={sessionBusy === "others" || sessions.filter((s) => !s.current).length === 0}
          >
            Sign out other devices
          </Button>
        </div>

        {sessionsLoading ? (
          <p className="text-sm text-[#A9A983]">Loading devices…</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-[#A9A983]">No active devices.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-background/50">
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
                    className="text-[#A9A983] hover:text-destructive shrink-0"
                    onClick={() => handleRevokeSession(s.id)}
                    disabled={sessionBusy === s.id}
                  >
                    {sessionBusy === s.id ? "…" : "Sign out"}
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
            className="border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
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
          <div className="p-2 rounded-lg bg-success/10">
            <Scale className="h-5 w-5 text-success" />
          </div>
          <h2 className="text-lg font-semibold">Data &amp; privacy</h2>
        </div>

        <div className="flex items-center justify-between p-4 rounded-lg bg-background/50">
          <div>
            <p className="font-medium text-sm">Download my data</p>
            <p className="text-xs text-[#A9A983]">Export your organization profile, events and activity as JSON.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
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

      {/* Danger zone */}
      <div className="glass-card rounded-xl p-6 space-y-4 border border-destructive/30">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-destructive/10">
            <TriangleAlert className="h-5 w-5 text-destructive" />
          </div>
          <h2 className="text-lg font-semibold text-destructive">Danger zone</h2>
        </div>

        <p className="text-sm text-[#A9A983]">
          {isRoot
            ? "Deleting permanently removes your organization, its team, events and public listings. This cannot be undone."
            : "Deleting permanently removes your account and access to this organization. This cannot be undone."}
        </p>

        <Button
          variant="outline"
          size="sm"
          className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => {
            setDeleteConfirm("");
            setDeleteOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4 mr-2" /> Delete account
        </Button>
      </div>

      {/* Change password dialog */}
      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="vendor-panel border-[#E8E8C4]/15 text-[#F6F6D6]">
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
            <DialogDescription className="text-[#A9A983]">Use at least 6 characters.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="pw-current">Current password</Label>
              <Input id="pw-current" type="password" value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pw-next">New password</Label>
              <Input id="pw-next" type="password" value={pwForm.next} onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pw-confirm">Confirm new password</Label>
              <Input id="pw-confirm" type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)} className="border-[#E8E8C4]/25">
              Cancel
            </Button>
            <Button onClick={handleChangePassword} disabled={pwBusy} className="bg-primary hover:bg-primary/90">
              {pwBusy ? "Saving…" : "Change password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change email dialog */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent className="vendor-panel border-[#E8E8C4]/15 text-[#F6F6D6]">
          <DialogHeader>
            <DialogTitle>Change email</DialogTitle>
            <DialogDescription className="text-[#A9A983]">Confirm your password to update your sign-in email.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="email-pw">Current password</Label>
              <Input id="email-pw" type="password" value={emailForm.password} onChange={(e) => setEmailForm({ ...emailForm, password: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="email-new">New email</Label>
              <Input id="email-new" type="email" value={emailForm.newEmail} onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailOpen(false)} className="border-[#E8E8C4]/25">
              Cancel
            </Button>
            <Button onClick={handleChangeEmail} disabled={emailBusy} className="bg-primary hover:bg-primary/90">
              {emailBusy ? "Saving…" : "Update email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disable 2FA confirmation */}
      <AlertDialog open={disable2faOpen} onOpenChange={(open) => { if (!open && !twoFaBusy) setDisable2faOpen(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable two-factor authentication?</AlertDialogTitle>
            <AlertDialogDescription>
              Your account will rely on your password alone. You can re-enable 2FA at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={twoFaBusy}>Keep it on</AlertDialogCancel>
            <AlertDialogAction
              disabled={twoFaBusy}
              onClick={() => {
                setDisable2faOpen(false);
                void apply2fa(false);
              }}
            >
              Disable 2FA
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete account confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={(open) => { if (!open && !deleteBusy) setDeleteOpen(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{isRoot ? "Delete organization?" : "Delete your account?"}</AlertDialogTitle>
            <AlertDialogDescription>
              This action is permanent and cannot be undone. Type{" "}
              <span className="font-semibold text-foreground">{deleteTarget || "—"}</span> to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div>
            <Label htmlFor="delete-confirm" className="sr-only">
              {isRoot ? "Organization name" : "Email"}
            </Label>
            <Input
              id="delete-confirm"
              value={deleteConfirm}
              autoComplete="off"
              placeholder={deleteTarget}
              onChange={(e) => setDeleteConfirm(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy || !deleteMatches}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
            >
              {deleteBusy ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
