// org-panel in-app organizer login — the SMALL quick login box shown when someone
// lands on the organizer panel (organizer.tazaker.co) without a session.
// (The storefront's iamanorganizer page uses Elio's big /organizer/auth page instead;
//  both authenticate the SAME organizer users — this is just the panel-side UI.)
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import {
  organizerLogin,
  organizerLogin2fa,
  isTwoFactorChallenge,
  establishOrganizerSession,
} from "@/services/api";
import { consumeSessionFromUrl, createHandoffNonce } from "@/lib/organizerAuth";
import { API_BASE_URL } from "@/config/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/contexts/ThemeContext";
import { ORG_EMBLEM_LOGIN, ORG_EMBLEM_LOGIN_LIGHT } from "@/lib/organizerBrand";

// Routed through the theme var so the cream login CTA/link flips to dark ink on
// the light theme (see theme-vars.generated.css).
const CREAM = "rgb(var(--tz-f6f6d6))";
// Red drop-shadow glow behind the emblem (mirrors .organizer-auth-page .footer-replica-logo-img).
const EMBLEM_GLOW =
  "drop-shadow(7px 4px 6px rgba(170,44,31,0.5)) drop-shadow(3px 8px 9px rgba(170,44,31,0.42)) drop-shadow(8px 8px 15px rgba(170,44,31,0.18))";
// Storefront (Elio) "become an organizer" request page — absolute, different origin.
// SEO fix batch 2026-07-17: tazaker.co is now the canonical apex domain, not stage009.
const BECOME_ORGANIZER_URL = "https://tazaker.co/become-organizer";
// M42: organizer identity (organizer_users, incl. password reset) is owned by Elio — this panel's
// own /auth/login just reads the same shared table directly, but the forgot-password FLOW (token
// mint + email) lives only on Elio's site, so this links out there instead of duplicating it.
const FORGOT_PASSWORD_URL = "https://tazaker.co/forgot-password?role=organizer";

// Desktop-only ambient neon S-curve in the empty space beside the card — minimal,
// soft, slowly pulsing, purely decorative (pointer-events-none, behind the card).
const NEON_CSS = `
@keyframes orgNeonPulse { 0%, 100% { opacity: .92; } 50% { opacity: .58; } }
.org-neon-core {
  filter: drop-shadow(0 0 6px rgba(224,74,47,0.65)) drop-shadow(0 0 16px rgba(224,74,47,0.4));
  animation: orgNeonPulse 6s ease-in-out infinite;
}
.org-neon-core-2 {
  filter: drop-shadow(0 0 5px rgba(224,74,47,0.55)) drop-shadow(0 0 12px rgba(224,74,47,0.3));
  animation: orgNeonPulse 7.5s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) { .org-neon-core, .org-neon-core-2 { animation: none; } }
`;

function NeonLine() {
  return (
    <div className="hidden lg:block pointer-events-none absolute inset-0 z-0" aria-hidden>
      <style>{NEON_CSS}</style>
      <svg className="h-full w-full" viewBox="0 0 1440 900" fill="none" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="orgNeonGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFC58F" />
            <stop offset="45%" stopColor="#E04A2F" />
            <stop offset="100%" stopColor="#9E2618" />
          </linearGradient>
          {/* left line: same palette but the golden tip is at the BOTTOM (vertical, gold at 100%). */}
          <linearGradient id="orgNeonGradLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9E2618" />
            <stop offset="55%" stopColor="#E04A2F" />
            <stop offset="100%" stopColor="#FFC58F" />
          </linearGradient>
          <filter id="orgNeonBlur" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>
        {/* soft wide halo */}
        <path d="M985 415 C 1205 545, 1135 765, 1420 885" stroke="url(#orgNeonGrad)" strokeWidth="14" strokeLinecap="round" opacity="0.16" filter="url(#orgNeonBlur)" />
        {/* crisp neon core */}
        <path d="M985 415 C 1205 545, 1135 765, 1420 885" stroke="url(#orgNeonGrad)" strokeWidth="2.5" strokeLinecap="round" className="org-neon-core" />
        {/* opposite (left) line — smaller + thinner, head reaches the password field, golden tip at the bottom */}
        <path d="M470 495 C 300 620, 330 790, 210 900" stroke="url(#orgNeonGradLeft)" strokeWidth="11" strokeLinecap="round" opacity="0.13" filter="url(#orgNeonBlur)" />
        <path d="M470 495 C 300 620, 330 790, 210 900" stroke="url(#orgNeonGradLeft)" strokeWidth="2" strokeLinecap="round" className="org-neon-core-2" />
      </svg>
    </div>
  );
}

