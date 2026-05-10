import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { User, Shield, Link2, Bell, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  clearBuyerSession,
  getBuyerToken,
  isBuyerSessionExpired,
} from "@/services/api";
import { getCountries, getCountryCallingCode } from "libphonenumber-js";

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
    return { iso, name, dialCode: `+${getCountryCallingCode(iso)}` };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

function phoneCountryMenuLine(country: CountryPhoneOption) {
  return `${country.dialCode} ${country.name.toLocaleLowerCase("en")}`;
}

function getInitialsFromEmail(email: string | null): string {
  if (!email || !email.includes("@")) return "?";
  const part = email.split("@")[0].trim();
  if (!part) return "?";
  const two = part.slice(0, 2).toUpperCase();
  return two.length === 2 ? two : two[0] || "?";
}

function getInitialsFromName(first: string, last: string, fallbackEmail: string | null): string {
  const f = first.trim();
  const l = last.trim();
  if (f || l) return `${f.charAt(0)}${l.charAt(0)}`.toUpperCase() || getInitialsFromEmail(fallbackEmail);
  return getInitialsFromEmail(fallbackEmail);
}

export default function Profile() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { dir } = useLanguage();

  useEffect(() => {
    const token = getBuyerToken();
    if (!token || isBuyerSessionExpired()) {
      navigate("/user/auth", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute("content") ?? null;
    meta?.setAttribute("content", NAV_FOOTER_BG);
    return () => {
      if (previous !== null) meta?.setAttribute("content", previous);
      else meta?.setAttribute("content", NAV_FOOTER_BG);
    };
  }, []);

  const buyerEmail = typeof window !== "undefined" ? localStorage.getItem("buyerEmail") : null;
  const storedFirst = typeof window !== "undefined" ? localStorage.getItem("buyerFirstName") || "" : "";
  const storedLast = typeof window !== "undefined" ? localStorage.getItem("buyerLastName") || "" : "";
  const storedPhone = typeof window !== "undefined" ? localStorage.getItem("buyerPhone") || "" : "";
  const storedCountry = typeof window !== "undefined" ? localStorage.getItem("buyerCountry") || "LB" : "LB";

  const [profile, setProfile] = useState({
    firstName: storedFirst,
    lastName: storedLast,
    email: buyerEmail || "",
    phoneNumber: storedPhone,
    phoneCountry: storedCountry,
  });

  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const [linked, setLinked] = useState({ google: false, apple: false });

  const [preferences, setPreferences] = useState({
    language: "en",
    eventReminders: true,
    organizerUpdates: true,
    artistUpdates: true,
    marketing: false,
    smsReminders: false,
  });

  const selectedPhoneCountry =
    COUNTRY_PHONE_OPTIONS.find((c) => c.iso === profile.phoneCountry) || COUNTRY_PHONE_OPTIONS[0];

  const initials = useMemo(
    () => getInitialsFromName(profile.firstName, profile.lastName, buyerEmail),
    [profile.firstName, profile.lastName, buyerEmail]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      localStorage.setItem("buyerFirstName", profile.firstName);
      localStorage.setItem("buyerLastName", profile.lastName);
      localStorage.setItem("buyerName", `${profile.firstName} ${profile.lastName}`.trim());
      if (profile.email) localStorage.setItem("buyerEmail", profile.email);
      if (profile.phoneNumber) localStorage.setItem("buyerPhone", profile.phoneNumber);
      if (profile.phoneCountry) localStorage.setItem("buyerCountry", profile.phoneCountry);
      toast({ title: "Profile updated" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwd.current || !pwd.next) {
      toast({ title: "Missing fields", description: "Fill in all password fields", variant: "destructive" });
      return;
    }
    if (pwd.next.length < 6) {
      toast({ title: "Password too short", description: "Minimum 6 characters", variant: "destructive" });
      return;
    }
    if (pwd.next !== pwd.confirm) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setSavingPwd(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      setPwd({ current: "", next: "", confirm: "" });
      toast({ title: "Password updated" });
    } finally {
      setSavingPwd(false);
    }
  };

  const toggleLinked = (provider: "google" | "apple") => {
    setLinked((prev) => {
      const next = { ...prev, [provider]: !prev[provider] };
      toast({
        title: next[provider]
          ? `${provider === "google" ? "Google" : "Apple"} connected`
          : `${provider === "google" ? "Google" : "Apple"} disconnected`,
      });
      return next;
    });
  };

  const handleDeleteAccount = () => {
    clearBuyerSession();
    toast({ title: "Account deleted", description: "We've signed you out." });
    navigate("/", { replace: true });
  };

  return (
    <div className="vendor-auth-page min-h-screen bg-[#0a0a0a]">
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="relative z-0 pb-20 pt-24 md:pt-20">
        <div className="container mx-auto px-4 pt-6 md:pt-1">
          <div className="mx-auto w-full max-w-4xl space-y-6 md:space-y-7">
            {/* Header with avatar */}
            <div className="glass-card rounded-xl p-6 flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="bg-black text-white text-base font-medium border-2 border-white">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-heading text-white truncate">
                  {profile.firstName || profile.lastName
                    ? `${profile.firstName} ${profile.lastName}`.trim()
                    : "Your account"}
                </h1>
                <p className="text-zinc-500 font-light text-[14px] truncate">
                  {profile.email || "Add your email"}
                </p>
              </div>
            </div>

            <Tabs defaultValue="info" className="w-full">
              <TabsList className="bg-white/5 border border-white/10 w-full justify-start overflow-x-auto h-auto p-1 flex-wrap gap-1">
                <TabsTrigger
                  value="info"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Personal info
                </TabsTrigger>
                <TabsTrigger
                  value="security"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Password & security
                </TabsTrigger>
                <TabsTrigger
                  value="linked"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Linked accounts
                </TabsTrigger>
                <TabsTrigger
                  value="preferences"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Preferences
                </TabsTrigger>
              </TabsList>

              {/* Personal info */}
              <TabsContent value="info" className="space-y-6">
                <div className="glass-card rounded-xl p-6 space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <h2 className="text-lg font-semibold text-white">Personal Info</h2>
                  </div>

                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="firstName" className="text-zinc-400 font-light text-[13px]">
                          First name
                        </Label>
                        <Input
                          id="firstName"
                          autoComplete="given-name"
                          value={profile.firstName}
                          onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="First name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="lastName" className="text-zinc-400 font-light text-[13px]">
                          Last name
                        </Label>
                        <Input
                          id="lastName"
                          autoComplete="family-name"
                          value={profile.lastName}
                          onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="Last name"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="email" className="text-zinc-400 font-light text-[13px]">
                          Email
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          autoComplete="email"
                          value={profile.email}
                          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="your@email.com"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label className="text-zinc-400 font-light text-[13px]">Phone</Label>
                        <div className="mt-1 flex h-10 w-full min-w-0 items-center rounded-full border border-white/10 bg-white/5 overflow-hidden focus-within:border-primary/50 transition-colors">
                          <div className="h-full w-[28%] min-w-0 shrink-0 border-r border-white/10">
                            <Select
                              value={profile.phoneCountry}
                              onValueChange={(v) => setProfile({ ...profile, phoneCountry: v })}
                            >
                              <SelectTrigger className="h-10 w-full min-w-0 border-0 rounded-none bg-transparent px-1 pr-4 text-xs font-medium leading-none text-white focus:ring-0 [&>span]:min-w-0 [&>span]:max-w-full [&>span]:truncate">
                                <SelectValue placeholder="Code">
                                  <span className="block min-w-0 max-w-full truncate text-xs font-medium tabular-nums tracking-normal">
                                    {selectedPhoneCountry.dialCode}
                                  </span>
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-white/10 max-h-64">
                                {COUNTRY_PHONE_OPTIONS.map((c) => (
                                  <SelectItem
                                    key={c.iso}
                                    value={c.iso}
                                    title={`${c.name} ${c.dialCode}`}
                                    className="text-white focus:bg-white/10 focus:text-white"
                                  >
                                    <span className="block w-full min-w-0 truncate text-start text-sm font-medium tabular-nums tracking-normal">
                                      {phoneCountryMenuLine(c)}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Input
                            type="tel"
                            value={profile.phoneNumber}
                            onChange={(e) => setProfile({ ...profile, phoneNumber: e.target.value })}
                            placeholder="70 123 456"
                            className={cn(
                              "h-10 min-w-0 flex-1 basis-0 rounded-none border-0 bg-transparent text-white placeholder:text-zinc-600 text-sm px-3 focus-visible:ring-0 focus-visible:ring-offset-0",
                              dir === "rtl" && "text-right"
                            )}
                          />
                        </div>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="ghost"
                      disabled={savingProfile}
                      className="vendor-auth-form-btn-glow--start border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11 px-6"
                    >
                      {savingProfile ? "Saving…" : "Save changes"}
                    </Button>
                  </form>
                </div>
              </TabsContent>

              {/* Security */}
              <TabsContent value="security" className="space-y-6">
                <div className="glass-card rounded-xl p-6 space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-destructive/10">
                      <Shield className="h-5 w-5 text-destructive" />
                    </div>
                    <h2 className="text-lg font-semibold text-white">Password &amp; Security</h2>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <Label className="text-zinc-400 font-light text-[13px]">Current password</Label>
                        <Input
                          type="password"
                          autoComplete="current-password"
                          value={pwd.current}
                          onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="••••••••"
                        />
                      </div>
                      <div>
                        <Label className="text-zinc-400 font-light text-[13px]">New password</Label>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          value={pwd.next}
                          onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="At least 6 characters"
                        />
                      </div>
                      <div>
                        <Label className="text-zinc-400 font-light text-[13px]">Confirm new password</Label>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          value={pwd.confirm}
                          onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
                          className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 mt-1"
                          placeholder="Repeat new password"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="ghost"
                      disabled={savingPwd}
                      className="vendor-auth-form-btn-glow--start border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11 px-6"
                    >
                      {savingPwd ? "Updating…" : "Update password"}
                    </Button>
                  </form>

                  <div className="flex items-center justify-between p-4 rounded-lg bg-white/[0.03] border border-white/10">
                    <div>
                      <p className="font-medium text-sm text-white">Two-factor authentication</p>
                      <p className="text-xs text-zinc-500 font-light">Add an extra layer of security</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white/5 border-white/10 text-white hover:bg-white/10"
                    >
                      Enable 2FA
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {/* Linked accounts */}
              <TabsContent value="linked" className="space-y-6">
                <div className="glass-card rounded-xl p-6 space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Link2 className="h-5 w-5 text-primary" />
                    </div>
                    <h2 className="text-lg font-semibold text-white">Linked accounts</h2>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 rounded-lg bg-white/[0.03] border border-white/10">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 border border-white/10">
                          <svg className="h-4 w-4" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-white">Google</p>
                          <p className="text-xs text-zinc-500 font-light">
                            {linked.google ? "Connected" : "Not connected"}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleLinked("google")}
                        className="bg-white/5 border-white/10 text-white hover:bg-white/10"
                      >
                        {linked.google ? "Disconnect" : "Connect"}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-lg bg-white/[0.03] border border-white/10">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 border border-white/10 text-white">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-white">Apple</p>
                          <p className="text-xs text-zinc-500 font-light">
                            {linked.apple ? "Connected" : "Not connected"}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleLinked("apple")}
                        className="bg-white/5 border-white/10 text-white hover:bg-white/10"
                      >
                        {linked.apple ? "Disconnect" : "Connect"}
                      </Button>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Preferences */}
              <TabsContent value="preferences" className="space-y-6">
                <div className="glass-card rounded-xl p-6 space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-accent/10">
                      <Bell className="h-5 w-5 text-accent" />
                    </div>
                    <h2 className="text-lg font-semibold text-white">Preferences</h2>
                  </div>

                  <div>
                    <Label className="text-zinc-400 font-light text-[13px]">Language</Label>
                    <Select
                      value={preferences.language}
                      onValueChange={(v) => setPreferences({ ...preferences, language: v })}
                    >
                      <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1 max-w-[260px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-900 border-white/10">
                        <SelectItem value="en" className="text-white focus:bg-white/10 focus:text-white">
                          English
                        </SelectItem>
                        <SelectItem value="ar" className="text-white focus:bg-white/10 focus:text-white">
                          العربية
                        </SelectItem>
                        <SelectItem value="fr" className="text-white focus:bg-white/10 focus:text-white">
                          Français
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-white">Event reminders</p>
                        <p className="text-xs text-zinc-500 font-light">Get a heads-up before your events</p>
                      </div>
                      <Switch
                        checked={preferences.eventReminders}
                        onCheckedChange={(c) => setPreferences({ ...preferences, eventReminders: c })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-white">Organizer updates</p>
                        <p className="text-xs text-zinc-500 font-light">News from organizers you follow</p>
                      </div>
                      <Switch
                        checked={preferences.organizerUpdates}
                        onCheckedChange={(c) => setPreferences({ ...preferences, organizerUpdates: c })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-white">Artist updates</p>
                        <p className="text-xs text-zinc-500 font-light">News from artists you follow</p>
                      </div>
                      <Switch
                        checked={preferences.artistUpdates}
                        onCheckedChange={(c) => setPreferences({ ...preferences, artistUpdates: c })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-white">SMS reminders</p>
                        <p className="text-xs text-zinc-500 font-light">Same-day text reminders for upcoming events</p>
                      </div>
                      <Switch
                        checked={preferences.smsReminders}
                        onCheckedChange={(c) => setPreferences({ ...preferences, smsReminders: c })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-white">Marketing emails</p>
                        <p className="text-xs text-zinc-500 font-light">Tips, drops and promotions</p>
                      </div>
                      <Switch
                        checked={preferences.marketing}
                        onCheckedChange={(c) => setPreferences({ ...preferences, marketing: c })}
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            {/* Delete account */}
            <div className="glass-card rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <Trash2 className="h-5 w-5 text-destructive" />
                </div>
                <h2 className="text-lg font-semibold text-white">Delete account</h2>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-white/[0.03] border border-white/10">
                <div className="min-w-0 pr-4">
                  <p className="font-medium text-sm text-white">Permanently delete your account</p>
                  <p className="text-xs text-zinc-500 font-light">
                    This removes your tickets, follows and preferences. This cannot be undone.
                  </p>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="bg-white/5 border-destructive/40 text-destructive hover:bg-destructive/10">
                      Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently remove your tickets, follows and preferences. This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDeleteAccount}>Delete account</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer organizerLinkLight />
    </div>
  );
}
