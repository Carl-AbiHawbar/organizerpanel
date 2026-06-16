import { useState, useEffect, useRef, Suspense, type CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getOrganizerToken, clearOrganizerSession } from "@/services/api";
import { logoutOrganizerSession } from "@/services/organizerApi";
import {
  OrganizerProvider,
  useOrganizer,
  useVendorAccessGate,
  moduleForVendorPath,
} from "@/contexts/OrganizerContext";
import { VenuesProvider } from "@/contexts/VenuesContext";
import VendorAccessDenied from "@/pages/vendor/VendorAccessDenied";
import { VendorLoading, VendorContentLoading } from "@/components/vendor/VendorUi";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { prefetchByModule } from "@/routes/vendorLazyRoutes";
import { ORG_DISPLAY, ORG_EMBLEM } from "@/lib/organizerBrand";
import { isOrganizerDemoMode } from "@/config/organizerDemo";
import { buildOrganizerAuthUrl, clearRedirectGuard } from "@/lib/organizerAuth";
import AssistantWidget from "@/components/vendor/AssistantWidget";
import {
  LayoutDashboard,
  Calendar,
  Armchair,
  Ticket,
  Undo2,
  Users,
  ScanLine,
  Megaphone,
  BarChart3,
  Wallet,
  UserCog,
  Settings,
  ScrollText,
  X,
  ChevronLeft,
  Plus,
  Search,
  ChevronDown,
  User,
  ExternalLink,
  LogOut,
  Sparkles,
  LayoutGrid,
  Globe,
  Check,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/contexts/LanguageContext";

// label/short hold i18n keys (module-level constant — translate with t() at render).
const sidebarLinks: { label: string; short?: string; href: string; icon: LucideIcon; module: string }[] = [
  { label: "layout.navDashboard", short: "layout.navDashboardShort", href: "/vendor/dashboard", icon: LayoutDashboard, module: "dashboard" },
  { label: "layout.navEvents", href: "/vendor/events", icon: Calendar, module: "events" },
  { label: "layout.navOrders", href: "/vendor/orders", icon: Ticket, module: "orders" },
  { label: "layout.navRefunds", href: "/vendor/refunds", icon: Undo2, module: "orders" },
  { label: "layout.navAttendees", href: "/vendor/attendees", icon: Users, module: "attendees" },
  { label: "layout.navCheckin", short: "layout.navCheckinShort", href: "/vendor/checkin", icon: ScanLine, module: "checkin" },
  { label: "layout.navPr", href: "/vendor/pr", icon: Megaphone, module: "pr" },
  { label: "layout.navAnalytics", href: "/vendor/analytics", icon: BarChart3, module: "analytics" },
  { label: "layout.navFinance", href: "/vendor/finance", icon: Wallet, module: "finance" },
  { label: "layout.navUsers", short: "layout.navUsersShort", href: "/vendor/users", icon: UserCog, module: "users" },
  { label: "layout.navSettings", href: "/vendor/settings", icon: Settings, module: "settings" },
  { label: "layout.navAudit", short: "layout.navAuditShort", href: "/vendor/audit-log", icon: ScrollText, module: "audit" },
  // Seat Map Studio shares the "events" permission. Kept at the bottom as a design tool.
  { label: "layout.navSeatMaps", short: "layout.navSeatMapsShort", href: "/vendor/seat-maps", icon: Armchair, module: "events" },
];

// The four thumb-reachable tabs on phones; everything else lives in the "More" sheet.
const MOBILE_TAB_MODULES = ["dashboard", "events", "checkin", "orders"];

// Desktop only: these three are pulled OUT of the scrolling nav and pinned to the
// bottom of the sidebar as a decoupled "utilities + studio" footer. Matched by href
// (Seat Map Studio shares the "events" module, so module-matching isn't enough).
const SIDEBAR_FOOTER_HREFS = ["/vendor/seat-maps", "/vendor/settings", "/vendor/audit-log"];

// Panel languages — shown both as the plain-text switcher beside the avatar and
// as the nested "Language" submenu inside the account box. `short` is the 2-letter
// code the collapsed switcher displays; `label` is the full native name in the menu.
const PANEL_LANGUAGES: { value: "en" | "ar" | "fr"; label: string; short: string }[] = [
  { value: "en", label: "English", short: "EN" },
  { value: "fr", label: "Français", short: "FR" },
  { value: "ar", label: "العربية", short: "AR" },
];

function VendorLayoutInner() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  // Drives the cinematic exit of the standalone language switcher while the
  // account box is open (controlled so we can react to its open state).
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const langSwitcherRef = useRef<HTMLDivElement>(null);
  // Flips true once the organizer "me" fetch first settles, so the full-area spinner
  // only ever shows on initial bootstrap — a mid-session re-auth (which sets loading
  // true again) never blanks an already-rendered panel.
  const [bootstrapped, setBootstrapped] = useState(false);
  // Rust underglow on the mobile tab bar: full while a finger drags the page
  // down, dimmed to half while the finger rests, gone the moment it lifts.
  const [navGlow, setNavGlow] = useState<"off" | "dim" | "full">("off");
  // Top header glow: a faint rust bloom that melts DOWN from the top edge into
  // the bar while a finger drags the page UP (mirror of the bottom underglow).
  const [headerGlow, setHeaderGlow] = useState<"off" | "on" | "held">("off");
  // Route-change flash: both glows bloom in ("in") then melt out ("out") on every
  // mobile page redirect — a quick cinematic transition. Overrides scroll states.
  const [pagePulse, setPagePulse] = useState<"in" | "out" | null>(null);
  const firstRouteRef = useRef(true); // skip the pulse on the very first render
  // True from finger-lift until the next touch: makes both glows melt away with a
  // long, smooth fade on release (vs the snappy off used mid-scroll).
  const [releasing, setReleasing] = useState(false);
  // Bottom-bar tap feedback: a quick bright flash that settles to dim then fades,
  // fired on every nav-bar press — even when the tab is the page already open (so
  // no route change / pagePulse happens). Overrides the scroll-driven glow.
  const [navTap, setNavTap] = useState<"in" | "out" | null>(null);
  const navTapTimers = useRef<number[]>([]);
  const flashNav = () => {
    navTapTimers.current.forEach((id) => window.clearTimeout(id));
    setNavTap("in");
    navTapTimers.current = [
      window.setTimeout(() => setNavTap("out"), 130),
      window.setTimeout(() => setNavTap(null), 960),
    ];
  };
  useEffect(() => () => navTapTimers.current.forEach((id) => window.clearTimeout(id)), []);
  const isMobile = useIsMobile();
  // The bespoke "More" sheet bypasses Radix/vaul — lock the page behind it so it
  // can't scroll or fling-bleed while the sheet is open.
  useBodyScrollLock(moreOpen);
  const location = useLocation();
  const navigate = useNavigate();
  const { me, loading: meLoading, error: meError, refresh: refreshMe, can } = useOrganizer();
  const { loading: gateLoading, denied } = useVendorAccessGate();
  const { language, setLanguage, t } = useLanguage();
  const currentLang = PANEL_LANGUAGES.find((l) => l.value === language) ?? PANEL_LANGUAGES[0];
  const organizerName = localStorage.getItem("organizerName") || me?.user.displayName || t("layout.organizerFallback");
  const organizerEmail = localStorage.getItem("organizerEmail") || me?.user.email || "";
  // Uploaded org logo for the avatar — localStorage copy bridges the gap until /organizer/me settles.
  const organizerLogo = me?.org.logoUrl ?? localStorage.getItem("organizerLogo");
  const publicProfileUrl = me?.org.publicProfileUrl;
  const demoMode = isOrganizerDemoMode();

  const allowedLinks = sidebarLinks.filter((l) => can(l.module, "view"));
  // Dashboard is pulled out of the scrolling nav so it can live inside the
  // "Control room" header box; the rest stay in the list below Create event.
  const dashboardLink = allowedLinks.find((l) => l.module === "dashboard");
  const navLinks = allowedLinks.filter(
    (l) => l.module !== "dashboard" && !SIDEBAR_FOOTER_HREFS.includes(l.href)
  );
  // Decoupled desktop footer: Seat Studio (hero card) + Settings/Audit (utility pills).
  const seatStudioLink = allowedLinks.find((l) => l.href === "/vendor/seat-maps");
  const utilityLinks = allowedLinks.filter(
    (l) => l.href === "/vendor/settings" || l.href === "/vendor/audit-log"
  );
  // Mobile "More" sheet mirrors that desktop split: the primary modules fill the
  // tile grid, and the same Settings/Audit/Seat-Studio trio is pulled out below
  // into its own distinguished "utilities + studio" footer.
  const moreGridLinks = allowedLinks.filter((l) => !SIDEBAR_FOOTER_HREFS.includes(l.href));
  const mobileTabs = MOBILE_TAB_MODULES
    .map((m) => allowedLinks.find((l) => l.module === m))
    .filter(Boolean) as typeof sidebarLinks;
  const canCreate = can("events", "edit");

  // Gated panel: the auth guard guarantees a session before this layout renders,
  // so there is nothing to establish here.

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  // While the account box is open the language switcher is visually gone, so make
  // it truly `inert` — non-focusable, non-clickable, hidden from assistive tech —
  // so keyboard/screen-reader users can't land on the invisible control. `inert`
  // isn't in React 18's prop types yet, hence the imperative toggle.
  useEffect(() => {
    const el = langSwitcherRef.current;
    if (!el) return;
    if (accountMenuOpen) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [accountMenuOpen]);

  // Warm every allowed panel chunk during idle time after first paint, so the first
  // click on each panel is instant — no download sitting on the click's critical path.
  // Restricted to allowed panels so we never fetch code the user can't open.
  useEffect(() => {
    const warm = () =>
      sidebarLinks.forEach((l) => {
        if (can(l.module, "view")) prefetchByModule[l.module]?.();
      });
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm);
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 1500);
    return () => window.clearTimeout(id);
  }, [can]);

  // Phones only. Two rust glows, both direction-driven (symmetric twins):
  //   BOTTOM tab bar: lights on ANY downward motion — a fresh drag, an up→down
  //     flip mid-scroll, or a fling still coasting, paused or not. Hold still →
  //     dim; scroll up / reach top / lift → "off". Muted while the finger pulls up.
  //     Forcing past the end (rubber-band stretch) pins it strong while the finger
  //     holds, and it releases to "off" on lift.
  //   TOP header (direction-driven): lights on ANY upward motion — a fresh drag,
  //     a down→up flip mid-scroll, or a fling still coasting — paused or not. It
  //     reads BOTH the finger delta (instant feedback) and the real scroll
  //     direction (so momentum/flips still fire). Hold still → dim ("held");
  //     scroll down / reach top / lift → "off".
  // rAF-throttled + passive to stay off the scroll critical path.
  useEffect(() => {
    if (!isMobile) {
      setNavGlow("off");
      setHeaderGlow("off");
      return;
    }
    let lastY = window.scrollY;
    let ticking = false;
    let touching = false;
    let idle: number | undefined; // bottom: full → dim
    let navOff: number | undefined; // bottom: dim → off once motion stops
    let hold: number | undefined; // top: on → held
    let headerOff: number | undefined; // top: held → off once motion stops
    let lastTouchY = 0;
    let fingerDir: "up" | "down" | null = null; // page direction from the finger
    let stretching = false; // finger pulling past the bottom edge (rubber-band)
    let navVel = 0; // smoothed downward speed (px/frame) — gates full vs dim
    // Below this smoothed speed the move counts as a deliberate crawl, so the
    // bottom glow stays calm at "dim" instead of flickering up to "full".
    const NAV_STRONG = 3.5;
    // True once the page can't scroll any further down — i.e. the finger is
    // stretching past the end. Small tolerance covers sub-pixel rounding.
    const atBottom = () =>
      window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 2;
    // Pin the bottom glow strong with no settle timers — used while the finger
    // holds an overscroll stretch so it stays bright until release.
    const holdNavFull = () => {
      window.clearTimeout(idle);
      window.clearTimeout(navOff);
      setNavGlow("full");
    };
    // Light the bottom glow for a downward move, then let it settle toward off.
    // "strong" (normal-speed scroll) → "full"; a slow crawl stays at "dim" so it
    // never flickers between the two. While a finger is down it parks at "dim";
    // once the page coasts on its own it fades fully out after the motion stops.
    const lightNav = (strong: boolean) => {
      window.clearTimeout(navOff);
      setNavGlow(strong ? "full" : "dim");
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        setNavGlow("dim");
        if (!touching) {
          window.clearTimeout(navOff);
          navOff = window.setTimeout(() => setNavGlow("off"), 200);
        }
      }, 90);
    };
    // Instant touch feedback: make the glow at least visible without forcing it
    // strong (the scroll handler decides full vs dim from real speed) and without
    // downgrading an already-strong glow.
    const primeNav = () => {
      window.clearTimeout(navOff);
      setNavGlow((g) => (g === "off" ? "dim" : g));
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        setNavGlow("dim");
        if (!touching) {
          window.clearTimeout(navOff);
          navOff = window.setTimeout(() => setNavGlow("off"), 200);
        }
      }, 90);
    };
    const dropNav = () => {
      window.clearTimeout(idle);
      window.clearTimeout(navOff);
      setNavGlow("off");
    };
    // Light the top glow for an upward move, then let it settle: on → held → off.
    // While a finger is still down it parks at "held"; once the page is coasting
    // on its own (no finger) it fades fully out after the motion stops.
    const lightHeader = () => {
      window.clearTimeout(headerOff);
      setHeaderGlow("on");
      window.clearTimeout(hold);
      hold = window.setTimeout(() => {
        setHeaderGlow("held");
        if (!touching) {
          window.clearTimeout(headerOff);
          headerOff = window.setTimeout(() => setHeaderGlow("off"), 200);
        }
      }, 140);
    };
    const dropHeader = () => {
      window.clearTimeout(hold);
      window.clearTimeout(headerOff);
      setHeaderGlow("off");
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY;
        const dy = y - lastY;
        lastY = y;
        // Bottom glow tracks the real scroll direction, so ANY downward motion
        // lights it — a fresh drag, an up→down flip mid-scroll, or a fling still
        // coasting, paused or not. Muted only while the finger pulls the page up.
        if (stretching) {
          holdNavFull(); // pinned strong while the finger stretches past the end
        } else if (dy > 1 && y > 6 && fingerDir !== "up") {
          // Smooth the per-frame speed (EMA) so a single small frame can't drop a
          // fast scroll to dim, and a deliberate crawl never spikes up to full.
          navVel = navVel * 0.55 + dy * 0.45;
          lightNav(navVel >= NAV_STRONG);
        } else if (dy < -1 || y <= 6) {
          navVel = 0;
          dropNav();
        }
        // Top glow tracks the real scroll direction, so ANY upward motion lights
        // it — a fresh drag, a down→up flip mid-scroll, or a fling still coasting,
        // paused or not. Scrolling down or reaching the top turns it off.
        if (dy < -1 && y > 6) {
          lightHeader();
        } else if (dy > 1 || y <= 6) {
          dropHeader();
        }
      });
    };
    const onTouchStart = (e: TouchEvent) => {
      touching = true;
      fingerDir = null;
      stretching = false;
      setReleasing(false); // a new touch → back to snappy, scroll-driven fades
      lastTouchY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const ty = e.touches[0]?.clientY ?? lastTouchY;
      const tdy = ty - lastTouchY; // >0 finger moving DOWN → page scrolls UP
      if (tdy > 0.6) {
        fingerDir = "up";
        stretching = false;
        lastTouchY = ty;
        dropNav();
        lightHeader(); // instant feedback, even before the scroll registers
      } else if (tdy < -0.6) {
        fingerDir = "down";
        lastTouchY = ty;
        dropHeader();
        if (atBottom()) {
          // Forcing past the end (rubber-band stretch): pin the glow strong and
          // keep it there while the finger holds; release fades it (onTouchEnd).
          stretching = true;
          holdNavFull();
        } else {
          stretching = false;
          primeNav(); // instant appear; onScroll picks full vs dim from real speed
        }
      }
      // sub-pixel jitter: leave lastTouchY anchored so a still finger reads held
    };
    const onTouchEnd = () => {
      touching = false;
      fingerDir = null;
      stretching = false;
      setReleasing(true); // melt away with a long, smooth fade on lift
      // Don't kill either glow outright: a fling may still be coasting. Fade them
      // shortly; any continued scroll re-lights the matching side via onScroll.
      window.clearTimeout(navOff);
      navOff = window.setTimeout(() => setNavGlow("off"), 220);
      window.clearTimeout(headerOff);
      headerOff = window.setTimeout(() => setHeaderGlow("off"), 220);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.clearTimeout(idle);
      window.clearTimeout(navOff);
      window.clearTimeout(hold);
      window.clearTimeout(headerOff);
    };
  }, [isMobile]);

  // Mobile only: flash both rust glows on every route change — a quick bloom in
  // then a smooth melt out — as a cinematic transition between pages. Runs via
  // pagePulse so it overrides the scroll-driven states (a scroll-to-top on the
  // new page can't cut it short). Skipped on the very first render.
  useEffect(() => {
    if (!isMobile) return;
    if (firstRouteRef.current) {
      firstRouteRef.current = false;
      return;
    }
    setPagePulse("in");
    const tOut = window.setTimeout(() => setPagePulse("out"), 220);
    const tEnd = window.setTimeout(() => setPagePulse(null), 740);
    return () => {
      window.clearTimeout(tOut);
      window.clearTimeout(tEnd);
    };
  }, [location.pathname, isMobile]);

  const isActive = (path: string) => {
    if (path === "/vendor/dashboard") {
      return location.pathname === path || location.pathname === "/vendor" || location.pathname === "/vendor/";
    }
    return location.pathname.startsWith(path);
  };

  const searchPool = globalSearch
    ? allowedLinks.filter((l) => t(l.label).toLowerCase().includes(globalSearch.toLowerCase()))
    : allowedLinks;

  useEffect(() => {
    if (!meLoading) setBootstrapped(true);
  }, [meLoading]);

  const showMainSpinner = Boolean(getOrganizerToken() && meLoading && !bootstrapped);
  // Maps the three glow states to opacity + a per-state transition speed so the
  // glow tracks the finger tightly: it snaps ON fast, settles to dim quickly,
  // and melts away on lift in a touch longer (smooth, not abrupt).
  const navGlowClass =
    pagePulse === "in"
      ? "opacity-100 duration-200"
      : pagePulse === "out"
        ? "opacity-0 duration-500"
        : navTap === "in"
          ? "opacity-100 duration-150"
          : navTap === "out"
            ? "opacity-0 duration-[820ms]"
            : navGlow === "full"
              ? "opacity-100 duration-100"
              : navGlow === "dim"
                ? "opacity-50 duration-150"
                : releasing
                  ? "opacity-0 duration-700"
                  : "opacity-0 duration-200";
  // Top glow eases in very faint while dragging up, dims further when the finger
  // holds still, then melts away slowly on lift/reverse.
  const headerGlowClass =
    pagePulse === "in"
      ? "opacity-60 duration-200"
      : pagePulse === "out"
        ? "opacity-0 duration-500"
        : headerGlow === "on"
          ? "opacity-[0.68] duration-300"
          : headerGlow === "held"
            ? "opacity-[0.42] duration-500"
            : releasing
              ? "opacity-0 duration-1000"
              : "opacity-0 duration-700";

  // One row per language — reused by both the standalone switcher and the
  // in-box submenu so they stay perfectly in sync. Active language gets a check.
  const renderLangItems = () =>
    PANEL_LANGUAGES.map((l) => (
      <DropdownMenuItem
        key={l.value}
        onClick={() => setLanguage(l.value)}
        className="gap-2.5 text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
      >
        <span className="inline-flex h-5 w-7 flex-shrink-0 items-center justify-center rounded-[5px] border border-[#F6F6D6]/10 bg-[#F6F6D6]/5 text-[10px] font-semibold tracking-wide text-[#DCDCB0]">
          {l.short}
        </span>
        <span className="flex-1">{l.label}</span>
        {language === l.value && <Check className="h-4 w-4 flex-shrink-0 text-[#DCDCB0]" />}
      </DropdownMenuItem>
    ));

  const handleSignOut = async () => {
    try {
      await logoutOrganizerSession();
    } catch {
      // Best-effort server-side revoke — always clear locally regardless.
    }
    clearOrganizerSession();
    localStorage.removeItem("organizerLogo");
    // Hard navigation wipes in-memory state; send the user to the external sign-in page.
    clearRedirectGuard();
    window.location.assign(buildOrganizerAuthUrl());
  };

  const sidebarContent = () => (
    <>
      <div className={cn("p-4 border-b border-[#E8E8C4]/10", !sidebarOpen && "px-2")}>
        <div className={cn("flex items-center gap-3", !sidebarOpen && "justify-center")}>
          <img
            src={ORG_EMBLEM}
            alt=""
            className="h-12 w-12 object-contain opacity-95 drop-shadow-[3px_4px_9px_rgba(170,44,31,0.55)]"
          />
          {sidebarOpen && (
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9C9A4]/70">{t("layout.organizerEyebrow")}</p>
              <p className="text-sm font-semibold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
                {t("layout.controlRoom")}
              </p>
            </div>
          )}
        </div>

        {dashboardLink && (
          <Link
            to={dashboardLink.href}
            onPointerEnter={() => prefetchByModule.dashboard?.()}
            onFocus={() => prefetchByModule.dashboard?.()}
            className={cn(
              "mt-3 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200",
              isActive(dashboardLink.href)
                ? "vendor-sidebar-link-active font-medium"
                : "text-[#9C9C78] hover:text-[#E8E8C4] hover:bg-[#F6F6D6]/[0.04]",
              !sidebarOpen && "justify-center px-2"
            )}
            title={!sidebarOpen ? t(dashboardLink.label) : undefined}
          >
            <dashboardLink.icon className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && <span className="font-light tracking-wide">{t(dashboardLink.label)}</span>}
            {sidebarOpen && isActive(dashboardLink.href) && (
              <span className="ml-auto h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#AA2C1F] shadow-[0_0_6px_rgba(170,44,31,0.85)]" />
            )}
          </Link>
        )}
      </div>

      {canCreate && (
        <div className="p-3">
          <Link
            to="/vendor/events/create"
            onPointerEnter={() => prefetchByModule.events?.()}
            onFocus={() => prefetchByModule.events?.()}
          >
            <Button
              className={cn(
                "w-full h-11 bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] hover:opacity-90 border-0 text-[#13130D] font-semibold shadow-[inset_0_-3px_8px_rgba(0,0,0,0.25),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.32),0_8px_24px_rgba(0,0,0,0.65)]",
                !sidebarOpen && "px-0 justify-center"
              )}
            >
              <Plus className="h-4 w-4" />
              {sidebarOpen && <span className="ml-2 text-sm font-medium">{t("layout.createEvent")}</span>}
            </Button>
          </Link>
        </div>
      )}

      <nav className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            to={link.href}
            onPointerEnter={() => prefetchByModule[link.module]?.()}
            onFocus={() => prefetchByModule[link.module]?.()}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200",
              isActive(link.href)
                ? "vendor-sidebar-link-active font-medium"
                : "text-[#9C9C78] hover:text-[#E8E8C4] hover:bg-[#F6F6D6]/[0.04]",
              !sidebarOpen && "justify-center px-2"
            )}
            title={!sidebarOpen ? t(link.label) : undefined}
          >
            <link.icon className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && <span className="font-light tracking-wide">{t(link.label)}</span>}
            {sidebarOpen && isActive(link.href) && (
              <span className="ml-auto h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#AA2C1F] shadow-[0_0_6px_rgba(170,44,31,0.85)]" />
            )}
          </Link>
        ))}
      </nav>

      {demoMode && sidebarOpen && (
        <div className="mx-3 mb-3 p-3 rounded-xl bg-[#F6F6D6]/15 border border-[#DCDCB0]/20 text-xs text-[#E8E8C4]/90">
          <p className="font-medium text-[#F6F6D6] flex items-center gap-1.5 mb-1">
            <Sparkles className="h-3.5 w-3.5 text-[#DCDCB0]" /> {t("layout.demoTitle")}
          </p>
          <p className="font-light leading-relaxed">{t("layout.demoBody")}</p>
        </div>
      )}

      {/* ── Decoupled footer: Seat Studio hero card + Settings/Audit utilities ──
          Pinned to the sidebar floor and split off from the scrolling nav above by
          a hairline divider so these "rarely-but-deliberately" destinations read as
          their own group. Seat Studio gets a premium card treatment. */}
      {(seatStudioLink || utilityLinks.length > 0) && (
        <div
          className={cn(
            "relative mt-auto border-t border-[#E8E8C4]/10 pt-3",
            sidebarOpen ? "px-3 pb-3" : "px-2 pb-3"
          )}
        >
          {/* Mirror of the Seat Studio corner bloom, from the opposite side: a warm
              rust glow rising off the panel's bottom border. It blooms up across the
              utilities + studio trio, then fades to nothing before the divider so a
              soft empty gap sits between this bloom and the nav above. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[82%] bg-gradient-to-t from-[#AA2C1F]/20 via-[#AA2C1F]/[0.06] to-transparent"
          />
          <div className="relative z-10 space-y-2">
          {seatStudioLink && (
            <Link
              to={seatStudioLink.href}
              onPointerEnter={() => prefetchByModule[seatStudioLink.module]?.()}
              onFocus={() => prefetchByModule[seatStudioLink.module]?.()}
              title={!sidebarOpen ? t(seatStudioLink.label) : undefined}
              className={cn(
                "group relative flex items-center gap-2.5 overflow-hidden rounded-xl border p-2.5 transition-all duration-200",
                isActive(seatStudioLink.href)
                  ? "border-[#AA2C1F]/55 bg-gradient-to-br from-[#3A0D0A]/75 to-[#0A0A06] shadow-[0_0_18px_rgba(170,44,31,0.30),inset_0_1px_0_rgba(246,246,214,0.07)]"
                  : "border-[#DCDCB0]/18 bg-gradient-to-br from-[#1A1A10] to-[#080805] hover:border-[#DCDCB0]/35 hover:shadow-[0_0_16px_rgba(170,44,31,0.22)]",
                !sidebarOpen && "justify-center p-2"
              )}
            >
              {/* warm corner bloom — gives the card a lit, "studio" feel */}
              <span
                aria-hidden
                className="pointer-events-none absolute -right-7 -top-9 h-16 w-16 rounded-full bg-[#AA2C1F]/25 blur-2xl transition-opacity duration-300 group-hover:opacity-80"
              />
              <span className="relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_8px_rgba(0,0,0,0.5)]">
                <seatStudioLink.icon className="h-4 w-4" />
              </span>
              {sidebarOpen && (
                <span className="relative min-w-0 flex-1">
                  <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#D98A4E]">
                    {t("layout.seatStudioTag")}
                  </span>
                  <span className="block truncate text-sm font-medium text-[#F6F6D6]">
                    {t(seatStudioLink.short || seatStudioLink.label)}
                  </span>
                </span>
              )}
              {sidebarOpen && (
                <Sparkles className="relative h-3.5 w-3.5 flex-shrink-0 text-[#DCDCB0]/70 transition-transform duration-200 group-hover:scale-110" />
              )}
            </Link>
          )}

          {utilityLinks.length > 0 && (
            <div className={cn("grid gap-1.5", sidebarOpen ? "grid-cols-2" : "grid-cols-1")}>
              {utilityLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  onPointerEnter={() => prefetchByModule[link.module]?.()}
                  onFocus={() => prefetchByModule[link.module]?.()}
                  title={!sidebarOpen ? t(link.label) : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-all duration-200",
                    isActive(link.href)
                      ? "vendor-sidebar-link-active font-medium"
                      : "text-[#9C9C78] hover:text-[#E8E8C4] hover:bg-[#F6F6D6]/[0.04]",
                    !sidebarOpen && "justify-center px-2"
                  )}
                >
                  <link.icon className="h-4 w-4 flex-shrink-0" />
                  {sidebarOpen && (
                    <span className="truncate font-light tracking-wide">{t(link.short || link.label)}</span>
                  )}
                </Link>
              ))}
            </div>
          )}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen vendor-organizer-console flex flex-col relative">
      <div className="vendor-console-glow" aria-hidden />

      <header className="sticky top-0 z-50 border-b border-[#E8E8C4]/10 bg-[#050503] md:bg-[#050503]/85 backdrop-blur-xl h-[3.75rem] flex items-center px-3 sm:px-4 gap-3 shadow-[0_14px_30px_-16px_rgba(0,0,0,0.85)] md:shadow-none">
        {/* Mobile: glowing seam below the header so it floats above the scrolling
            content (mirrors the bottom-bar underglow). Thin rust hairline + a soft
            cream bloom fading down past the edge. */}
        <span
          aria-hidden
          className="md:hidden pointer-events-none absolute inset-x-0 top-full z-0 h-px bg-gradient-to-r from-transparent via-[#AA2C1F]/70 to-transparent shadow-[0_0_10px_2px_rgba(170,44,31,0.45)] [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)]"
        />
        <span
          aria-hidden
          className="md:hidden pointer-events-none absolute inset-x-0 top-full z-0 h-7 bg-gradient-to-b from-[#E5D4CC]/[0.07] via-[#E5D4CC]/[0.02] to-transparent"
        />
        {/* Mobile: scroll-UP rust glow blooming DOWN from the top edge into the
            bar — the upside-down twin of the bottom-bar underglow. Very dim, and
            only while a finger drags the page up. Sits at -z-10 so it floats over
            the solid header bg but stays behind the logo/avatar/wordmark. */}
        <span
          aria-hidden
          className={cn(
            "md:hidden pointer-events-none absolute inset-x-0 top-0 -z-10 h-12 bg-gradient-to-b from-[#AA2C1F]/[0.09] via-[#AA2C1F]/[0.025] to-transparent transition-opacity ease-out motion-reduce:transition-none",
            headerGlowClass
          )}
        />
        <span
          aria-hidden
          className={cn(
            "md:hidden pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-[#AA2C1F]/30 to-transparent shadow-[0_0_6px_1px_rgba(170,44,31,0.18)] transition-opacity ease-out motion-reduce:transition-none",
            headerGlowClass
          )}
        />
        {/* Mobile: emblem + wordmark (navigation lives in the bottom bar). */}
        <div className="md:hidden flex items-center gap-2.5 min-w-0">
          <span className="relative inline-flex flex-shrink-0">
            <img
              src={ORG_EMBLEM}
              alt=""
              className="h-11 w-11 object-contain drop-shadow-[3px_4px_9px_rgba(170,44,31,0.55)]"
            />
            <span
              className="absolute left-0 top-0 h-1.5 w-1.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#7A201A,#4A0F0B_60%,#2A0806)] ring-1 ring-[#050503] shadow-[inset_0_0.5px_0.5px_rgba(255,255,255,0.3),inset_0_-0.5px_1px_rgba(0,0,0,0.7),0_0.5px_1px_rgba(0,0,0,0.55)]"
              aria-hidden
            />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9C9A4]/70 leading-none">{t("layout.organizerEyebrow")}</p>
            <p className="text-sm font-semibold text-[#F6F6D6] truncate" style={{ fontFamily: ORG_DISPLAY }}>
              {t("layout.controlRoom")}
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="hidden md:flex h-9 w-9 text-[#C9C9A4] hover:text-[#F6F6D6] hover:bg-[#F6F6D6]/5"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")} />
        </Button>

        <div className="flex-1 max-w-md relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6E54]" />
          <Input
            placeholder={t("layout.searchPlaceholder")}
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="pl-9 h-10 bg-black/25 border-[#E8E8C4]/12 text-[#F6F6D6] placeholder:text-[#6E6E54] focus:border-[#DCDCB0]/50 focus:ring-0 rounded-xl"
          />
          {globalSearch && searchPool.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 vendor-panel rounded-xl z-50 py-1 shadow-2xl">
              {searchPool.map((link) => (
                <button
                  key={link.href}
                  type="button"
                  onClick={() => {
                    navigate(link.href);
                    setGlobalSearch("");
                  }}
                  onPointerEnter={() => prefetchByModule[link.module]?.()}
                  onFocus={() => prefetchByModule[link.module]?.()}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-[#E8E8C4] hover:bg-[#F6F6D6]/5 transition-colors"
                >
                  <link.icon className="h-4 w-4 text-[#F6F6D6]" />
                  {t(link.label)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1" />

        {/* Standalone language switcher — plain text beside the avatar. It melts
            away (fade + shrink + drift + blur) the moment the account box opens,
            then glides back when it closes. Kept mounted so the transition plays
            both ways; while hidden it's marked aria-hidden and toggled `inert`
            (see effect above) so it's fully unreachable. */}
        <div
          ref={langSwitcherRef}
          className={cn(
            "origin-right transition-all duration-300 ease-out motion-reduce:transition-none motion-reduce:duration-0",
            accountMenuOpen
              ? "pointer-events-none translate-x-3 scale-90 opacity-0 blur-[3px]"
              : "translate-x-0 scale-100 opacity-100 blur-0"
          )}
          aria-hidden={accountMenuOpen}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("layout.langAria", { lang: currentLang.label })}
                className="flex items-center gap-1.5 h-9 px-2 rounded-xl text-[#9C9C78] hover:text-[#F6F6D6] hover:bg-[#F6F6D6]/5 transition-colors"
              >
                <Globe className="h-3.5 w-3.5" />
                <span className="text-xs font-medium tracking-wide">{currentLang.short}</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[11rem] vendor-panel border-[#E8E8C4]/15 text-[#E8E8C4]">
              <DropdownMenuLabel className="text-[10px] font-normal uppercase tracking-[0.2em] text-[#9C9C78]">
                {t("layout.language")}
              </DropdownMenuLabel>
              {renderLangItems()}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Mobile: tapping the avatar opens a full-screen account overlay (see
            AccountMenuOverlay, rendered as a sibling of the bottom nav below).
            Desktop keeps the inline Radix dropdown untouched. */}
        <button
          type="button"
          onClick={() => setAccountMenuOpen(true)}
          aria-label={t("layout.accountSettings")}
          className="md:hidden flex h-10 w-10 items-center justify-center rounded-xl text-[#E8E8C4] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
        >
          {organizerLogo ? (
            <img src={organizerLogo} alt="" className="h-8 w-8 rounded-full object-cover shadow-md" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] text-xs font-semibold text-[#13130D] shadow-md">
              {organizerName.charAt(0).toUpperCase()}
            </div>
          )}
        </button>

        <DropdownMenu open={accountMenuOpen && !isMobile} onOpenChange={setAccountMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="hidden md:flex gap-2 h-10 px-2 sm:px-3 text-[#E8E8C4] hover:text-[#F6F6D6] hover:bg-[#F6F6D6]/5 rounded-xl">
              {organizerLogo ? (
                <img src={organizerLogo} alt="" className="w-8 h-8 rounded-full object-cover shadow-md" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] flex items-center justify-center text-[#13130D] font-semibold text-xs shadow-md">
                  {organizerName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-sm font-light max-w-[120px] truncate">{organizerName}</span>
              <ChevronDown className="h-3 w-3 text-[#6E6E54] hidden sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 vendor-panel border-[#E8E8C4]/15 text-[#E8E8C4]">
            <div className="px-3 py-2.5">
              <p className="text-sm font-medium text-[#F6F6D6]">{organizerName}</p>
              <p className="text-xs text-[#9C9C78] truncate">{organizerEmail}</p>
              {me?.user.isRoot && (
                <span className="inline-block mt-1.5 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F6F6D6]/30 text-[#F6F6D6]">
                  {t("layout.rootAccount")}
                </span>
              )}
            </div>
            <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
            <DropdownMenuItem
              onClick={() => navigate("/vendor/account")}
              onMouseEnter={() => prefetchByModule.account?.()}
              className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
            >
              <User className="h-4 w-4 mr-2" /> {t("layout.accountSettings")}
            </DropdownMenuItem>
            {can("settings", "view") && (
              <DropdownMenuItem
                onClick={() => navigate("/vendor/settings")}
                onMouseEnter={() => prefetchByModule.settings?.()}
                className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
              >
                <Settings className="h-4 w-4 mr-2" /> {t("layout.panelSettings")}
              </DropdownMenuItem>
            )}
            {publicProfileUrl && (
              <DropdownMenuItem
                onClick={() => window.open(publicProfileUrl, "_blank", "noopener,noreferrer")}
                className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
              >
                <ExternalLink className="h-4 w-4 mr-2" /> {t("layout.viewPublicProfile")}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="text-[#C9C9A4] focus:bg-[#F6F6D6]/5 focus:text-[#F6F6D6] data-[state=open]:bg-[#F6F6D6]/5 data-[state=open]:text-[#F6F6D6]">
                <Globe className="h-4 w-4 mr-2" /> {t("layout.language")}
                <span className="ml-auto text-xs text-[#9C9C78]">{currentLang.short}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="min-w-[11rem] vendor-panel border-[#E8E8C4]/15 text-[#E8E8C4]">
                {renderLangItems()}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
            <DropdownMenuItem
              onClick={() => void handleSignOut()}
              className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
            >
              <LogOut className="h-4 w-4 mr-2" /> {t("layout.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex flex-1 relative z-[1]">
        <aside
          className={cn(
            "vendor-sidebar-rail hidden md:flex flex-col backdrop-blur-md transition-all duration-300",
            sidebarOpen ? "w-60" : "w-[4.25rem]"
          )}
          style={{ height: "calc(100vh - 3.75rem)", position: "sticky", top: "3.75rem" }}
        >
          {sidebarContent()}
        </aside>

        <main
          className="flex-1 overflow-y-auto pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0"
          style={{ minHeight: "calc(100vh - 3.75rem)" }}
        >
          {showMainSpinner || gateLoading ? (
            <VendorLoading />
          ) : meError && !me ? (
            /* /organizer/me failed but a session exists — don't render an empty,
               permission-blind shell; let the organizer retry the account load. */
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
              <p className="text-lg font-semibold text-[#F6F6D6]">{t("layout.accountLoadFailed")}</p>
              <p className="max-w-md text-sm text-[#A9A983]">{meError}</p>
              <Button onClick={() => void refreshMe()} className="h-11 sm:h-10 bg-primary hover:bg-primary/90">
                {t("layout.retry")}
              </Button>
            </div>
          ) : denied ? (
            <VendorAccessDenied />
          ) : (
            /* Inner content-area boundary. KEYED BY ROUTE MODULE so a freshly-mounted
               boundary shows its fallback instantly under v7_startTransition — the
               sidebar highlight (outside this boundary) commits immediately on click
               while only this pane shows a skeleton during the chunk download.
               Key by module (not pathname) so /events/:id → :id and /vendor → dashboard
               don't needlessly remount. Keep this key on the <Suspense> ONLY — never on
               VendorLayout/OrganizerProvider, or /organizer/me would refetch per nav. */
            <Suspense key={moduleForVendorPath(location.pathname) ?? location.pathname} fallback={<VendorContentLoading />}>
              <Outlet />
            </Suspense>
          )}
        </main>
      </div>

      {/* ── Mobile bottom navigation ─────────────────────────────────────── */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-50 border-t border-[#E8E8C4]/12 bg-[#050503] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-12px_rgba(0,0,0,0.75)]"
        aria-label={t("layout.primaryNav")}
      >
        {/* Always-on blush underglow: a faint cream bloom (the button tone) rising
            from the bottom edge so the bar reads as its own surface, lifted off the
            page content above. Sits behind the scroll-driven rust glow (z-0). */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-14 bg-gradient-to-t from-[#E5D4CC]/[0.08] via-[#E5D4CC]/[0.025] to-transparent"
        />
        {/* Scroll-down rust underglow: a soft bloom rising from the bottom edge
            plus a thin center-weighted glow line. Fades in/out smoothly; sits
            behind the tabs (z-0) so icons stay crisp. */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-0 h-16 bg-gradient-to-t from-[#AA2C1F]/25 via-[#AA2C1F]/[0.06] to-transparent transition-opacity ease-out motion-reduce:transition-none",
            navGlowClass
          )}
        />
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-0 h-px bg-gradient-to-r from-transparent via-[#AA2C1F]/80 to-transparent shadow-[0_0_10px_2px_rgba(170,44,31,0.5)] transition-opacity ease-out motion-reduce:transition-none",
            navGlowClass
          )}
        />
        <div
          className="relative z-10 grid h-16"
          style={{
            gridTemplateColumns: `repeat(${
              (canCreate ? Math.min(mobileTabs.length, 2) + 1 + (mobileTabs.length > 2 ? 1 : 0) : Math.min(mobileTabs.length, 4)) + 1
            }, minmax(0, 1fr))`,
          }}
        >
          {/* Slots: with create permission → 2 tabs + ➕ + 1 tab + More; otherwise up to 4 tabs + More.
              Column count matches the rendered items so restricted users don't get a lopsided bar. */}
          {(canCreate ? mobileTabs.slice(0, 2) : mobileTabs.slice(0, 4)).map((tab) => (
            <MobileTab key={tab.href} tab={tab} active={isActive(tab.href)} onTap={flashNav} />
          ))}

          {canCreate && (
            <Link
              to="/vendor/events/create"
              className="flex flex-col items-center justify-center"
              onPointerEnter={() => prefetchByModule.events?.()}
              onPointerDown={flashNav}
              aria-label={t("layout.createEvent")}
            >
              <span className="relative -mt-5 flex h-12 w-12 items-center justify-center">
                {/* Creative blush halo — a thin #E5D4CC ring that softly breathes
                    outward, drawing the eye to the primary "create" action. */}
                <span
                  aria-hidden
                  className="vendor-fab-halo pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#E5D4CC]/45"
                />
                {/* Static thin blush ring hugging the button. */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute -inset-[3px] rounded-full border border-[#E5D4CC]/45 shadow-[0_0_10px_rgba(229,212,204,0.28)]"
                />
                <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-3px_8px_rgba(0,0,0,0.3),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.35),0_8px_20px_rgba(0,0,0,0.7)] active:translate-y-px">
                  <Plus className="h-6 w-6" strokeWidth={2.5} />
                </span>
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[#C9C9A4]">{t("layout.create")}</span>
            </Link>
          )}

          {canCreate && mobileTabs[2] && (
            <MobileTab tab={mobileTabs[2]} active={isActive(mobileTabs[2].href)} onTap={flashNav} />
          )}

          <button
            type="button"
            onPointerDown={flashNav}
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
              moreOpen ? "text-[#E5D4CC]" : "text-[#9C9C78] active:text-[#E8E8C4]"
            )}
            aria-label={t("layout.moreSections")}
          >
            <LayoutGrid className="h-5 w-5" />
            {t("layout.more")}
          </button>
        </div>
      </nav>

      {/* ── Mobile-only full-screen account overlay (opened by header avatar) ── */}
      {isMobile && (
        <AccountMenuOverlay
          isOpen={accountMenuOpen}
          onClose={() => setAccountMenuOpen(false)}
          organizerName={organizerName}
          organizerEmail={organizerEmail}
          organizerLogo={organizerLogo}
          isRoot={Boolean(me?.user.isRoot)}
          publicProfileUrl={publicProfileUrl}
          canViewSettings={can("settings", "view")}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {/* ── "More" sheet: every module as a big tappable tile ─────────────── */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm animate-in fade-in-0 duration-150"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-[#0B0B07] border-t border-[#E8E8C4]/12 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-1/2 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E8E8C4]/20" aria-hidden />
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
                {t("layout.allSections")}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-[#9C9C78]"
                onClick={() => setMoreOpen(false)}
                aria-label={t("layout.close")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2.5">
              {/* Primary modules — the everyday destinations. Boxes flex to fit the
                  viewport so the whole sheet stays on-screen without scrolling. */}
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {moreGridLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setMoreOpen(false)}
                    onPointerEnter={() => prefetchByModule[link.module]?.()}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-2xl border py-3 px-2 text-center transition-colors",
                      isActive(link.href)
                        ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC]"
                        : "border-[#E8E8C4]/10 bg-black/30 text-[#C9C9A4] active:bg-[#F6F6D6]/5"
                    )}
                  >
                    <link.icon className="h-[1.15rem] w-[1.15rem]" />
                    <span className="text-[11px] font-medium leading-tight">{t(link.short || link.label)}</span>
                  </Link>
                ))}
              </div>

              {/* ── Distinguished footer: Seat Studio hero + Settings/Audit utilities ──
                  Same trio the desktop sidebar pins to its floor, broken out of the
                  grid into its own lit "utilities + studio" panel so these
                  rarely-but-deliberately destinations read as a group apart. */}
              {(seatStudioLink || utilityLinks.length > 0) && (
                <div className="relative overflow-hidden rounded-2xl border border-[#DCDCB0]/12 bg-gradient-to-b from-[#140E0B]/70 to-[#0A0A06] p-2.5">
                  {/* warm rust bloom rising off the panel floor — ties the trio together */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-[#AA2C1F]/16 via-[#AA2C1F]/[0.05] to-transparent"
                  />
                  <div className="relative space-y-2">
                    <p className="flex items-center gap-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D98A4E]">
                      <Sparkles className="h-3 w-3" />
                      {t("layout.utilitiesStudio")}
                    </p>

                    {seatStudioLink && (
                      <Link
                        to={seatStudioLink.href}
                        onClick={() => setMoreOpen(false)}
                        onPointerEnter={() => prefetchByModule[seatStudioLink.module]?.()}
                        className={cn(
                          "group relative flex items-center gap-2.5 overflow-hidden rounded-xl border p-2.5 transition-colors",
                          isActive(seatStudioLink.href)
                            ? "border-[#AA2C1F]/55 bg-gradient-to-br from-[#3A0D0A]/75 to-[#0A0A06]"
                            : "border-[#DCDCB0]/18 bg-gradient-to-br from-[#1A1A10] to-[#080805] active:border-[#DCDCB0]/35"
                        )}
                      >
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -right-8 -top-10 h-20 w-20 rounded-full bg-[#AA2C1F]/25 blur-2xl"
                        />
                        <span className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_8px_rgba(0,0,0,0.5)]">
                          <seatStudioLink.icon className="h-[1.15rem] w-[1.15rem]" />
                        </span>
                        <span className="relative min-w-0 flex-1">
                          <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#D98A4E]">
                            {t("layout.seatStudioTag")}
                          </span>
                          <span className="block truncate text-sm font-semibold text-[#F6F6D6]">
                            {t(seatStudioLink.label)}
                          </span>
                        </span>
                        <Sparkles className="relative h-4 w-4 flex-shrink-0 text-[#DCDCB0]/70 transition-transform duration-200 group-active:scale-110" />
                      </Link>
                    )}

                    {utilityLinks.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {utilityLinks.map((link) => (
                          <Link
                            key={link.href}
                            to={link.href}
                            onClick={() => setMoreOpen(false)}
                            onPointerEnter={() => prefetchByModule[link.module]?.()}
                            className={cn(
                              "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors",
                              isActive(link.href)
                                ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC]"
                                : "border-[#E8E8C4]/10 bg-black/30 text-[#C9C9A4] active:bg-[#F6F6D6]/5"
                            )}
                          >
                            <link.icon className="h-4 w-4 flex-shrink-0" />
                            <span className="truncate">{t(link.short || link.label)}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {canCreate && (
              <Link to="/vendor/events/create" className="block mt-2.5" onClick={() => setMoreOpen(false)}>
                <Button className="w-full h-11 text-sm bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] hover:opacity-90 border-0 text-[#13130D] font-semibold shadow-[inset_0_-3px_8px_rgba(0,0,0,0.25),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.32),0_8px_24px_rgba(0,0,0,0.65)]">
                  <Plus className="h-5 w-5 mr-2" /> {t("layout.createEvent")}
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
      <AssistantWidget />
    </div>
  );
}

// Mobile-only account menu: a full-screen overlay that mounts at opacity 0 and
// fades/slides in on the next frame (see `visible`). Two stacked fixed layers — a
// blurred see-through backdrop button + a pointer-events-none content layer whose
// interactive bits opt back in individually. Mirrors the desktop avatar dropdown's
// actions (account, panel settings, public profile, language, sign out).
function AccountMenuOverlay({
  isOpen,
  onClose,
  organizerName,
  organizerEmail,
  organizerLogo,
  isRoot,
  publicProfileUrl,
  canViewSettings,
  onSignOut,
}: {
  isOpen: boolean;
  onClose: () => void;
  organizerName: string;
  organizerEmail: string;
  organizerLogo?: string | null;
  isRoot: boolean;
  publicProfileUrl?: string;
  canViewSettings: boolean;
  onSignOut: () => void;
}) {
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  // Mount at opacity 0, flip `visible` on the next frame so the CSS transition runs.
  useEffect(() => {
    if (!isOpen) {
      setVisible(false);
      return;
    }
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  // Dismiss on any page scroll (matches the panel's other transient sheets).
  useEffect(() => {
    if (!isOpen) return;
    const onScroll = () => onClose();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const rows: { key: string; icon: LucideIcon; label: string; onClick: () => void }[] = [
    { key: "account", icon: User, label: t("layout.accountSettings"), onClick: () => go("/vendor/account") },
  ];
  if (canViewSettings) {
    rows.push({ key: "settings", icon: Settings, label: t("layout.panelSettings"), onClick: () => go("/vendor/settings") });
  }
  if (publicProfileUrl) {
    rows.push({
      key: "public",
      icon: ExternalLink,
      label: t("layout.viewPublicProfile"),
      onClick: () => {
        onClose();
        window.open(publicProfileUrl, "_blank", "noopener,noreferrer");
      },
    });
  }

  // Per-item staggered fade — each row waits a touch longer than the last.
  const itemStyle = (i: number): CSSProperties => ({
    opacity: visible ? 1 : 0,
    transitionProperty: "opacity",
    transitionDuration: "0.45s",
    transitionTimingFunction: "ease-out",
    transitionDelay: `${i * 60}ms`,
  });

  return (
    <div className="md:hidden fixed inset-0 z-[200]">
      {/* Backdrop: a full-size button that closes the menu. Heavy blur + saturate +
          low dark tint keeps the page visible but frosted behind the menu. */}
      <button
        type="button"
        className={cn(
          "absolute inset-0 h-full w-full cursor-default border-0 p-0 bg-black/40 backdrop-blur-2xl backdrop-saturate-150 transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
        aria-label={t("layout.close")}
      />
      <div className="absolute inset-0 flex flex-col pointer-events-none overflow-hidden">
        {/* Header strip — logo + close, slides/fades in with the content. */}
        <div
          className={cn(
            "flex h-[3.75rem] items-center justify-between border-b border-[#E8E8C4]/10 bg-[#050503]/40 px-3 backdrop-blur-md transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none",
            visible ? "translate-y-0 opacity-100" : "-translate-y-5 opacity-0"
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={ORG_EMBLEM}
              alt=""
              className="h-10 w-10 flex-shrink-0 object-contain drop-shadow-[3px_4px_9px_rgba(170,44,31,0.55)]"
            />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9C9A4]/70 leading-none">
                {t("layout.organizerEyebrow")}
              </p>
              <p className="truncate text-sm font-semibold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
                {t("layout.controlRoom")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("layout.close")}
            className="pointer-events-auto flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[#C9C9A4] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Centered, staggered menu. */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto mb-2 flex flex-col items-center text-center" style={itemStyle(0)}>
            {organizerLogo ? (
              <img
                src={organizerLogo}
                alt=""
                className="mb-3 h-16 w-16 rounded-full object-cover shadow-[0_0_0_1px_rgba(170,44,31,0.5),0_8px_24px_rgba(0,0,0,0.65)]"
              />
            ) : (
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#F6F6D6] to-[#DCDCB0] text-xl font-semibold text-[#13130D] shadow-[0_0_0_1px_rgba(170,44,31,0.5),0_8px_24px_rgba(0,0,0,0.65)]">
                {organizerName.charAt(0).toUpperCase()}
              </div>
            )}
            <p className="text-base font-semibold text-[#F6F6D6]">{organizerName}</p>
            {organizerEmail && <p className="mt-0.5 max-w-[16rem] truncate text-xs text-[#9C9C78]">{organizerEmail}</p>}
            {isRoot && (
              <span className="mt-2 inline-block rounded-full bg-[#F6F6D6]/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#F6F6D6]">
                {t("layout.rootAccount")}
              </span>
            )}
          </div>

          {rows.map((row, i) => (
            <button
              key={row.key}
              type="button"
              onClick={row.onClick}
              style={itemStyle(i + 1)}
              className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-[#E8E8C4]/10 bg-black/30 px-4 py-3.5 text-sm font-light tracking-wide text-[#C9C9A4] transition-colors active:bg-[#F6F6D6]/5"
            >
              <row.icon className="h-4 w-4 flex-shrink-0 text-[#DCDCB0]" />
              <span className="flex-1 text-left">{row.label}</span>
            </button>
          ))}

          <div
            className="pointer-events-auto w-full max-w-sm rounded-2xl border border-[#E8E8C4]/10 bg-black/30 px-4 py-3"
            style={itemStyle(rows.length + 1)}
          >
            <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9C9C78]">
              <Globe className="h-3.5 w-3.5" /> {t("layout.language")}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PANEL_LANGUAGES.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => setLanguage(l.value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors",
                    language === l.value
                      ? "border-[#AA2C1F]/45 bg-[#3A0D0A]/50 text-[#E5D4CC]"
                      : "border-[#E8E8C4]/10 bg-black/20 text-[#C9C9A4] active:bg-[#F6F6D6]/5"
                  )}
                >
                  {language === l.value && <Check className="h-3 w-3 flex-shrink-0" />}
                  {l.short}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            style={itemStyle(rows.length + 2)}
            className="pointer-events-auto mt-1 flex w-full max-w-sm items-center justify-center gap-2 rounded-2xl border border-[#AA2C1F]/35 bg-[#3A0D0A]/30 px-4 py-3.5 text-sm font-medium text-[#E5D4CC] transition-colors active:bg-[#AA2C1F]/20"
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            {t("layout.signOut")}
          </button>
        </div>
      </div>
    </div>
  );
}

function MobileTab({
  tab,
  active,
  onTap,
}: {
  tab: (typeof sidebarLinks)[number];
  active: boolean;
  onTap?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Link
      to={tab.href}
      onPointerEnter={() => prefetchByModule[tab.module]?.()}
      onPointerDown={onTap}
      className={cn(
        "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
        active ? "text-[#E5D4CC]" : "text-[#9C9C78] active:text-[#E8E8C4]"
      )}
      aria-current={active ? "page" : undefined}
    >
      <span className={cn("relative flex items-center justify-center", active && "drop-shadow-[0_0_8px_rgba(170,44,31,0.6)]")}>
        <tab.icon className="h-5 w-5" />
        {active && (
          <span className="absolute -top-[13px] h-[3px] w-8 rounded-b-full bg-[#AA2C1F] shadow-[0_0_10px_rgba(170,44,31,0.8)]" aria-hidden />
        )}
      </span>
      {t(tab.short || tab.label)}
    </Link>
  );
}

export default function VendorLayout() {
  return (
    <OrganizerProvider>
      <VenuesProvider>
        <VendorLayoutInner />
      </VenuesProvider>
    </OrganizerProvider>
  );
}
