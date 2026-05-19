import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ORGANIZER_DEMO_EMAIL,
  ORGANIZER_DEMO_PASSWORD,
  isDemoOrganizerEmail,
} from "@/config/organizerDemo";
import { establishOrganizerSession, signupOrganizer, loginOrganizer } from "@/services/api";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

const NAV_FOOTER_BG = "#232323";
function fillDemoCredentials(
  panel: "login" | "signup",
  setLogin: (v: { email: string; password: string }) => void,
  setSignup: React.Dispatch<React.SetStateAction<{ email: string; password: string; phoneNumber: string; country: string }>>
) {
  const creds = { email: ORGANIZER_DEMO_EMAIL, password: ORGANIZER_DEMO_PASSWORD };
  if (panel === "login") setLogin(creds);
  else setSignup((s) => ({ ...s, ...creds, phoneNumber: s.phoneNumber || "70123456", country: s.country || "LB" }));
}

export default function VendorAuth() {
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rightPanelActive, setRightPanelActive] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t, dir } = useLanguage();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
  const [signupData, setSignupData] = useState({ email: "", password: "", phoneNumber: "", country: "" });
  const signupNeedsProfileFields = !isDemoOrganizerEmail(signupData.email);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginData.email || !loginData.password) {
      toast({ title: "Missing fields", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    setScanning(true);
    try {
      const res = await loginOrganizer({ email: loginData.email, password: loginData.password });
      establishOrganizerSession(res);
      toast({ title: "Welcome back!" });
      navigate("/vendor/dashboard");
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
    const demo = isDemoOrganizerEmail(signupData.email);
    if (!signupData.email || !signupData.password) {
      toast({ title: "Missing fields", description: "Please enter email and password", variant: "destructive" });
      return;
    }
    if (!demo && (!signupData.phoneNumber || !signupData.country)) {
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
      const res = await signupOrganizer({
        email: signupData.email,
        password: signupData.password,
        phoneNumber: demo ? signupData.phoneNumber || "70000000" : signupData.phoneNumber,
        country: demo ? signupData.country || "LB" : signupData.country,
      });
      establishOrganizerSession(res);
      const { existingAccount } = res;
      if (signupData.phoneNumber) localStorage.setItem("organizerPhone", signupData.phoneNumber);
      if (signupData.country) localStorage.setItem("organizerCountry", signupData.country);
      toast({
        title: existingAccount ? "Welcome back!" : "Account created!",
        description: existingAccount ? "Signed in with your existing organizer account." : undefined,
      });
      navigate("/vendor/dashboard");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Signup failed";
      toast({ title: message, variant: "destructive" });
    } finally {
      setLoading(false);
      setScanning(false);
    }
  };

  return (
    <div className="vendor-auth-page min-h-screen bg-[#0a0a0a]">
      {/* Mobile: fill safe-area (selfie camera space) with same color as nav and footer */}
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <section className="pt-24 pb-20 container mx-auto px-4 relative z-0">
        {/* Back arrow — hidden while scanning */}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/");
          }}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/10 hover:text-white transition-opacity duration-300",
            dir === "rtl" ? "right-4" : "left-4",
            scanning && "opacity-0 pointer-events-none invisible"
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

        <div className={cn("max-w-[820px] mx-auto w-full transition-opacity duration-300", scanning && "opacity-0 pointer-events-none invisible")}>
          <div className="text-center mb-8">
            <h1 className="text-2xl font-heading text-white mb-2">{t("auth.accountAccessTitle")}</h1>
            <p className="text-zinc-500 font-light text-[15px]">{t("auth.accountAccessSubtitle")}</p>
          </div>

          <button
            type="button"
            onClick={() => fillDemoCredentials(rightPanelActive ? "signup" : "login", setLoginData, setSignupData)}
            className="w-full mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#E04A2F]/35 bg-gradient-to-r from-[#AA2C1F]/20 to-[#E04A2F]/10 px-4 py-3 text-left hover:border-[#E04A2F]/55 transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-[#F5EDE8]">Try the demo control room</p>
              <p className="text-xs text-[#C4B0A8] mt-0.5 font-mono">
                {ORGANIZER_DEMO_EMAIL} · {ORGANIZER_DEMO_PASSWORD}
              </p>
            </div>
            <span className="text-xs uppercase tracking-wider text-[#E04A2F] font-semibold shrink-0">Fill credentials</span>
          </button>

          {/* Desktop: sliding panel + overlay — hidden while scanning so only scanning overlay shows */}
          <div className={cn("hidden md:block rounded-2xl overflow-hidden transition-opacity duration-300", scanning && "opacity-0 pointer-events-none invisible")} dir="ltr">
            <div className={cn("vendor-auth-slider", rightPanelActive && "right-panel-active")}>
            {/* Sign-in panel (left) */}
            <div className="auth-form-container auth-sign-in-container flex items-center justify-center px-6 sm:px-10">
              <form onSubmit={handleLogin} className="w-full max-w-[260px] space-y-4 text-center">
                <h2 className="text-xl font-heading text-white mb-4">{t("auth.loginTitle")}</h2>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.emailLabel")}</Label>
                  <Input name="email" type="email" placeholder={ORGANIZER_DEMO_EMAIL} value={loginData.email}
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
                </div>
                <Button type="submit" className="w-full bg-primary hover:bg-primary/90 h-11" disabled={loading}>
                  {loading ? t("auth.loginLoading") : t("auth.loginCta")}
                </Button>
              </form>
            </div>

            {/* Sign-up panel (right, slides in) — email, phone, country, password */}
            <div className="auth-form-container auth-sign-up-container flex items-center justify-center px-4 sm:px-8 py-4">
              <form onSubmit={handleSignup} className="w-full max-w-[240px] space-y-2.5 text-center">
                <h2 className="text-lg font-heading text-white mb-2">{t("auth.signupTitle")}</h2>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.emailLabel")}</Label>
                  <Input name="email" type="email" placeholder={ORGANIZER_DEMO_EMAIL} value={signupData.email}
                    onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-0.5 h-9 text-sm" required />
                </div>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.phoneLabel")}</Label>
                  <Input name="phoneNumber" type="tel" placeholder="e.g. 70123456" value={signupData.phoneNumber}
                    onChange={(e) => setSignupData({ ...signupData, phoneNumber: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-0.5 h-9 text-sm" required={signupNeedsProfileFields} />
                </div>
                <div className={cn("text-left", dir === "ar" && "text-right")}>
                  <Label className="text-zinc-400 font-light text-[12px]">{t("auth.countryLabel")}</Label>
                  <Select value={signupData.country} onValueChange={(v) => setSignupData({ ...signupData, country: v })} required={signupNeedsProfileFields}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-sm mt-0.5 [&>span]:text-zinc-400">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-white/10">
                      <SelectItem value="LB" className="text-white focus:bg-white/10 focus:text-white">Lebanon</SelectItem>
                      <SelectItem value="AE" className="text-white focus:bg-white/10 focus:text-white">UAE</SelectItem>
                      <SelectItem value="SA" className="text-white focus:bg-white/10 focus:text-white">Saudi Arabia</SelectItem>
                      <SelectItem value="EG" className="text-white focus:bg-white/10 focus:text-white">Egypt</SelectItem>
                      <SelectItem value="JO" className="text-white focus:bg-white/10 focus:text-white">Jordan</SelectItem>
                      <SelectItem value="KW" className="text-white focus:bg-white/10 focus:text-white">Kuwait</SelectItem>
                      <SelectItem value="QA" className="text-white focus:bg-white/10 focus:text-white">Qatar</SelectItem>
                      <SelectItem value="BH" className="text-white focus:bg-white/10 focus:text-white">Bahrain</SelectItem>
                      <SelectItem value="OM" className="text-white focus:bg-white/10 focus:text-white">Oman</SelectItem>
                      <SelectItem value="US" className="text-white focus:bg-white/10 focus:text-white">United States</SelectItem>
                      <SelectItem value="GB" className="text-white focus:bg-white/10 focus:text-white">United Kingdom</SelectItem>
                      <SelectItem value="FR" className="text-white focus:bg-white/10 focus:text-white">France</SelectItem>
                      <SelectItem value="OTHER" className="text-white focus:bg-white/10 focus:text-white">Other</SelectItem>
                    </SelectContent>
                  </Select>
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
                <Button type="submit" className="w-full bg-primary hover:bg-primary/90 h-10 text-sm mt-1" disabled={loading}>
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
                  <Button type="button" variant="outline" className="ghost border-white text-white bg-transparent hover:bg-white/10" onClick={() => setRightPanelActive(false)}>
                    {t("auth.loginCta")}
                  </Button>
                </div>
                <div className="auth-overlay-panel auth-overlay-right">
                  <h2 className="text-2xl font-heading text-white mb-3">{t("auth.overlaySignupTitle")}</h2>
                  <p className="text-sm text-white/90 font-light mb-6">{t("auth.overlaySignupText")}</p>
                  <Button type="button" variant="outline" className="ghost border-white text-white bg-transparent hover:bg-white/10" onClick={() => setRightPanelActive(true)}>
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
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  Google
                </Button>
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  Apple
                </Button>
              </div>
            </div>

            <p className="text-xs text-zinc-600 text-center mt-4 font-light">
              {t("auth.signupFirstNote")}
            </p>
          </div>

          {/* Mobile: tabs + expand/collapse fields — hidden while scanning */}
          <div className={cn("vendor-auth-mobile block md:hidden rounded-2xl overflow-hidden transition-opacity duration-300", scanning && "opacity-0 pointer-events-none invisible")} dir={dir}>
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
                <div className={cn("vendor-auth-mobile-field", "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.emailLabel")}</Label>
                  <Input
                    type="email"
                    placeholder={ORGANIZER_DEMO_EMAIL}
                    value={rightPanelActive ? signupData.email : loginData.email}
                    onChange={(e) =>
                      rightPanelActive
                        ? setSignupData({ ...signupData, email: e.target.value })
                        : setLoginData({ ...loginData, email: e.target.value })
                    }
                    className="vendor-auth-mobile-input bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50"
                    required
                  />
                </div>
                <div className={cn("vendor-auth-mobile-field", rightPanelActive && "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.phoneLabel")}</Label>
                  <Input
                    type="tel"
                    placeholder="e.g. 70123456"
                    value={signupData.phoneNumber}
                    onChange={(e) => setSignupData({ ...signupData, phoneNumber: e.target.value })}
                    className="vendor-auth-mobile-input bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50"
                    required={rightPanelActive && signupNeedsProfileFields}
                  />
                </div>
                <div className={cn("vendor-auth-mobile-field", rightPanelActive && "visible")}>
                  <Label className="text-zinc-400 font-light text-[13px]">{t("auth.countryLabel")}</Label>
                  <Select
                    value={signupData.country}
                    onValueChange={(v) => setSignupData({ ...signupData, country: v })}
                    required={rightPanelActive && signupNeedsProfileFields}
                  >
                    <SelectTrigger className="bg-white/5 border-white/10 text-white h-10 text-sm [&>span]:text-zinc-400">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-white/10">
                      <SelectItem value="LB" className="text-white focus:bg-white/10 focus:text-white">Lebanon</SelectItem>
                      <SelectItem value="AE" className="text-white focus:bg-white/10 focus:text-white">UAE</SelectItem>
                      <SelectItem value="SA" className="text-white focus:bg-white/10 focus:text-white">Saudi Arabia</SelectItem>
                      <SelectItem value="EG" className="text-white focus:bg-white/10 focus:text-white">Egypt</SelectItem>
                      <SelectItem value="JO" className="text-white focus:bg-white/10 focus:text-white">Jordan</SelectItem>
                      <SelectItem value="KW" className="text-white focus:bg-white/10 focus:text-white">Kuwait</SelectItem>
                      <SelectItem value="QA" className="text-white focus:bg-white/10 focus:text-white">Qatar</SelectItem>
                      <SelectItem value="BH" className="text-white focus:bg-white/10 focus:text-white">Bahrain</SelectItem>
                      <SelectItem value="OM" className="text-white focus:bg-white/10 focus:text-white">Oman</SelectItem>
                      <SelectItem value="US" className="text-white focus:bg-white/10 focus:text-white">United States</SelectItem>
                      <SelectItem value="GB" className="text-white focus:bg-white/10 focus:text-white">United Kingdom</SelectItem>
                      <SelectItem value="FR" className="text-white focus:bg-white/10 focus:text-white">France</SelectItem>
                      <SelectItem value="OTHER" className="text-white focus:bg-white/10 focus:text-white">Other</SelectItem>
                    </SelectContent>
                  </Select>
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
                </div>
              </div>
              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 h-11 mt-4"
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
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  Google
                </Button>
                <Button variant="outline" className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 text-[13px] font-light">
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
      </section>

      <Footer organizerLinkLight />
    </div>
  );
}
