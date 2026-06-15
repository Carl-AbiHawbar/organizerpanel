import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { ErrorState, SectionIcon } from "@/components/vendor/VendorKit";
import { fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  fetchOrganizerSettings,
  updateNotificationPrefs,
  updateOrganizerSettings,
  type OrganizerSocials,
} from "@/services/organizerApi";
import {
  Building2,
  CreditCard,
  Bell,
  Globe,
  Languages,
  Users,
  History,
  UserCircle,
  ExternalLink,
  ArrowRight,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Music2,
  MapPin,
} from "lucide-react";
import { VenueManager } from "@/components/vendor/VenueManager";

const LANGUAGE_OPTIONS: { value: "en" | "ar" | "fr"; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية (Arabic)" },
  { value: "fr", label: "Français (French)" },
];

const SOCIAL_FIELDS: { key: keyof OrganizerSocials; label: string; placeholder: string; icon: typeof Instagram }[] = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourbrand", icon: Instagram },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourbrand", icon: Facebook },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/yourbrand", icon: Twitter },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@yourbrand", icon: Music2 },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourbrand", icon: Youtube },
];

const emptySocials: OrganizerSocials = { instagram: "", facebook: "", x: "", tiktok: "", youtube: "" };

interface ProfileForm {
  organizationName: string;
  phone: string;
  description: string;
  website: string;
  city: string;
  address: string;
}

const emptyProfile: ProfileForm = {
  organizationName: "",
  phone: "",
  description: "",
  website: "",
  city: "",
  address: "",
};

/** Quick-nav anchors — order matches the sections on the page. label = i18n key. */
const SECTIONS: { id: string; label: string }[] = [
  { id: "profile", label: "settings.secProfile" },
  { id: "public", label: "settings.secPublic" },
  { id: "venues", label: "settings.secVenues" },
  { id: "notifications", label: "settings.secNotifications" },
  { id: "language", label: "settings.secLanguage" },
  { id: "payouts", label: "settings.secPayouts" },
  { id: "team", label: "settings.secTeam" },
  { id: "audit", label: "settings.secAudit" },
];

const sectionDomId = (id: string) => `settings-${id}`;

/** Prepend https:// when a non-empty URL is missing a scheme. */
function normalizeUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Pulse skeleton standing in for a settings card on first load (never disabled-empty inputs). */
function SectionSkeleton({ id, fieldRows = 2 }: { id?: string; fieldRows?: number }) {
  return (
    <div id={id} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]" aria-hidden>
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-[#F6F6D6]/10 animate-pulse" />
        <div className="h-5 w-44 rounded-md bg-[#F6F6D6]/10 animate-pulse" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: fieldRows * 2 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-3 w-24 rounded bg-[#F6F6D6]/10 animate-pulse" />
            <div className="h-10 rounded-md bg-[#F6F6D6]/[0.06] animate-pulse" />
          </div>
        ))}
      </div>
      <div className="h-10 w-36 rounded-md bg-[#F6F6D6]/10 animate-pulse" />
    </div>
  );
}

/** "Unsaved changes" / "Saved Xs ago" status next to a Save button. */
function SaveStatus({ dirty, savedAt }: { dirty: boolean; savedAt: string | null }) {
  const { t } = useLanguage();
  if (dirty) {
    return (
      <p className="text-xs text-amber-400/90 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden />
        {t("settings.unsaved")}
      </p>
    );
  }
  if (savedAt) return <p className="text-xs text-[#A9A983]">{t("settings.savedAgo", { ago: fmtTimeAgo(savedAt) })}</p>;
  return null;
}

