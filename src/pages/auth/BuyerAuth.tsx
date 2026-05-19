import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  setBuyerToken,
  setBuyerSessionExpiresAt,
  signupBuyer,
  loginBuyer,
  BUYER_SESSION_STARTED_EVENT,
} from "@/services/api";
import { API_BASE_URL } from "@/config/api";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  type CountryCode,
} from "libphonenumber-js";
import phoneExamples from "libphonenumber-js/examples.mobile.json";

const NAV_FOOTER_BG = "#232323";

type CountryPhoneOption = {
  iso: string;
  name: string;
  dialCode: string;
};

const countryNameIntl =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

const COUNTRY_PHONE_OPTIONS: CountryPhoneOption[] = getCountries()
  .map((iso) => {
    const name = countryNameIntl?.of(iso) || iso;
    return {
      iso,
      name,
      dialCode: `+${getCountryCallingCode(iso)}`,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

/** Dropdown row: `+961 lebanon` (dial + lowercase name, no flag). */
function phoneCountryMenuLine(country: CountryPhoneOption) {
  return `${country.dialCode} ${country.name.toLocaleLowerCase("en")}`;
}

/** Format a partial phone number using libphonenumber's AsYouType for the selected country (e.g. "70123456" → "70 123 456"). */
function formatPhoneAsYouType(value: string, iso: string): string {
  if (!value) return "";
  try {
    return new AsYouType(iso as CountryCode).input(value);
  } catch {
    return value;
  }
}

/** Country-specific placeholder pulled from libphonenumber's mobile examples (e.g. LB → "70 123 456", US → "(201) 555-0123"). */
function getNationalPlaceholder(iso: string): string {
  try {
    const example = getExampleNumber(iso as CountryCode, phoneExamples);
    return example?.formatNational() ?? "";
  } catch {
    return "";
  }
}

/** Red overlay (login/signup toggle) buttons: transparent fill with a layered white halo behind every edge — 3D lift. */
const OVERLAY_TOGGLE_GLOW_CLASS = cn(
  "border-[#e0d4bf] text-white",
  /* Transparent fill so the red overlay panel shows through inside the button (Button variant=outline sets bg-background). */
  "[background-color:transparent] hover:[background-color:transparent]",
  /* No inner gradient — keep the inside flat, all the glow lives in the box-shadow halo behind the button. */
  "[background-image:none] hover:[background-image:none]",
  /* Layered halo: tight bright ring just outside the edge, soft wide diffuse halo further out, and a slight downward lift shadow. */
  "shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_0_10px_1px_rgba(255,255,255,0.22),0_0_24px_5px_rgba(255,255,255,0.10),0_5px_18px_-4px_rgba(255,255,255,0.08)]",
  "hover:shadow-[0_0_0_1px_rgba(255,255,255,0.28),0_0_16px_2px_rgba(255,255,255,0.34),0_0_36px_9px_rgba(255,255,255,0.16),0_7px_24px_-4px_rgba(255,255,255,0.14)]",
  "transition-shadow duration-300 ease-out",
);

function oauthStartPath(path: string, returnTo: string) {
  const base = (API_BASE_URL || "").replace(/\/$/, "");
  const q = `returnTo=${encodeURIComponent(returnTo)}`;
  return `${base}${path}?${q}`;
}

function sanitizeClientReturnTo(s: string | null) {
  if (!s || typeof s !== "string") return "/";
  let t = s;
  try {
    t = decodeURIComponent(s);
  } catch {
    return "/";
  }
  if (!t.startsWith("/") || t.startsWith("//")) return "/";
  return t.slice(0, 512);
}

export default function BuyerAuth() {
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rightPanelActive, setRightPanelActive] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t, dir } = useLanguage();
  const oauthReturnTo = sanitizeClientReturnTo(searchParams.get("returnTo"));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw.includes("buyer_oauth=1")) return;
    const params = new URLSearchParams(raw);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    const err = params.get("error");
    if (err) {
      toast({
        title: "Sign-in failed",
        description: err,
        variant: "destructive",
      });
      return;
    }
    const token = params.get("token");
    const expiresAt = params.get("expiresAt");
    const email = params.get("email");
    const ret = params.get("returnTo");
    if (!token || !expiresAt) {
      toast({ title: "Sign-in incomplete", variant: "destructive" });
      return;
    }
    setBuyerToken(token);
    setBuyerSessionExpiresAt(expiresAt);
    if (email) localStorage.setItem("buyerEmail", email);
    window.dispatchEvent(new Event(BUYER_SESSION_STARTED_EVENT));
    toast({ title: "Welcome!" });
    navigate(sanitizeClientReturnTo(ret));
  }, [navigate, toast]);

  /* On mobile: status bar / selfie-camera area matches nav and footer (#232323) */
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute("content") ?? null;
    meta?.setAttribute("content", NAV_FOOTER_BG);
    return () => {
      if (previous !== null) meta?.setAttribute("content", previous);
      else meta?.setAttribute("content", NAV_FOOTER_BG);
    };
  }, []);

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phoneNumber: "",
    phoneCountry: "LB",
  });
  const selectedPhoneCountry =
    COUNTRY_PHONE_OPTIONS.find((country) => country.iso === signupData.phoneCountry) || COUNTRY_PHONE_OPTIONS[0];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginData.email || !loginData.password) {
      toast({ title: "Missing fields", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    setScanning(true);
    try {
      const { token, email, expiresAt } = await loginBuyer({ email: loginData.email, password: loginData.password });
      setBuyerToken(token);
      setBuyerSessionExpiresAt(expiresAt);
      localStorage.setItem('buyerEmail', email);
      window.dispatchEvent(new Event(BUYER_SESSION_STARTED_EVENT));
      toast({ title: "Welcome back!" });
      navigate(oauthReturnTo);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Login failed";
      toast({ title: message, variant: "destructive" });
    } finally {
      setLoading(false);
      setScanning(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const firstName = signupData.firstName.trim();
    const lastName = signupData.lastName.trim();
    if (!firstName || !lastName || !signupData.email || !signupData.password || !signupData.phoneNumber || !signupData.phoneCountry) {
      toast({ title: "Missing fields", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    if (signupData.password.length < 6) {
      toast({ title: "Password too short", description: "Minimum 6 characters", variant: "destructive" });
      return;
    }
    setLoading(true);
    setScanning(true);
    try {
      const normalizedPhone = signupData.phoneNumber.replace(/[^\d]/g, "");
      const fullPhone = `${selectedPhoneCountry.dialCode}${normalizedPhone}`;
      const { token, email, expiresAt } = await signupBuyer({
        email: signupData.email,
        password: signupData.password,
        firstName,
        lastName,
        phone: fullPhone,
        phoneCountry: signupData.phoneCountry,
      });
      setBuyerToken(token);
      setBuyerSessionExpiresAt(expiresAt);
      localStorage.setItem('buyerEmail', email);
      localStorage.setItem('buyerFirstName', firstName);
      localStorage.setItem('buyerLastName', lastName);
      if (fullPhone) localStorage.setItem('buyerPhone', fullPhone);
      if (signupData.phoneCountry) localStorage.setItem('buyerCountry', signupData.phoneCountry);
      window.dispatchEvent(new Event(BUYER_SESSION_STARTED_EVENT));
      toast({ title: "Account created!" });
      navigate(oauthReturnTo);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Signup failed";
      toast({ title: message, variant: "destructive" });
    } finally {
      setLoading(false);
      setScanning(false);
    }
  };

  /* Signup-only email verification area visibility (mobile + desktop share this). */
  const showSignupEmailVerifyArea = rightPanelActive && signupData.email.trim().length > 0;
  /* Inner mode for the verification area: hint row vs OTP row (slides horizontally). */
  const [signupEmailVerifyMode, setSignupEmailVerifyMode] = useState<"hint" | "otp">("hint");
  /* Reset to hint whenever the user switches away from Signup or edits the email. */
  useEffect(() => {
    setSignupEmailVerifyMode("hint");
  }, [rightPanelActive, signupData.email]);

  return (
    <div className="vendor-auth-page min-h-screen bg-[#0a0a0a]">
      {/* Mobile: fill safe-area (selfie camera space) with same color as nav and footer */}
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="relative z-0 pb-20 pt-24 md:pt-20">
        {/* Mobile: same placement rhythm as explore list pages + a little space under nav */}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/");
          }}
          className={cn(
            "absolute top-[calc(4.25rem+0.5rem)] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4",
            scanning && "pointer-events-none invisible opacity-0"
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        {/* Scanning overlay — fixed, outside hidden wrapper, so it stays visible when scanning */}
        {scanning && (
          <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-xl flex items-center justify-center">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 relative">
                <div className="absolute inset-0 rounded-full border-2 border-primary/30" />
                <div className="absolute inset-0 rounded-full border-t-2 border-primary animate-spin" />
                <div className="absolute inset-2 rounded-full bg-primary/10 flex items-center justify-center">
                  <div className="w-full h-0.5 bg-primary/60 scan-animation" />
                </div>
              </div>
              <p className="text-white font-heading text-[14px] tracking-wider">SCANNING...</p>
              <p className="text-zinc-500 text-[13px] font-light mt-1">Verifying credentials</p>
            </div>
          </div>
        )}

        <div className="container mx-auto px-4 pt-6 md:pt-1">
          {/* Same max-w-6xl + back row as explore pages so the arrow does not jump horizontally */}
          <div
            className={cn(
              "mx-auto max-w-6xl space-y-6 md:space-y-7 transition-opacity duration-300",
              scanning && "pointer-events-none invisible opacity-0"
            )}
          >
            <div className="flex flex-col gap-2 md:gap-3">
              <div
                className={cn(
                  "hidden w-full md:flex",
                  dir === "rtl" ? "justify-end" : "justify-start"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) navigate(-1);
                    else navigate("/");
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>
              <div className="mx-auto w-full max-w-[820px]">
          <div className="text-center mb-8 max-md:mt-6">
            <h1 className="text-2xl font-heading text-white mb-2">{t("auth.accountAccessTitle")}</h1>
            <p className="text-zinc-500 font-light text-[15px]">{t("auth.accountAccessSubtitle")}</p>
          </div>

          {/* Desktop: sliding panel + overlay — hidden while scanning so only scanning overlay shows */}
          <div className="hidden md:block relative">
            {/* Tiny invisible "light source" elements pinned at each rounded corner of the slider wrapper.
                Their layered box-shadow radiates outward, glowing from behind the red panel's curve.
                Only the corners on the panel's exposed side fade in (matches the slider direction). */}
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute -top-px -right-px h-2 w-2 rounded-full transition-opacity duration-500 ease-out",
                "shadow-[0_0_14px_3px_rgba(255,255,255,0.32),0_0_28px_8px_rgba(255,255,255,0.16),0_0_52px_18px_rgba(255,255,255,0.07)]",
                rightPanelActive ? "opacity-0" : "opacity-100",
              )}
            />
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute -bottom-px -right-px h-2 w-2 rounded-full transition-opacity duration-500 ease-out",
                "shadow-[0_0_14px_3px_rgba(255,255,255,0.32),0_0_28px_8px_rgba(255,255,255,0.16),0_0_52px_18px_rgba(255,255,255,0.07)]",
                rightPanelActive ? "opacity-0" : "opacity-100",
              )}
            />
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute -top-px -left-px h-2 w-2 rounded-full transition-opacity duration-500 ease-out",
                "shadow-[0_0_14px_3px_rgba(255,255,255,0.32),0_0_28px_8px_rgba(255,255,255,0.16),0_0_52px_18px_rgba(255,255,255,0.07)]",
                rightPanelActive ? "opacity-100" : "opacity-0",
              )}
            />
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute -bottom-px -left-px h-2 w-2 rounded-full transition-opacity duration-500 ease-out",
                "shadow-[0_0_14px_3px_rgba(255,255,255,0.32),0_0_28px_8px_rgba(255,255,255,0.16),0_0_52px_18px_rgba(255,255,255,0.07)]",
                rightPanelActive ? "opacity-100" : "opacity-0",
              )}
            />
            <div className="rounded-2xl overflow-hidden" dir="ltr">
            <div className={cn("vendor-auth-slider", rightPanelActive && "right-panel-active")}>
            {/* Sign-in panel (left) */}
            <div className="auth-form-container auth-sign-in-container flex items-center justify-center px-6 sm:px-10">
              <form onSubmit={handleLogin} className="w-full max-w-[260px] space-y-4 text-center">
                <h2 className="text-xl font-heading text-white mb-4">{t("auth.loginTitle")}</h2>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.emailLabel")}</Label>
                  <Input name="email" type="email" placeholder="Enter your email address" value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1" required />
                </div>
                <div className={cn("relative text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.passwordLabel")}</Label>
                  <div className="relative mt-1">
                    <Input name="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={loginData.password}
                      onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 pr-10 focus:border-primary/50" required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className={cn("mt-1.5 flex", dir === "rtl" ? "justify-start" : "justify-end")}>
                    <Link to="/forgot-password" className="text-[11px] font-light text-zinc-500 hover:text-zinc-300 transition-colors">
                      Forgot password?
                    </Link>
                  </div>
                </div>
                <Button
                  type="submit"
                  variant="ghost"
                  className="vendor-auth-form-btn-glow--start w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11"
                  disabled={loading}
                >
                  {loading ? t("auth.loginLoading") : t("auth.loginCta")}
                </Button>
              </form>
            </div>

            {/* Sign-up panel (right, slides in) — email, phone (country code + number), password */}
            <div className="auth-form-container auth-sign-up-container flex items-center justify-center px-4 sm:px-8 py-4">
              <form onSubmit={handleSignup} className="w-full max-w-[240px] space-y-2.5 text-center">
                <h2 className="text-lg font-heading text-white mb-2">{t("auth.signupTitle")}</h2>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <div className="mt-0.5 flex w-full min-w-0 gap-1.5">
                    <Input
                      name="firstName"
                      type="text"
                      autoComplete="given-name"
                      placeholder={t("auth.firstNamePlaceholder")}
                      value={signupData.firstName}
                      onChange={(e) => setSignupData({ ...signupData, firstName: e.target.value })}
                      className="h-9 min-w-0 flex-1 basis-0 rounded-full border border-white/10 bg-white/5 text-white placeholder:text-zinc-600 text-sm px-3 focus-visible:border-primary/50 focus-visible:ring-0"
                      required
                    />
                    <Input
                      name="lastName"
                      type="text"
                      autoComplete="family-name"
                      placeholder={t("auth.lastNamePlaceholder")}
                      value={signupData.lastName}
                      onChange={(e) => setSignupData({ ...signupData, lastName: e.target.value })}
                      className="h-9 min-w-0 flex-1 basis-0 rounded-full border border-white/10 bg-white/5 text-white placeholder:text-zinc-600 text-sm px-3 focus-visible:border-primary/50 focus-visible:ring-0"
                      required
                    />
                  </div>
                </div>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.emailLabel")}</Label>
                  <Input name="email" type="email" placeholder="your@email.com" value={signupData.email}
                    onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-0.5 h-9 text-sm" required />
                  <div
                    className={cn(
                      "vendor-auth-email-verify-area",
                      showSignupEmailVerifyArea && "visible",
                    )}
                    aria-hidden={!showSignupEmailVerifyArea}
                  >
                    <div
                      className={cn(
                        "vendor-auth-email-verify-slider",
                        `mode-${signupEmailVerifyMode}`,
                      )}
                    >
                      {/* Hint panel — Verify! | send code */}
                      <div className="vendor-auth-email-verify-panel hint">
                        <span>Verify!</span>
                        <span className="vendor-auth-email-verify-separator" aria-hidden>|</span>
                        <button
                          type="button"
                          className="vendor-auth-email-verify-action"
                          tabIndex={
                            showSignupEmailVerifyArea && signupEmailVerifyMode === "hint" ? 0 : -1
                          }
                          onClick={() => setSignupEmailVerifyMode("otp")}
                        >
                          send code
                        </button>
                      </div>
                      {/* OTP panel — Enter code + confirm */}
                      <div className="vendor-auth-email-verify-panel otp">
                        <div className="vendor-auth-email-verify-otp-row">
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="Enter code"
                            className="vendor-auth-email-verify-otp-input"
                            tabIndex={
                              showSignupEmailVerifyArea && signupEmailVerifyMode === "otp"
                                ? 0
                                : -1
                            }
                          />
                          <button
                            type="button"
                            className="vendor-auth-email-verify-confirm"
                            tabIndex={
                              showSignupEmailVerifyArea && signupEmailVerifyMode === "otp"
                                ? 0
                                : -1
                            }
                            onClick={() => {
                              /* TODO: wire OTP confirmation / verification flow */
                            }}
                          >
                            confirm
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.phoneLabel")}</Label>
                  <div className="mt-0.5 flex h-9 w-full min-w-0 items-center rounded-full border border-white/10 bg-white/5 overflow-hidden focus-within:border-primary/50 transition-colors">
                    <div className="h-full w-[34%] min-w-0 shrink-0 border-r border-white/10">
                      <Select
                        value={signupData.phoneCountry}
                        onValueChange={(v) =>
                          setSignupData((prev) => ({
                            ...prev,
                            phoneCountry: v,
                            phoneNumber: formatPhoneAsYouType(prev.phoneNumber, v),
                          }))
                        }
                        required
                      >
                        <SelectTrigger className="h-9 w-full min-w-0 border-0 rounded-none bg-transparent pl-2 pr-2.5 text-xs font-medium leading-none text-white focus:ring-0 [&>span]:min-w-0 [&>span]:max-w-full [&>span]:truncate">
                          <SelectValue placeholder="Code">
                            <span className="block min-w-0 max-w-full truncate text-xs font-medium tabular-nums tracking-normal">
                              {selectedPhoneCountry.dialCode}
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900 border-white/10 max-h-64">
                          {COUNTRY_PHONE_OPTIONS.map((country) => (
                            <SelectItem
                              key={country.iso}
                              value={country.iso}
                              title={`${country.name} ${country.dialCode}`}
                              className="text-white focus:bg-white/10 focus:text-white"
                            >
                              <span className="block w-full min-w-0 truncate text-start text-sm font-medium tabular-nums tracking-normal">
                                {phoneCountryMenuLine(country)}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      name="phoneNumber"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder={getNationalPlaceholder(signupData.phoneCountry) || t("auth.phoneLabel")}
                      value={signupData.phoneNumber}
                      onChange={(e) =>
                        setSignupData({
                          ...signupData,
                          phoneNumber: formatPhoneAsYouType(e.target.value, signupData.phoneCountry),
                        })
                      }
                      className="h-9 min-w-0 flex-1 basis-0 rounded-none border-0 bg-transparent text-white placeholder:text-zinc-600 text-sm px-3 focus-visible:ring-0 focus-visible:ring-offset-0"
                      required
                    />
                  </div>
                </div>
                <div className={cn("relative text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.passwordLabel")}</Label>
                  <div className="relative mt-0.5">
                    <Input name="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={signupData.password}
                      onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 pr-9 focus:border-primary/50 h-9 text-sm" required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  variant="ghost"
                  className="vendor-auth-form-btn-glow--end w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-10 text-sm mt-1"
                  disabled={loading}
                >
                  {loading ? t("auth.signupLoading") : t("auth.signupCta")}
                </Button>
              </form>
            </div>

            {/* Overlay with ghost toggle buttons */}
            <div className="auth-overlay-container">
              <div className="auth-overlay">
                <div className="auth-overlay-panel auth-overlay-left">
                  <h2 className="text-2xl font-heading text-white mb-3">{t("auth.overlayLoginTitle")}</h2>
                  <p className="text-sm text-white/90 font-light mb-6">{t("auth.overlayLoginText")}</p>
                  <Button type="button" variant="outline" className={cn("ghost", OVERLAY_TOGGLE_GLOW_CLASS)} onClick={() => setRightPanelActive(false)}>
                    {t("auth.loginCta")}
                  </Button>
                </div>
                <div className="auth-overlay-panel auth-overlay-right">
                  <h2 className="text-2xl font-heading text-white mb-3">{t("auth.overlaySignupTitle")}</h2>
                  <p className="text-sm text-white/90 font-light mb-6">{t("auth.overlaySignupText")}</p>
                  <Button type="button" variant="outline" className={cn("ghost", OVERLAY_TOGGLE_GLOW_CLASS)} onClick={() => setRightPanelActive(true)}>
                    {t("auth.signupCta")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
            <div className="px-8 pb-8 mt-6 space-y-2">
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/10" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-[#0a0a0a] px-3 text-zinc-600">{t("auth.orContinueWith")}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light"
                  onClick={() => {
                    window.location.href = oauthStartPath("/auth/buyer/google/start", oauthReturnTo);
                  }}
                >
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light"
                  onClick={() => {
                    window.location.href = oauthStartPath("/auth/buyer/apple/start", oauthReturnTo);
                  }}
                >
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  Apple
                </Button>
              </div>
            </div>

            <p className="text-xs text-zinc-600 text-center mt-4 font-light">
              {t("auth.signupFirstNote")}
            </p>
          </div>
          </div>

          {/* Mobile: tabs + expand/collapse fields — hidden while scanning */}
          <div className="vendor-auth-mobile block md:hidden rounded-2xl overflow-hidden" dir={dir}>
            <div className="vendor-auth-mobile-tabs">
              <button
                type="button"
                className={cn("vendor-auth-mobile-tab", !rightPanelActive && "active")}
                onClick={() => setRightPanelActive(false)}
              >
                {t("auth.loginCta")}
                <span className="linea_bajo_nom" />
              </button>
              <button
                type="button"
                className={cn("vendor-auth-mobile-tab", rightPanelActive && "active")}
                onClick={() => setRightPanelActive(true)}
              >
                {t("auth.signupCta")}
                <span className="linea_bajo_nom" />
              </button>
            </div>
            <form
              onSubmit={rightPanelActive ? handleSignup : handleLogin}
              className="vendor-auth-mobile-form"
            >
              <div className="vendor-auth-mobile-fields">
                <div className={cn("vendor-auth-mobile-field", rightPanelActive && "visible")}>
                  <div className="flex w-full min-w-0 gap-1.5">
                    <Input
                      type="text"
                      autoComplete="given-name"
                      placeholder={t("auth.firstNamePlaceholder")}
                      value={signupData.firstName}
                      onChange={(e) => setSignupData({ ...signupData, firstName: e.target.value })}
                      className="vendor-auth-mobile-input vendor-auth-mobile-name-input min-w-0 flex-1 basis-0 rounded-full !rounded-full px-3"
                      required={rightPanelActive}
                    />
                    <Input
                      type="text"
                      autoComplete="family-name"
                      placeholder={t("auth.lastNamePlaceholder")}
                      value={signupData.lastName}
                      onChange={(e) => setSignupData({ ...signupData, lastName: e.target.value })}
                      className="vendor-auth-mobile-input vendor-auth-mobile-name-input min-w-0 flex-1 basis-0 rounded-full !rounded-full px-3"
                      required={rightPanelActive}
                    />
                  </div>
                </div>
                <div className={cn("vendor-auth-mobile-field", "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.emailLabel")}</Label>
                  <Input
                    type="email"
                    placeholder={rightPanelActive ? "your@email.com" : "Enter your email address"}
                    value={rightPanelActive ? signupData.email : loginData.email}
                    onChange={(e) =>
                      rightPanelActive
                        ? setSignupData({ ...signupData, email: e.target.value })
                        : setLoginData({ ...loginData, email: e.target.value })
                    }
                    className="vendor-auth-mobile-input bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50"
                    required
                  />
                  <div
                    className={cn(
                      "vendor-auth-email-verify-area",
                      showSignupEmailVerifyArea && "visible",
                    )}
                    aria-hidden={!showSignupEmailVerifyArea}
                  >
                    <div
                      className={cn(
                        "vendor-auth-email-verify-slider",
                        `mode-${signupEmailVerifyMode}`,
                      )}
                    >
                      {/* Hint panel — Verify! | send code */}
                      <div className="vendor-auth-email-verify-panel hint">
                        <span>Verify!</span>
                        <span className="vendor-auth-email-verify-separator" aria-hidden>|</span>
                        <button
                          type="button"
                          className="vendor-auth-email-verify-action"
                          tabIndex={
                            showSignupEmailVerifyArea && signupEmailVerifyMode === "hint" ? 0 : -1
                          }
                          onClick={() => setSignupEmailVerifyMode("otp")}
                        >
                          send code
                        </button>
                      </div>
                      {/* OTP panel — Enter code + confirm */}
                      <div className="vendor-auth-email-verify-panel otp">
                        <div className="vendor-auth-email-verify-otp-row">
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="Enter code"
                            className="vendor-auth-email-verify-otp-input"
                            tabIndex={
                              showSignupEmailVerifyArea && signupEmailVerifyMode === "otp"
                                ? 0
                                : -1
                            }
                          />
                          <button
                            type="button"
                            className="vendor-auth-email-verify-confirm"
                            tabIndex={
                              showSignupEmailVerifyArea && signupEmailVerifyMode === "otp"
                                ? 0
                                : -1
                            }
                            onClick={() => {
                              /* TODO: wire OTP confirmation / verification flow */
                            }}
                          >
                            confirm
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className={cn("vendor-auth-mobile-field", rightPanelActive && "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.phoneLabel")}</Label>
                  <div className="vendor-auth-phone-combo mt-1 flex h-10 w-full min-w-0 items-center overflow-hidden rounded-full border border-white/10 bg-white/5 focus-within:border-primary/50 transition-colors">
                    <div className="h-full w-[32%] min-w-0 shrink-0 border-r border-white/10">
                      <Select
                        value={signupData.phoneCountry}
                        onValueChange={(v) =>
                          setSignupData((prev) => ({
                            ...prev,
                            phoneCountry: v,
                            phoneNumber: formatPhoneAsYouType(prev.phoneNumber, v),
                          }))
                        }
                        required={rightPanelActive}
                      >
                        <SelectTrigger className="vendor-auth-phone-segment relative flex h-10 w-full min-w-0 items-center justify-center border-0 rounded-none bg-transparent pl-2 pr-3.5 text-xs font-medium leading-none tabular-nums text-white shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>span]:min-w-0 [&>span]:max-w-full [&>span]:truncate [&>svg]:pointer-events-none [&>svg]:absolute [&>svg]:right-1 [&>svg]:top-1/2 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:-translate-y-1/2 [&>svg]:shrink-0">
                          <SelectValue placeholder="Code" className="min-w-0 flex w-full max-w-full items-center justify-center overflow-hidden text-center text-xs leading-none">
                            <span className="block min-w-0 max-w-full truncate text-xs font-medium tabular-nums tracking-normal">
                              {selectedPhoneCountry.dialCode}
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900 border-white/10 max-h-64">
                          {COUNTRY_PHONE_OPTIONS.map((country) => (
                            <SelectItem
                              key={country.iso}
                              value={country.iso}
                              title={`${country.name} ${country.dialCode}`}
                              className="text-white focus:bg-white/10 focus:text-white"
                            >
                              <span className="block w-full min-w-0 truncate text-start text-sm font-medium tabular-nums tracking-normal">
                                {phoneCountryMenuLine(country)}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder={getNationalPlaceholder(signupData.phoneCountry) || t("auth.phoneLabel")}
                      value={signupData.phoneNumber}
                      onChange={(e) =>
                        setSignupData({
                          ...signupData,
                          phoneNumber: formatPhoneAsYouType(e.target.value, signupData.phoneCountry),
                        })
                      }
                      className="vendor-auth-phone-segment h-10 min-w-0 flex-1 basis-0 rounded-none border-0 bg-transparent text-base text-white shadow-none placeholder:text-zinc-600 px-3 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                      required={rightPanelActive}
                    />
                  </div>
                </div>
                <div className={cn("vendor-auth-mobile-field", "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.passwordLabel")}</Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={rightPanelActive ? signupData.password : loginData.password}
                      onChange={(e) =>
                        rightPanelActive
                          ? setSignupData({ ...signupData, password: e.target.value })
                          : setLoginData({ ...loginData, password: e.target.value })
                      }
                      className="vendor-auth-mobile-input bg-white/5 border-white/10 text-white placeholder:text-zinc-600 pr-10 focus:border-primary/50"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {!rightPanelActive && (
                    <div className={cn("mt-1.5 flex", dir === "rtl" ? "justify-start" : "justify-end")}>
                      <Link to="/forgot-password" className="text-[11px] font-light text-zinc-500 hover:text-zinc-300 transition-colors">
                        Forgot password?
                      </Link>
                    </div>
                  )}
                </div>
              </div>
              <Button
                type="submit"
                variant="ghost"
                className="vendor-auth-form-btn-glow--start w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11 mt-4"
                disabled={loading}
              >
                {loading
                  ? (rightPanelActive ? t("auth.signupLoading") : t("auth.loginLoading"))
                  : rightPanelActive ? t("auth.signupCta") : t("auth.loginCta")}
              </Button>
            </form>
            <div className="px-6 pb-6 mt-4 space-y-2">
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/10" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-[#0a0a0a] px-3 text-zinc-600">{t("auth.orContinueWith")}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light"
                  onClick={() => {
                    window.location.href = oauthStartPath("/auth/buyer/google/start", oauthReturnTo);
                  }}
                >
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light"
                  onClick={() => {
                    window.location.href = oauthStartPath("/auth/buyer/apple/start", oauthReturnTo);
                  }}
                >
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  Apple
                </Button>
              </div>
            </div>
            <p className="text-xs text-zinc-600 text-center mt-2 font-light pb-4">
              {t("auth.signupFirstNote")}
            </p>
          </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer organizerLinkLight />
    </div>
  );
}
