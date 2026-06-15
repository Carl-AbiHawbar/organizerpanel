import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { ResponsiveModal } from "@/components/vendor/ResponsiveModal";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  resendTwoFactorEmail,
  startTwoFactorEnrollment,
  verifyTwoFactorEnrollment,
  type TwoFactorMethod,
  type TwoFactorStart,
} from "@/services/organizerApi";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
} from "lucide-react";

type Step = "method" | "totp" | "email-dest" | "email-code" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const errMsg = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
/** Space the base32 secret into groups of 4 for readable manual entry. */
const groupSecret = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

function MethodCard({
  active,
  onClick,
  icon: Icon,
  title,
  desc,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Smartphone;
  title: string;
  desc: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "w-full text-left flex items-start gap-3 rounded-xl border p-4 transition-colors",
        active
          ? "border-primary/60 bg-primary/10"
          : "border-[#E8E8C4]/12 bg-black/25 hover:border-[#E8E8C4]/25 hover:bg-black/10"
      )}
    >
      <div className={cn("p-2 rounded-lg shrink-0", active ? "bg-primary/20" : "bg-[#F6F6D6]/5")}>
        <Icon className={cn("h-5 w-5", active ? "text-primary" : "text-[#A9A983]")} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-sm text-[#F6F6D6]">{title}</p>
          {badge && (
            <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">{badge}</span>
          )}
        </div>
        <p className="text-xs text-[#A9A983] mt-0.5">{desc}</p>
      </div>
      <span
        className={cn(
          "ml-auto mt-1 h-4 w-4 shrink-0 rounded-full border-2",
          active ? "border-primary bg-primary" : "border-[#E8E8C4]/30"
        )}
        aria-hidden
      />
    </button>
  );
}

/** Codes are shown here only because no mail server is wired up in this build. */
function DevCodeCallout({ code }: { code: string }) {
  return (
    <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3">
      <p className="text-xs text-amber-300/90 flex items-center gap-1.5">
        <TriangleAlert className="h-3.5 w-3.5 shrink-0" /> No email server is configured, so the code is shown here:
      </p>
      <p className="mt-1.5 text-center text-2xl font-bold tracking-[0.3em] text-[#F6F6D6]">{code}</p>
    </div>
  );
}

interface TwoFactorSetupProps {
  open: boolean;
  accountEmail: string;
  onOpenChange: (open: boolean) => void;
  onEnabled: (result: { method: TwoFactorMethod; email: string | null }) => void;
}

/**
 * Verified 2FA enrollment wizard. You cannot flip 2FA on without proving the
 * second factor: authenticator-app users scan a QR and enter a live TOTP code;
 * email users receive (or, with no mail server, are shown) a code to confirm.
 */