// Decorative metallic screw head — mobile-only, sits in the card's top corners so the
// form reads as if it were bolted onto the background. Purely aesthetic.
function Screw({ className, rotate }: { className: string; rotate: number }) {
  return (
    <span
      aria-hidden
      className={`lg:hidden absolute h-[18px] w-[18px] rounded-full ${className}`}
      style={{
        background: "radial-gradient(circle at 33% 28%, #828282 0%, #474747 45%, #161616 100%)",
        boxShadow:
          "inset 0 1px 1px rgba(255,255,255,0.4), inset 0 -2px 3px rgba(0,0,0,0.65), 0 1px 2px rgba(0,0,0,0.8)",
        border: "1px solid rgba(0,0,0,0.6)",
      }}
    >
      <span
        className="absolute left-1/2 top-1/2"
        style={{
          width: "64%",
          height: 2.5,
          transform: `translate(-50%,-50%) rotate(${rotate}deg)`,
          background: "linear-gradient(90deg, rgba(255,150,110,0.95), rgba(224,74,47,0.92))",
          borderRadius: 2,
          boxShadow: "0 0 3px rgba(224,74,47,0.9), 0 0 7px rgba(224,74,47,0.55)",
        }}
      />
    </span>
  );
}

export default function OrganizerLogin() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { theme } = useTheme();
  const emblemSrc = theme === "light" ? ORG_EMBLEM_LOGIN_LIGHT : ORG_EMBLEM_LOGIN;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<{ challengeId: string; method: string } | null>(null);
  const [code, setCode] = useState("");

  const goDash = useCallback(
    () => navigate("/vendor/dashboard", { replace: true }),
    [navigate],
  );

  // Adopt an OAuth fragment the backend redirected back with (#token=…&organizer_oauth=1).
  useEffect(() => {
    const hash = window.location.hash || "";
    if (hash.includes("organizer_oauth=1") && hash.includes("error=")) {
      const err = new URLSearchParams(hash.replace(/^#/, "")).get("error");
      if (err) {
        toast({
          title: t("orgLogin.loginFailed"),
          description: err,
          variant: "destructive",
        });
      }
    }
    if (consumeSessionFromUrl()) goDash();
  }, [goDash, t, toast]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast({ title: t("orgLogin.missingFields"), variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await organizerLogin(email.trim().toLowerCase(), password);
      if (isTwoFactorChallenge(res)) {
        setChallenge({ challengeId: res.challengeId, method: res.method });
      } else {
        establishOrganizerSession(res);
        toast({ title: t("orgLogin.welcomeBack") });
        goDash();
      }
    } catch (err) {
      toast({
        title: t("orgLogin.loginFailed"),
        description: (err as Error)?.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handle2fa(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setLoading(true);
    try {
      const res = await organizerLogin2fa(challenge.challengeId, code.trim());
      establishOrganizerSession(res);
      goDash();
    } catch (err) {
      toast({
        title: t("orgLogin.codeInvalid"),
        description: (err as Error)?.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  const oauth = (provider: "google" | "apple") => {
    // H12: mint a single-use nonce and send it as `state` on the OAuth-start URL. The backend
    // stashes it (oauth_state cookie) and echoes it back in the return fragment, so
    // consumeSessionFromUrl adopts the session ONLY because THIS browser started the OAuth —
    // same strict state===pending check as the Elio handoff (blocks `#token=` fixation links).
    const nonce = createHandoffNonce();
    const qs = `returnTo=${encodeURIComponent("/vendor/dashboard")}&state=${encodeURIComponent(nonce)}`;
    window.location.href = `${API_BASE_URL}/auth/${provider}/start?${qs}`;
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-tzc-0b0a09 px-4 py-10">
      <NeonLine />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/10 bg-tzc-161311 p-7 shadow-2xl">
        {/* Mobile: two screw heads so the card looks bolted to the background */}
        <Screw className="left-3 top-3" rotate={22} />
        <Screw className="right-3 top-3" rotate={-16} />
        {/* Theme toggle — inside the card, above the emblem; slightly smaller on mobile. */}
        <div className="flex justify-center mb-3">
          <ThemeToggle className="scale-90 sm:scale-100" />
        </div>
        {/* Emblem + heading */}
        <div className="text-center mb-6">
          <img
            src={emblemSrc}
            alt="Tazaker"
            className="h-28 sm:h-40 w-auto mx-auto mb-2 object-contain"
            style={{ filter: EMBLEM_GLOW }}
          />
          <p className="text-[11px] tracking-[0.18em] uppercase" style={{ color: CREAM }}>
            {t("orgLogin.eyebrow")}
          </p>
          <h1 className="text-xl font-semibold text-white mt-1">
            {challenge ? t("orgLogin.twoFaTitle") : t("orgLogin.title")}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {challenge
              ? challenge.method === "email"
                ? t("orgLogin.twoFaEmailHint")
                : t("orgLogin.twoFaAppHint")
              : t("orgLogin.subtitle")}
          </p>
        </div>

        {!challenge ? (
          <>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="org-email" className="text-zinc-300">{t("orgLogin.emailLabel")}</Label>
                <Input
                  id="org-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("orgLogin.emailPlaceholder")}
                  className="bg-black/30 border-white/10 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="org-pw" className="text-zinc-300">{t("orgLogin.passwordLabel")}</Label>
                <div className="relative">
                  <Input
                    id="org-pw"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-black/30 border-white/10 text-white pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t("orgLogin.hidePassword") : t("orgLogin.showPassword")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex justify-end mt-1.5">
                  <a
                    href={FORGOT_PASSWORD_URL}
                    className="text-[11px] font-light text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    {t("orgLogin.forgotPassword")}
                  </a>
                </div>
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full font-semibold"
                style={{ backgroundColor: CREAM, color: "rgb(var(--tz-1a1410))" }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("orgLogin.loginCta")}
              </Button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">{t("orgLogin.orContinueWith")}</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => oauth("google")} className="border-white/15 bg-transparent text-white hover:bg-white/5 gap-2">
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Google
              </Button>
              <Button type="button" variant="outline" onClick={() => oauth("apple")} className="border-white/15 bg-transparent text-white hover:bg-white/5 gap-2">
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                </svg>
                Apple
              </Button>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 text-center">
              <p className="text-xs text-zinc-400">{t("orgLogin.notSignedUp")}</p>
              <a
                href={BECOME_ORGANIZER_URL}
                className="mt-1 inline-block text-sm font-semibold underline underline-offset-4 hover:opacity-90"
                style={{ color: CREAM }}
              >
                {t("orgLogin.requestAccessCta")}
              </a>
              <p className="mt-4 text-[11px] leading-relaxed text-zinc-600">
                {t("orgLogin.footerNote")}
              </p>
            </div>
          </>
        ) : (
          <form onSubmit={handle2fa} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="org-2fa" className="text-zinc-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" style={{ color: CREAM }} />
                {t("orgLogin.codeLabel")}
              </Label>
              <Input
                id="org-2fa"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t("orgLogin.enterCode")}
                className="bg-black/30 border-white/10 text-white tracking-[0.4em] text-center"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full font-semibold" style={{ backgroundColor: CREAM, color: "rgb(var(--tz-1a1410))" }}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("orgLogin.verifyCta")}
            </Button>
            <button
              type="button"
              onClick={() => { setChallenge(null); setCode(""); }}
              className="w-full text-center text-xs text-zinc-400 hover:text-white"
            >
              {t("orgLogin.backToLogin")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