export default function VendorSettings() {
  const { toast } = useToast();
  const { me, refresh } = useOrganizer();
  const { language, setLanguage, t } = useLanguage();
  const isRoot = me?.user.isRoot ?? false;

  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileForm>(emptyProfile);
  /** Baseline loaded from fetchOrganizerSettings — dirty-state compares against this. */
  const [savedProfile, setSavedProfile] = useState<ProfileForm | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedAt, setProfileSavedAt] = useState<string | null>(null);

  const [socials, setSocials] = useState<OrganizerSocials>(emptySocials);
  const [savedSocials, setSavedSocials] = useState<OrganizerSocials | null>(null);
  const [socialsSaving, setSocialsSaving] = useState(false);
  const [socialsSavedAt, setSocialsSavedAt] = useState<string | null>(null);
  const [publicProfileUrl, setPublicProfileUrl] = useState<string | null>(null);

  const [notifications, setNotifications] = useState({
    emailOrders: true,
    emailMarketing: false,
    smsOrders: false,
  });

  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);

  const load = useCallback(async () => {
    setPageLoading(true);
    setLoadError(null);
    try {
      const s = await fetchOrganizerSettings();
      const p: ProfileForm = {
        organizationName: s.organizationName,
        phone: s.phone,
        description: s.description,
        website: s.website,
        city: s.city,
        address: s.address,
      };
      setProfile(p);
      setSavedProfile(p);
      const so = { ...emptySocials, ...s.socials };
      setSocials(so);
      setSavedSocials(so);
      setPublicProfileUrl(s.publicProfileUrl);
      setNotifications(s.notifications);
    } catch (e) {
      // Store raw message (server errors aren't translatable); "__generic__"
      // marks a non-Error throw so render falls back to the localized kit error.
      setLoadError(e instanceof Error && e.message ? e.message : "__generic__");
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /* Dirty-state: compare editable values against the loaded baseline. */
  const profileDirty = useMemo(
    () => savedProfile !== null && JSON.stringify(profile) !== JSON.stringify(savedProfile),
    [profile, savedProfile]
  );
  const socialsDirty = useMemo(
    () => savedSocials !== null && JSON.stringify(socials) !== JSON.stringify(savedSocials),
    [socials, savedSocials]
  );

  /* Keep "Saved Xs ago" labels live (bucketed by fmtTimeAgo — never ticks like a clock). */
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!profileSavedAt && !socialsSavedAt) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, [profileSavedAt, socialsSavedAt]);

  /* Scroll-spy for the quick-nav chips (soft — page works fine without it). */
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id.replace("settings-", ""));
      },
      { rootMargin: "-120px 0px -55% 0px" }
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(sectionDomId(s.id));
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [pageLoading, loadError]);

  /* Deep link: when arriving with a #settings-… hash (e.g. from the assistant's
     clickable links), scroll straight to that section once the page has loaded. */
  useEffect(() => {
    if (pageLoading) return;
    const rawHash = window.location.hash.replace(/^#/, "");
    if (!rawHash) return;
    const id = rawHash.startsWith("settings-") ? rawHash.slice("settings-".length) : rawHash;
    const el = document.getElementById(sectionDomId(id));
    if (!el) return;
    setActiveSection(id);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [pageLoading]);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(sectionDomId(id))?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* Keep the active chip visible inside the horizontal quick-nav row (phones: the row
     scrolls — later sections' chips would otherwise sit off-screen as you scroll the page).
     Only the chip row scrolls here; the page scroll position is never touched. */
  const navRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = navRowRef.current;
    if (!row) return;
    const chip = row.querySelector<HTMLElement>(`[data-section="${activeSection}"]`);
    if (!chip) return;
    const start = chip.offsetLeft;
    const end = start + chip.offsetWidth;
    if (start < row.scrollLeft || end > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: Math.max(0, start - 16), behavior: "smooth" });
    }
  }, [activeSection]);

  const handleSaveProfile = async () => {
    // URL sanity: prepend https:// when the scheme is missing, and show the normalized value.
    const next: ProfileForm = { ...profile, website: normalizeUrl(profile.website) };
    setProfile(next);
    setProfileSaving(true);
    try {
      await updateOrganizerSettings({
        organizationName: isRoot ? next.organizationName : undefined,
        phone: next.phone,
        website: next.website,
        description: next.description,
        city: next.city,
        address: next.address,
      });
      if (isRoot) localStorage.setItem("organizerName", next.organizationName);
      setSavedProfile(next);
      setProfileSavedAt(new Date().toISOString());
      toast({ title: t("settings.profileSaved") });
      void refresh(); // keep the sidebar/org name in sync — non-blocking
    } catch (e) {
      toast({ title: t("settings.profileSaveFailed"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveSocials = async () => {
    setSocialsSaving(true);
    try {
      await updateOrganizerSettings({ socials });
      setSavedSocials({ ...socials });
      setSocialsSavedAt(new Date().toISOString());
      toast({ title: t("settings.socialsSaved") });
    } catch (e) {
      toast({ title: t("settings.socialsSaveFailed"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setSocialsSaving(false);
    }
  };

  const handleLanguageChange = (value: string) => {
    setLanguage(value as "en" | "ar" | "fr");
    const picked = LANGUAGE_OPTIONS.find((o) => o.value === value);
    toast({ title: t("settings.langSet", { lang: picked ? picked.label : value }) });
  };

  const handleToggleNotification = async (key: keyof typeof notifications, checked: boolean) => {
    const prev = notifications;
    const next = { ...notifications, [key]: checked };
    setNotifications(next); // optimistic
    try {
      await updateNotificationPrefs(next);
    } catch (e) {
      setNotifications(prev); // revert
      toast({ title: t("settings.notifFailed"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold leading-[1.14]">{t("settings.title")}</h1>
        <p className="text-[#A9A983] mt-1.5 sm:mt-1">{t("settings.subtitle")}</p>
      </div>

      {/* Section quick-nav — sticky chip row, smooth-scrolls to each section.
          Full-bleed against the page padding (16px on phones, 24px on >=sm). */}
      <nav
        aria-label={t("settings.sectionsAria")}
        className="sticky top-[3.75rem] z-40 -mx-4 px-4 sm:-mx-6 sm:px-6 py-2 bg-[#050503]/90 backdrop-blur-md border-b border-[#E8E8C4]/10"
      >
        <div
          ref={navRowRef}
          className="flex gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitMaskImage: "linear-gradient(90deg, #000 92%, transparent)" }}
        >
          {SECTIONS.map((s) => {
            const active = activeSection === s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-section={s.id}
                onClick={() => scrollToSection(s.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "shrink-0 inline-flex items-center rounded-full border px-4 min-h-[2.5rem] text-sm transition-colors",
                  active
                    ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC] font-medium"
                    : "border-[#E8E8C4]/12 bg-black/25 text-[#9C9C78] hover:text-[#E8E8C4] active:bg-[#F6F6D6]/5"
                )}
              >
                {t(s.label)}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account-settings signpost — clear, plain-text link out to the personal account area. */}
      <div className="glass-card rounded-xl p-4 sm:p-5 flex items-start gap-3 border-l-2 border-l-primary/50">
        <SectionIcon icon={UserCircle} />
        <div className="text-sm">
          <p className="font-medium text-[#F6F6D6]">{t("settings.lookingAccount")}</p>
          <p className="text-[#A9A983] mt-0.5">
            {t("settings.accountBody")}{" "}
            <Link to="/vendor/account" className="text-primary underline underline-offset-2 hover:text-primary/80 font-medium">
              {t("layout.accountSettings")}
            </Link>
            .
          </p>
        </div>
        <Link
          to="/vendor/account"
          className="ml-auto hidden sm:inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 self-center shrink-0"
        >
          {t("layout.accountSettings")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {pageLoading ? (
        <>
          {/* Skeleton sections on first load — never disabled-empty inputs. */}
          <SectionSkeleton id={sectionDomId("profile")} fieldRows={3} />
          <SectionSkeleton id={sectionDomId("public")} fieldRows={3} />
          <SectionSkeleton id={sectionDomId("notifications")} fieldRows={2} />
        </>
      ) : loadError && savedProfile === null ? (
        <div id={sectionDomId("profile")} className="glass-card rounded-xl scroll-mt-[7.5rem]">
          <ErrorState message={loadError === "__generic__" ? undefined : loadError} onRetry={() => void load()} />
        </div>
      ) : (
        <>
          {/* Organization Profile */}
          <div id={sectionDomId("profile")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
            <div className="flex items-center gap-3 mb-2">
              <SectionIcon icon={Building2} />
              <h2 className="text-lg font-semibold">{t("settings.orgProfile")}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="orgName">{t("settings.orgName")}</Label>
                <Input
                  id="orgName"
                  value={profile.organizationName}
                  disabled={!isRoot}
                  onChange={(e) => setProfile({ ...profile, organizationName: e.target.value })}
                />
                <p className="text-xs text-[#A9A983] mt-1">
                  {isRoot ? t("settings.orgNameHintRoot") : t("settings.orgNameHintNonRoot")}
                </p>
              </div>
              <div>
                <Label htmlFor="phone">{t("settings.phone")}</Label>
                <Input
                  id="phone"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="website">{t("settings.website")}</Label>
                <Input
                  id="website"
                  value={profile.website}
                  placeholder="https://"
                  inputMode="url"
                  onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                  onBlur={() => {
                    const normalized = normalizeUrl(profile.website);
                    if (normalized !== profile.website) setProfile({ ...profile, website: normalized });
                  }}
                />
                <p className="text-xs text-[#A9A983] mt-1">{t("settings.websiteHint")}</p>
              </div>
              <div>
                <Label htmlFor="city">{t("settings.city")}</Label>
                <Input
                  id="city"
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="address">{t("settings.address")}</Label>
                <Input
                  id="address"
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">{t("settings.description")}</Label>
              <Textarea
                id="description"
                rows={3}
                value={profile.description}
                placeholder={t("settings.descriptionPh")}
                onChange={(e) => setProfile({ ...profile, description: e.target.value })}
              />
              <p className="text-xs text-[#A9A983] mt-1">{t("settings.descriptionHint")}</p>
            </div>

            <div className="flex items-center gap-3">
              <Button
                onClick={handleSaveProfile}
                disabled={profileSaving || !profileDirty}
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
              >
                {profileSaving ? t("settings.saving") : t("settings.saveChanges")}
              </Button>
              <SaveStatus dirty={profileDirty} savedAt={profileSavedAt} />
            </div>
          </div>

          {/* Public profile & socials */}
          <div id={sectionDomId("public")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-3">
                <SectionIcon icon={Globe} />
                <h2 className="text-lg font-semibold">{t("settings.publicSocials")}</h2>
              </div>
              {publicProfileUrl && (
                <a
                  href={publicProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80"
                >
                  {t("layout.viewPublicProfile")} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SOCIAL_FIELDS.map(({ key, label, placeholder, icon: Icon }) => (
                <div key={key}>
                  <Label htmlFor={`social-${key}`} className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 text-[#A9A983]" /> {label}
                  </Label>
                  <Input
                    id={`social-${key}`}
                    value={socials[key]}
                    placeholder={placeholder}
                    inputMode="url"
                    onChange={(e) => setSocials({ ...socials, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <Button
                onClick={handleSaveSocials}
                disabled={socialsSaving || !socialsDirty}
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
              >
                {socialsSaving ? t("settings.saving") : t("settings.savePublic")}
              </Button>
              <SaveStatus dirty={socialsDirty} savedAt={socialsSavedAt} />
            </div>
          </div>

          {/* Venues */}
          <div id={sectionDomId("venues")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
            <div className="flex items-center gap-3 mb-2">
              <SectionIcon icon={MapPin} />
              <h2 className="text-lg font-semibold">{t("settings.secVenues")}</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              {t("settings.venuesBody")}
            </p>
            <VenueManager />
          </div>

          {/* Notifications */}
          <div id={sectionDomId("notifications")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
            <div className="flex items-center gap-3 mb-2">
              <SectionIcon icon={Bell} />
              <h2 className="text-lg font-semibold">{t("settings.notifications")}</h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{t("settings.notifEmailOrders")}</p>
                  <p className="text-xs text-muted-foreground">{t("settings.notifEmailOrdersDesc")}</p>
                </div>
                <Switch
                  checked={notifications.emailOrders}
                  aria-label={t("settings.notifEmailOrders")}
                  onCheckedChange={(checked) => handleToggleNotification("emailOrders", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{t("settings.notifSmsOrders")}</p>
                  <p className="text-xs text-muted-foreground">{t("settings.notifSmsOrdersDesc")}</p>
                </div>
                <Switch
                  checked={notifications.smsOrders}
                  aria-label={t("settings.notifSmsOrders")}
                  onCheckedChange={(checked) => handleToggleNotification("smsOrders", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{t("settings.notifMarketing")}</p>
                  <p className="text-xs text-muted-foreground">{t("settings.notifMarketingDesc")}</p>
                </div>
                <Switch
                  checked={notifications.emailMarketing}
                  aria-label={t("settings.notifMarketing")}
                  onCheckedChange={(checked) => handleToggleNotification("emailMarketing", checked)}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Language & Region */}
      <div id={sectionDomId("language")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={Languages} />
          <h2 className="text-lg font-semibold">{t("settings.langRegion")}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="language">{t("settings.panelLanguage")}</Label>
            <Select value={language} onValueChange={handleLanguageChange}>
              <SelectTrigger id="language" className="h-11 sm:h-10">
                <SelectValue placeholder={t("settings.selectLanguage")} />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-[#A9A983] mt-1">{t("settings.langHint")}</p>
          </div>
        </div>
      </div>

      {/* Payout Settings */}
      <div id={sectionDomId("payouts")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={CreditCard} />
          <h2 className="text-lg font-semibold">{t("settings.payoutSettings")}</h2>
        </div>

        <p className="text-sm text-muted-foreground">
          {t("settings.payoutBody")}
        </p>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-11 sm:h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
        >
          <Link to="/vendor/finance">{t("settings.payoutCta")}</Link>
        </Button>
      </div>

      {/* Team & Access */}
      <div id={sectionDomId("team")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={Users} />
          <h2 className="text-lg font-semibold">{t("settings.teamAccess")}</h2>
        </div>

        <p className="text-sm text-muted-foreground">
          {t("settings.teamBody")}
        </p>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-11 sm:h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
        >
          <Link to="/vendor/users">{t("settings.teamCta")}</Link>
        </Button>
      </div>

      {/* Audit & Activity */}
      <div id={sectionDomId("audit")} className="glass-card rounded-xl p-6 space-y-4 scroll-mt-[7.5rem]">
        <div className="flex items-center gap-3 mb-2">
          <SectionIcon icon={History} />
          <h2 className="text-lg font-semibold">{t("settings.auditActivity")}</h2>
        </div>

        <p className="text-sm text-muted-foreground">
          {t("settings.auditBody")}
        </p>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-11 sm:h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
        >
          <Link to="/vendor/audit-log">{t("settings.auditCta")}</Link>
        </Button>
      </div>
    </div>
  );
}
