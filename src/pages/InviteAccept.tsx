/**
 * Public staff-invite acceptance screen (route `/invite/:token`, OUTSIDE the auth guard).
 *
 * A newly-invited door/staff member lands here from the single-use link their organizer
 * sent. They choose their own password on first login — the owner never sees or sets it.
 * On success the backend mints a session (same shape as `/auth/login`) and we drop the
 * staffer straight into the panel. Their permissions decide what they actually see (a
 * door person = check-in only).
 */
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { organizerInviteInfo, organizerAcceptInvite, establishOrganizerSession, type StaffInviteInfo } from "@/services/api";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { ORG_EMBLEM_LOGIN, ORG_EMBLEM_LOGIN_LIGHT } from "@/lib/organizerBrand";

const CREAM = "rgb(var(--tz-f6f6d6))";
const EMBLEM_GLOW = "drop-shadow(0 0 18px rgba(246,246,214,0.18)) drop-shadow(0 2px 4px rgba(0,0,0,0.6))";

export default function InviteAccept() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { toast } = useToast();
  const { t } = useLanguage();
  const emblemSrc = theme === "light" ? ORG_EMBLEM_LOGIN_LIGHT : ORG_EMBLEM_LOGIN;

  const [status, setStatus] = useState<"loading" | "valid" | "invalid">("loading");
  const [info, setInfo] = useState<StaffInviteInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const goDash = useCallback(() => navigate("/vendor/dashboard", { replace: true }), [navigate]);

  // Validate the link up front so we can greet the staffer by org/email and fail fast on
  // an expired/used link instead of after they've typed a password.
  useEffect(() => {
    let alive = true;
    organizerInviteInfo(token)
      .then((res) => { if (alive) { setInfo(res); setStatus("valid"); } })
      .catch(() => { if (alive) setStatus("invalid"); });
    return () => { alive = false; };
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast({ title: t("inviteAccept.toastTooShortTitle"), description: t("inviteAccept.toastTooShortDesc"), variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      toast({ title: t("inviteAccept.toastMismatchTitle"), variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await organizerAcceptInvite(token, password);
      establishOrganizerSession(res);
      toast({ title: t("inviteAccept.toastSuccessTitle"), description: t("inviteAccept.toastSuccessDesc") });
      goDash();
    } catch (err) {
      // A dead link mid-flow (expired/used since we validated) → flip to the invalid state.
      const msg = (err as Error)?.message || t("inviteAccept.toastFailDefault");
      if (/invalid|expired/i.test(msg)) setStatus("invalid");
      toast({ title: t("inviteAccept.toastFailTitle"), description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-tzc-0b0a09 px-4 py-10">
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/10 bg-tzc-161311 p-7 shadow-2xl">
        <div className="flex justify-center mb-3">
          <ThemeToggle className="scale-90 sm:scale-100" />
        </div>
        <div className="text-center mb-6">
          <img src={emblemSrc} alt="Tazaker" className="h-24 sm:h-32 w-auto mx-auto mb-2 object-contain" style={{ filter: EMBLEM_GLOW }} />
          <p className="text-[11px] tracking-[0.18em] uppercase" style={{ color: CREAM }}>{t("inviteAccept.staffAccess")}</p>
          <h1 className="text-xl font-semibold text-white mt-1">{t("inviteAccept.setYourPassword")}</h1>
          {status === "valid" && (
            <p className="text-sm text-zinc-400 mt-1">
              {info?.orgName ? <>{t("inviteAccept.addedToOrgPrefix")} <span className="text-zinc-200 font-medium">{info.orgName}</span>. </> : null}
              {t("inviteAccept.chooseAndFinishPrefix")}{info?.email ? <> <span className="text-zinc-300">{info.email}</span></> : null}.
            </p>
          )}
        </div>

        {status === "loading" && (
          <div className="flex items-center justify-center py-8 text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}

        {status === "invalid" && (
          <div className="text-center py-4">
            <XCircle className="h-10 w-10 mx-auto mb-3 text-red-400" />
            <p className="text-sm text-zinc-300">{t("inviteAccept.linkInvalid")}</p>
            <p className="text-xs text-zinc-500 mt-1">{t("inviteAccept.askForNewLink")}</p>
            <Button type="button" variant="outline" onClick={() => navigate("/login")} className="mt-5 border-white/15 bg-transparent text-white hover:bg-white/5">
              {t("inviteAccept.goToSignIn")}
            </Button>
          </div>
        )}

        {status === "valid" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="inv-pw" className="text-zinc-300">{t("inviteAccept.newPassword")}</Label>
              <div className="relative">
                <Input
                  id="inv-pw"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={t("inviteAccept.atLeast6Chars")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-black/30 border-white/10 text-white pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? t("inviteAccept.hidePassword") : t("inviteAccept.showPassword")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-pw2" className="text-zinc-300">{t("inviteAccept.confirmPassword")}</Label>
              <Input
                id="inv-pw2"
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                placeholder={t("inviteAccept.reenterPassword")}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="bg-black/30 border-white/10 text-white"
              />
              {confirm.length > 0 && confirm === password && (
                <p className="flex items-center gap-1 text-[11px] text-emerald-400"><CheckCircle2 className="h-3 w-3" /> {t("inviteAccept.passwordsMatch")}</p>
              )}
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full font-semibold"
              style={{ backgroundColor: CREAM, color: "rgb(var(--tz-1a1410))" }}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("inviteAccept.setPasswordAndSignIn")}
            </Button>
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-500 pt-1">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-px" style={{ color: CREAM }} />
              {t("inviteAccept.privacyNote")}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