export function TwoFactorSetup({ open, accountEmail, onOpenChange, onEnabled }: TwoFactorSetupProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("method");
  const [method, setMethod] = useState<TwoFactorMethod>("totp");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<TwoFactorStart | null>(null);
  const [code, setCode] = useState("");
  const [destEmail, setDestEmail] = useState(accountEmail);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [doneMethod, setDoneMethod] = useState<TwoFactorMethod>("totp");
  const [doneEmail, setDoneEmail] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [codesCopied, setCodesCopied] = useState(false);

  /* Fresh start each time the wizard opens. */
  useEffect(() => {
    if (!open) return;
    setStep("method");
    setMethod("totp");
    setBusy(false);
    setError(null);
    setChallenge(null);
    setCode("");
    setDestEmail(accountEmail);
    setDevCode(null);
    setQr(null);
    setCopied(false);
    setBackupCodes([]);
    setCodesCopied(false);
  }, [open, accountEmail]);

  /* Render the otpauth URI to a QR the authenticator app can scan. */
  useEffect(() => {
    if (challenge?.method !== "totp" || !challenge.otpauthUri) return;
    let alive = true;
    QRCode.toDataURL(challenge.otpauthUri, { margin: 1, width: 220, color: { dark: "#13130D", light: "#F6F6D6" } })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [challenge]);

  const startTotp = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await startTwoFactorEnrollment({ method: "totp" });
      setChallenge(res);
      setCode("");
      setStep("totp");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const sendEmailCode = async () => {
    const dest = destEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(dest)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await startTwoFactorEnrollment({ method: "email", email: dest });
      setChallenge(res);
      setDevCode(res.devCode ?? null);
      setCode("");
      setStep("email-code");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value?: string) => {
    if (busy) return;
    const entered = (value ?? code).trim();
    if (!challenge || entered.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyTwoFactorEnrollment({ challengeId: challenge.challengeId, code: entered });
      setDoneMethod(res.twoFactorMethod);
      setDoneEmail(res.twoFactorEmail);
      setBackupCodes(res.backupCodes ?? []);
      setStep("done");
    } catch (e) {
      setError(errMsg(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const res = await resendTwoFactorEmail(challenge.challengeId);
      setDevCode(res.devCode ?? null);
      setCode("");
      toast({ title: "New code sent" });
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const copySecret = async () => {
    if (!challenge?.secret) return;
    try {
      await navigator.clipboard.writeText(challenge.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the key is visible to type manually */
    }
  };

  const copyCodes = async () => {
    if (!backupCodes.length) return;
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCodesCopied(true);
      setTimeout(() => setCodesCopied(false), 1500);
    } catch {
      /* clipboard blocked — codes are visible to copy manually */
    }
  };

  const downloadCodes = () => {
    if (!backupCodes.length) return;
    const blob = new Blob(
      [`Tazaker recovery codes — keep these safe.\nEach can be used once if you lose access to your second factor.\n\n${backupCodes.join("\n")}\n`],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tazaker-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const finish = () => {
    onEnabled({ method: doneMethod, email: doneEmail });
    onOpenChange(false);
  };

  const titles: Record<Step, string> = {
    method: "Set up two-factor authentication",
    totp: "Scan with your authenticator app",
    "email-dest": "Verify by email",
    "email-code": "Enter your email code",
    done: "Two-factor is on",
  };

  const otp = (
    <InputOTP
      maxLength={6}
      value={code}
      disabled={busy}
      onChange={(v) => {
        setCode(v);
        setError(null);
      }}
      onComplete={(v) => void verify(v)}
      containerClassName="justify-center"
    >
      <InputOTPGroup>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <InputOTPSlot key={i} index={i} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );

  const footer = (() => {
    if (step === "method") {
      return (
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
            disabled={busy}
            onClick={() => (method === "totp" ? void startTotp() : setStep("email-dest"))}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
          </Button>
        </>
      );
    }
    if (step === "totp") {
      return (
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={() => setStep("method")}>
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
          </Button>
          <Button
            className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
            disabled={busy || code.length !== 6}
            onClick={() => void verify()}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & turn on"}
          </Button>
        </>
      );
    }
    if (step === "email-dest") {
      return (
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={() => setStep("method")}>
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
          </Button>
          <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={busy} onClick={() => void sendEmailCode()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send code"}
          </Button>
        </>
      );
    }
    if (step === "email-code") {
      return (
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={() => setStep("email-dest")}>
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
          </Button>
          <Button
            className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
            disabled={busy || code.length !== 6}
            onClick={() => void verify()}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & turn on"}
          </Button>
        </>
      );
    }
    return (
      <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={finish}>
        Done
      </Button>
    );
  })();

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        // On the success step 2FA is already active server-side: any close must sync the
        // parent via onEnabled, and the step is non-dismissible so recovery codes can't be
        // lost to an accidental backdrop/swipe — only the explicit "Done" button closes it.
        if (!o && step === "done") {
          finish();
          return;
        }
        onOpenChange(o);
      }}
      title={titles[step]}
      dismissible={!busy && step !== "done"}
      footer={footer}
    >
      {step === "method" && (
        <div className="space-y-3 py-1">
          <p className="text-sm text-[#A9A983]">Add a second step at sign-in so a stolen password isn't enough.</p>
          <MethodCard
            active={method === "totp"}
            onClick={() => setMethod("totp")}
            icon={Smartphone}
            title="Authenticator app"
            desc="Google Authenticator, Authy, 1Password and similar. Most secure — works offline."
            badge="Recommended"
          />
          <MethodCard
            active={method === "email"}
            onClick={() => setMethod("email")}
            icon={Mail}
            title="Email a code"
            desc="We email a 6-digit code to confirm each sign-in."
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      )}

      {step === "totp" && (
        <div className="space-y-4 py-1">
          <p className="text-sm text-[#A9A983]">
            Scan this with your authenticator app, then enter the 6-digit code it shows.
          </p>
          <div className="flex justify-center">
            <div className="rounded-xl bg-[#F6F6D6] p-3">
              {qr ? (
                <img src={qr} alt="Authenticator QR code" className="h-44 w-44" />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#13130D]" />
                </div>
              )}
            </div>
          </div>
          {challenge?.secret && (
            <div>
              <p className="text-xs text-[#A9A983] mb-1">Can't scan? Enter this key manually:</p>
              <div className="flex items-center gap-2 rounded-lg border border-[#E8E8C4]/15 bg-black/30 p-2">
                <code className="flex-1 text-sm tracking-wider text-[#F6F6D6] break-all">{groupSecret(challenge.secret)}</code>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 shrink-0 text-[#A9A983] hover:text-[#F6F6D6]"
                  onClick={copySecret}
                >
                  {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}
          <div>
            <Label className="mb-2 block text-center">Enter the 6-digit code</Label>
            {otp}
          </div>
          {error && <p className="text-center text-xs text-destructive">{error}</p>}
        </div>
      )}

      {step === "email-dest" && (
        <div className="space-y-3 py-1">
          <Label htmlFor="twofa-email">Where should we send codes?</Label>
          <Input
            id="twofa-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={destEmail}
            onChange={(e) => {
              setDestEmail(e.target.value);
              setError(null);
            }}
            className="h-11 sm:h-10"
          />
          <p className="text-xs text-[#A9A983]">
            We'll email a 6-digit code here to confirm. Use your account email or a different one.
          </p>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      )}

      {step === "email-code" && (
        <div className="space-y-4 py-1">
          <p className="text-sm text-[#A9A983]">
            Enter the 6-digit code we sent to{" "}
            <span className="font-medium text-[#F6F6D6]">{challenge?.emailHint ?? destEmail}</span>.
          </p>
          {devCode && <DevCodeCallout code={devCode} />}
          {otp}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              className="h-9 px-2 text-[#A9A983] hover:text-[#F6F6D6]"
              disabled={busy}
              onClick={() => void resend()}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Resend code
            </Button>
            <button
              type="button"
              className="text-xs text-[#A9A983] underline underline-offset-2 hover:text-[#F6F6D6]"
              disabled={busy}
              onClick={() => setStep("email-dest")}
            >
              Use a different email
            </button>
          </div>
          {error && <p className="text-center text-xs text-destructive">{error}</p>}
        </div>
      )}

      {step === "done" && (
        <div className="space-y-3 py-3 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
            <ShieldCheck className="h-7 w-7 text-success" />
          </div>
          <p className="font-medium text-[#F6F6D6]">Two-factor authentication is on.</p>
          <p className="text-sm text-[#A9A983]">
            {doneMethod === "totp"
              ? "You'll enter a code from your authenticator app each time you sign in."
              : `We'll email a code to ${doneEmail ?? "your address"} each time you sign in.`}
          </p>

          {backupCodes.length > 0 && (
            <div className="mt-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-left">
              <p className="flex items-center gap-1.5 text-xs font-medium text-amber-300/90">
                <KeyRound className="h-3.5 w-3.5 shrink-0" /> Save your recovery codes
              </p>
              <p className="mt-1 text-xs text-[#A9A983]">
                Each works once if you lose your {doneMethod === "totp" ? "authenticator" : "email"}. This is the only time
                they're shown — store them somewhere safe.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border border-[#E8E8C4]/15 bg-black/30 p-2.5">
                {backupCodes.map((c) => (
                  <code key={c} className="text-center text-sm tracking-wider text-[#F6F6D6] tabular-nums">{c}</code>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <Button variant="outline" size="sm" className="h-8" onClick={copyCodes}>
                  {codesCopied ? <Check className="h-4 w-4 mr-1.5 text-success" /> : <Copy className="h-4 w-4 mr-1.5" />}
                  {codesCopied ? "Copied" : "Copy"}
                </Button>
                <Button variant="outline" size="sm" className="h-8" onClick={downloadCodes}>
                  <Download className="h-4 w-4 mr-1.5" /> Download
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </ResponsiveModal>
  );
}
