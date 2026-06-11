import { useState, useEffect, Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ensureOrganizerSession, getOrganizerToken, clearOrganizerSession } from "@/services/api";
import { logoutOrganizerSession } from "@/services/organizerApi";
import {
  OrganizerProvider,
  useOrganizer,
  useVendorAccessGate,
  moduleForVendorPath,
} from "@/contexts/OrganizerContext";
import VendorAccessDenied from "@/pages/vendor/VendorAccessDenied";
import { VendorLoading, VendorContentLoading } from "@/components/vendor/VendorUi";
import { prefetchByModule } from "@/routes/vendorLazyRoutes";
import { ORG_DISPLAY, ORG_EMBLEM } from "@/lib/organizerBrand";
import { isOrganizerDemoMode } from "@/config/organizerDemo";
import {
  LayoutDashboard,
  Calendar,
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
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const sidebarLinks: { label: string; short?: string; href: string; icon: LucideIcon; module: string }[] = [
  { label: "Dashboard", short: "Home", href: "/vendor/dashboard", icon: LayoutDashboard, module: "dashboard" },
  { label: "Events", href: "/vendor/events", icon: Calendar, module: "events" },
  { label: "Orders", href: "/vendor/orders", icon: Ticket, module: "orders" },
  { label: "Refunds", href: "/vendor/refunds", icon: Undo2, module: "orders" },
  { label: "Attendees", href: "/vendor/attendees", icon: Users, module: "attendees" },
  { label: "Check-in", short: "Scan", href: "/vendor/checkin", icon: ScanLine, module: "checkin" },
  { label: "PR", href: "/vendor/pr", icon: Megaphone, module: "pr" },
  { label: "Analytics", href: "/vendor/analytics", icon: BarChart3, module: "analytics" },
  { label: "Finance", href: "/vendor/finance", icon: Wallet, module: "finance" },
  { label: "Users & Permissions", short: "Users", href: "/vendor/users", icon: UserCog, module: "users" },
  { label: "Settings", href: "/vendor/settings", icon: Settings, module: "settings" },
  { label: "Audit Log", short: "Audit", href: "/vendor/audit-log", icon: ScrollText, module: "audit" },
];

// The four thumb-reachable tabs on phones; everything else lives in the "More" sheet.
const MOBILE_TAB_MODULES = ["dashboard", "events", "checkin", "orders"];

function VendorLayoutInner() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  // Flips true once the organizer "me" fetch first settles, so the full-area spinner
  // only ever shows on initial bootstrap — a mid-session re-auth (which sets loading
  // true again) never blanks an already-rendered panel.
  const [bootstrapped, setBootstrapped] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { me, loading: meLoading, can } = useOrganizer();
  const { loading: gateLoading, denied } = useVendorAccessGate();
  const organizerName = localStorage.getItem("organizerName") || me?.user.displayName || "Organizer";
  const organizerEmail = localStorage.getItem("organizerEmail") || me?.user.email || "";
  // Uploaded org logo for the avatar — localStorage copy bridges the gap until /organizer/me settles.
  const organizerLogo = me?.org.logoUrl ?? localStorage.getItem("organizerLogo");
  const publicProfileUrl = me?.org.publicProfileUrl;
  const demoMode = isOrganizerDemoMode();

  const allowedLinks = sidebarLinks.filter((l) => can(l.module, "view"));
  // Dashboard is pulled out of the scrolling nav so it can live inside the
  // "Control room" header box; the rest stay in the list below Create event.
  const dashboardLink = allowedLinks.find((l) => l.module === "dashboard");
  const navLinks = allowedLinks.filter((l) => l.module !== "dashboard");
  const mobileTabs = MOBILE_TAB_MODULES
    .map((m) => allowedLinks.find((l) => l.module === m))
    .filter(Boolean) as typeof sidebarLinks;
  const canCreate = can("events", "edit");

  // No-login panel: make sure a session exists (OrganizerSessionSync keeps it fresh).
  useEffect(() => {
    void ensureOrganizerSession();
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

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

  const isActive = (path: string) => {
    if (path === "/vendor/dashboard") {
      return location.pathname === path || location.pathname === "/vendor" || location.pathname === "/vendor/";
    }
    return location.pathname.startsWith(path);
  };

  const searchPool = globalSearch
    ? allowedLinks.filter((l) => l.label.toLowerCase().includes(globalSearch.toLowerCase()))
    : allowedLinks;

  useEffect(() => {
    if (!meLoading) setBootstrapped(true);
  }, [meLoading]);

  const showMainSpinner = Boolean(getOrganizerToken() && meLoading && !bootstrapped);

  const handleSignOut = async () => {
    try {
      await logoutOrganizerSession();
    } catch {
      // Best-effort server-side revoke — always clear locally regardless.
    }
    clearOrganizerSession();
    localStorage.removeItem("organizerLogo");
    // Hard navigation wipes in-memory state; the panel bootstraps a fresh session on load.
    window.location.assign("/");
  };

  const sidebarContent = () => (
    <>
      <div className={cn("p-4 border-b border-[#E8E8C4]/10", !sidebarOpen && "px-2")}>
        <div className={cn("flex items-center gap-3", !sidebarOpen && "justify-center")}>
          <img src={ORG_EMBLEM} alt="" className="h-9 w-9 object-contain opacity-95" />
          {sidebarOpen && (
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9C9A4]/70">Organizer</p>
              <p className="text-sm font-semibold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
                Control room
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
            title={!sidebarOpen ? dashboardLink.label : undefined}
          >
            <dashboardLink.icon className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && <span className="font-light tracking-wide">{dashboardLink.label}</span>}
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
              {sidebarOpen && <span className="ml-2 text-sm font-medium">Create event</span>}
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
            title={!sidebarOpen ? link.label : undefined}
          >
            <link.icon className="h-4 w-4 flex-shrink-0" />
            {sidebarOpen && <span className="font-light tracking-wide">{link.label}</span>}
          </Link>
        ))}
      </nav>

      {demoMode && sidebarOpen && (
        <div className="mx-3 mb-3 p-3 rounded-xl bg-[#F6F6D6]/15 border border-[#DCDCB0]/20 text-xs text-[#E8E8C4]/90">
          <p className="font-medium text-[#F6F6D6] flex items-center gap-1.5 mb-1">
            <Sparkles className="h-3.5 w-3.5 text-[#DCDCB0]" /> Demo mode
          </p>
          <p className="font-light leading-relaxed">Full access — sample events & data. No backend required.</p>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen vendor-organizer-console flex flex-col relative">
      <div className="vendor-console-glow" aria-hidden />

      <header className="sticky top-0 z-50 border-b border-[#E8E8C4]/10 bg-[#050503]/85 backdrop-blur-xl h-[3.75rem] flex items-center px-3 sm:px-4 gap-3">
        {/* Mobile: emblem + wordmark (navigation lives in the bottom bar). */}
        <div className="md:hidden flex items-center gap-2.5 min-w-0">
          <img src={ORG_EMBLEM} alt="" className="h-8 w-8 object-contain" />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9C9A4]/70 leading-none">Organizer</p>
            <p className="text-sm font-semibold text-[#F6F6D6] truncate" style={{ fontFamily: ORG_DISPLAY }}>
              Control room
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
            placeholder="Jump to module…"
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
                  {link.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 h-10 px-2 sm:px-3 text-[#E8E8C4] hover:text-[#F6F6D6] hover:bg-[#F6F6D6]/5 rounded-xl">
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
                  Root account
                </span>
              )}
            </div>
            <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
            <DropdownMenuItem
              onClick={() => navigate("/vendor/account")}
              onMouseEnter={() => prefetchByModule.account?.()}
              className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
            >
              <User className="h-4 w-4 mr-2" /> Account settings
            </DropdownMenuItem>
            {can("settings", "view") && (
              <DropdownMenuItem
                onClick={() => navigate("/vendor/settings")}
                onMouseEnter={() => prefetchByModule.settings?.()}
                className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
              >
                <Settings className="h-4 w-4 mr-2" /> Panel settings
              </DropdownMenuItem>
            )}
            {publicProfileUrl && (
              <DropdownMenuItem
                onClick={() => window.open(publicProfileUrl, "_blank", "noopener,noreferrer")}
                className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
              >
                <ExternalLink className="h-4 w-4 mr-2" /> View public profile
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
            <DropdownMenuItem
              onClick={() => void handleSignOut()}
              className="text-[#C9C9A4] focus:text-[#F6F6D6] focus:bg-[#F6F6D6]/5"
            >
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex flex-1 relative z-[1]">
        <aside
          className={cn(
            "hidden md:flex flex-col border-r border-[#E8E8C4]/10 bg-[#050503]/60 backdrop-blur-md transition-all duration-300",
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
        className="md:hidden fixed inset-x-0 bottom-0 z-50 border-t border-[#E8E8C4]/12 bg-[#050503]/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
        aria-label="Primary"
      >
        <div
          className="grid h-16"
          style={{
            gridTemplateColumns: `repeat(${
              (canCreate ? Math.min(mobileTabs.length, 2) + 1 + (mobileTabs.length > 2 ? 1 : 0) : Math.min(mobileTabs.length, 4)) + 1
            }, minmax(0, 1fr))`,
          }}
        >
          {/* Slots: with create permission → 2 tabs + ➕ + 1 tab + More; otherwise up to 4 tabs + More.
              Column count matches the rendered items so restricted users don't get a lopsided bar. */}
          {(canCreate ? mobileTabs.slice(0, 2) : mobileTabs.slice(0, 4)).map((tab) => (
            <MobileTab key={tab.href} tab={tab} active={isActive(tab.href)} />
          ))}

          {canCreate && (
            <Link
              to="/vendor/events/create"
              className="flex flex-col items-center justify-center"
              onPointerEnter={() => prefetchByModule.events?.()}
              aria-label="Create event"
            >
              <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-3px_8px_rgba(0,0,0,0.3),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.35),0_8px_20px_rgba(0,0,0,0.7)] active:translate-y-px">
                <Plus className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[#C9C9A4]">Create</span>
            </Link>
          )}

          {canCreate && mobileTabs[2] && (
            <MobileTab tab={mobileTabs[2]} active={isActive(mobileTabs[2].href)} />
          )}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
              moreOpen ? "text-[#E5D4CC]" : "text-[#9C9C78] active:text-[#E8E8C4]"
            )}
            aria-label="More sections"
          >
            <LayoutGrid className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>

      {/* ── "More" sheet: every module as a big tappable tile ─────────────── */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm animate-in fade-in-0 duration-150"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-[#0B0B07] border-t border-[#E8E8C4]/12 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-1/2 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#E8E8C4]/20" aria-hidden />
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-semibold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
                All sections
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-[#9C9C78]"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-h-[55dvh] overflow-y-auto">
              {allowedLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={() => setMoreOpen(false)}
                  onPointerEnter={() => prefetchByModule[link.module]?.()}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center transition-colors",
                    isActive(link.href)
                      ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC]"
                      : "border-[#E8E8C4]/10 bg-black/30 text-[#C9C9A4] active:bg-[#F6F6D6]/5"
                  )}
                >
                  <link.icon className="h-5 w-5" />
                  <span className="text-[11px] font-medium leading-tight">{link.short || link.label}</span>
                </Link>
              ))}
            </div>
            {canCreate && (
              <Link to="/vendor/events/create" className="block mt-4" onClick={() => setMoreOpen(false)}>
                <Button className="w-full h-12 text-base bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] hover:opacity-90 border-0 text-[#13130D] font-semibold shadow-[inset_0_-3px_8px_rgba(0,0,0,0.25),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.32),0_8px_24px_rgba(0,0,0,0.65)]">
                  <Plus className="h-5 w-5 mr-2" /> Create event
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MobileTab({ tab, active }: { tab: (typeof sidebarLinks)[number]; active: boolean }) {
  return (
    <Link
      to={tab.href}
      onPointerEnter={() => prefetchByModule[tab.module]?.()}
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
      {tab.short || tab.label}
    </Link>
  );
}

export default function VendorLayout() {
  return (
    <OrganizerProvider>
      <VendorLayoutInner />
    </OrganizerProvider>
  );
}
