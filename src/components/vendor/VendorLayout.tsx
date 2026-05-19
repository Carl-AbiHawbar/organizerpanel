import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getOrganizerToken,
  removeOrganizerToken,
  getSessionExpiresAt,
  clearSessionExpiry,
  isSessionExpired,
} from "@/services/api";
import { logoutOrganizerSession } from "@/services/organizerApi";
import { OrganizerProvider, useOrganizer, useVendorAccessGate } from "@/contexts/OrganizerContext";
import VendorAccessDenied from "@/pages/vendor/VendorAccessDenied";
import { VendorLoading } from "@/components/vendor/VendorUi";
import { useToast } from "@/hooks/use-toast";
import { ORG_DISPLAY, ORG_EMBLEM } from "@/lib/organizerBrand";
import { isOrganizerDemoMode, isOrganizerDemoSessionActive, isOrganizerDemoSessionToken } from "@/config/organizerDemo";
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  Users,
  ScanLine,
  Megaphone,
  BarChart3,
  Wallet,
  UserCog,
  Settings,
  ScrollText,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  Plus,
  Search,
  ChevronDown,
  User,
  Sparkles,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const sidebarLinks: { label: string; href: string; icon: LucideIcon; module: string }[] = [
  { label: "Dashboard", href: "/vendor/dashboard", icon: LayoutDashboard, module: "dashboard" },
  { label: "Events", href: "/vendor/events", icon: Calendar, module: "events" },
  { label: "Orders", href: "/vendor/orders", icon: Ticket, module: "orders" },
  { label: "Attendees", href: "/vendor/attendees", icon: Users, module: "attendees" },
  { label: "Check-in", href: "/vendor/checkin", icon: ScanLine, module: "checkin" },
  { label: "PR", href: "/vendor/pr", icon: Megaphone, module: "pr" },
  { label: "Analytics", href: "/vendor/analytics", icon: BarChart3, module: "analytics" },
  { label: "Finance", href: "/vendor/finance", icon: Wallet, module: "finance" },
  { label: "Users & Permissions", href: "/vendor/users", icon: UserCog, module: "users" },
  { label: "Settings", href: "/vendor/settings", icon: Settings, module: "settings" },
  { label: "Audit Log", href: "/vendor/audit-log", icon: ScrollText, module: "audit" },
];

function VendorLayoutInner() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { me, loading: meLoading, can } = useOrganizer();
  const { loading: gateLoading, denied } = useVendorAccessGate();
  const organizerName = localStorage.getItem("organizerName") || me?.user.displayName || "Organizer";
  const organizerEmail = localStorage.getItem("organizerEmail") || me?.user.email || "";
  const demoMode = isOrganizerDemoMode();

  const allowedLinks = sidebarLinks.filter((l) => can(l.module, "view"));

  useEffect(() => {
    const token = getOrganizerToken();
    if (!token) {
      navigate("/vendor/auth");
      return;
    }
    if (isOrganizerDemoSessionActive() || isOrganizerDemoSessionToken(token)) {
      return;
    }
    if (isSessionExpired()) {
      removeOrganizerToken();
      clearSessionExpiry();
      localStorage.removeItem("organizerEmail");
      localStorage.removeItem("organizerName");
      toast({ title: "Session expired. Please sign in again.", variant: "destructive" });
      navigate("/vendor/auth");
      return;
    }
    const expiresAt = getSessionExpiresAt();
    if (!expiresAt) return;
    const msUntilExpiry = new Date(expiresAt).getTime() - Date.now();
    if (msUntilExpiry <= 0) return;
    const timeoutId = window.setTimeout(() => {
      if (isOrganizerDemoSessionActive() || isOrganizerDemoSessionToken(getOrganizerToken())) return;
      removeOrganizerToken();
      clearSessionExpiry();
      localStorage.removeItem("organizerEmail");
      localStorage.removeItem("organizerName");
      toast({ title: "Session expired. Please sign in again.", variant: "destructive" });
      navigate("/vendor/auth");
    }, Math.min(msUntilExpiry, 2_147_483_647));
    return () => window.clearTimeout(timeoutId);
  }, [navigate, toast]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    void logoutOrganizerSession().catch(() => {});
    removeOrganizerToken();
    clearSessionExpiry();
    localStorage.removeItem("organizerEmail");
    localStorage.removeItem("organizerName");
    toast({ title: "Logged out successfully" });
    navigate("/vendor/auth");
  };

  const isActive = (path: string) => {
    if (path === "/vendor/dashboard") {
      return location.pathname === path || location.pathname === "/vendor" || location.pathname === "/vendor/";
    }
    return location.pathname.startsWith(path);
  };

  const searchPool = globalSearch
    ? allowedLinks.filter((l) => l.label.toLowerCase().includes(globalSearch.toLowerCase()))
    : allowedLinks;

  const showMainSpinner = Boolean(getOrganizerToken() && meLoading);

  const sidebarContent = (mobile?: boolean) => (
    <>
      <div className="p-4 border-b border-[#E5D4CC]/10 flex items-center gap-3">
        <img src={ORG_EMBLEM} alt="" className="h-9 w-9 object-contain opacity-95" />
        {(sidebarOpen || mobile) && (
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C4B0A8]/70">Organizer</p>
            <p className="text-sm font-semibold text-[#F5EDE8]" style={{ fontFamily: ORG_DISPLAY }}>
              Control room
            </p>
          </div>
        )}
      </div>

      {can("events", "edit") && (
        <div className="p-3">
          <Link to="/vendor/events/create" onClick={() => mobile && setMobileMenuOpen(false)}>
            <Button
              className={cn(
                "w-full h-10 bg-gradient-to-r from-[#AA2C1F] to-[#E04A2F] hover:opacity-90 border-0 text-white shadow-lg shadow-[#AA2C1F]/25",
                !sidebarOpen && !mobile && "px-0 justify-center"
              )}
            >
              <Plus className="h-4 w-4" />
              {(sidebarOpen || mobile) && <span className="ml-2 text-sm font-medium">Create event</span>}
            </Button>
          </Link>
        </div>
      )}

      <nav className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto">
        {allowedLinks.map((link) => (
          <Link
            key={link.href}
            to={link.href}
            onClick={() => mobile && setMobileMenuOpen(false)}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200",
              isActive(link.href)
                ? "vendor-sidebar-link-active font-medium"
                : "text-[#A89088] hover:text-[#E5D4CC] hover:bg-white/[0.04]",
              !sidebarOpen && !mobile && "justify-center px-2"
            )}
            title={!sidebarOpen && !mobile ? link.label : undefined}
          >
            <link.icon className="h-4 w-4 flex-shrink-0" />
            {(sidebarOpen || mobile) && <span className="font-light tracking-wide">{link.label}</span>}
          </Link>
        ))}
      </nav>

      {demoMode && (sidebarOpen || mobile) && (
        <div className="mx-3 mb-3 p-3 rounded-xl bg-[#AA2C1F]/15 border border-[#E04A2F]/20 text-xs text-[#E5D4CC]/90">
          <p className="font-medium text-[#F5EDE8] flex items-center gap-1.5 mb-1">
            <Sparkles className="h-3.5 w-3.5 text-[#E04A2F]" /> Demo mode
          </p>
          <p className="font-light leading-relaxed">Full access — sample events & data. No backend required.</p>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen vendor-organizer-console flex flex-col relative">
      <div className="vendor-console-glow" aria-hidden />

      <header className="sticky top-0 z-50 border-b border-[#E5D4CC]/10 bg-[#120808]/85 backdrop-blur-xl h-[3.75rem] flex items-center px-4 gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden h-9 w-9 text-[#C4B0A8] hover:text-[#F5EDE8] hover:bg-white/5"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="hidden md:flex h-9 w-9 text-[#C4B0A8] hover:text-[#F5EDE8] hover:bg-white/5"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")} />
        </Button>

        <div className="flex-1 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a7068]" />
          <Input
            placeholder="Jump to module…"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="pl-9 h-10 bg-black/25 border-[#E5D4CC]/12 text-[#F5EDE8] placeholder:text-[#8a7068] focus:border-[#E04A2F]/50 focus:ring-0 rounded-xl"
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
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-[#E5D4CC] hover:bg-white/5 transition-colors"
                >
                  <link.icon className="h-4 w-4 text-[#AA2C1F]" />
                  {link.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 hidden sm:block" />

        <Link
          to="/im-organizer"
          className="hidden lg:inline-flex text-xs text-[#A89088] hover:text-[#E5D4CC] transition-colors mr-2"
        >
          ← Marketing site
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 h-10 px-3 text-[#E5D4CC] hover:text-[#F5EDE8] hover:bg-white/5 rounded-xl">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#AA2C1F] to-[#E04A2F] flex items-center justify-center text-white font-semibold text-xs shadow-md">
                {organizerName.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-sm font-light max-w-[120px] truncate">{organizerName}</span>
              <ChevronDown className="h-3 w-3 text-[#8a7068]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 vendor-panel border-[#E5D4CC]/15 text-[#E5D4CC]">
            <div className="px-3 py-2.5">
              <p className="text-sm font-medium text-[#F5EDE8]">{organizerName}</p>
              <p className="text-xs text-[#A89088] truncate">{organizerEmail}</p>
              {me?.user.isRoot && (
                <span className="inline-block mt-1.5 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#AA2C1F]/30 text-[#F4A89A]">
                  Root account
                </span>
              )}
            </div>
            <DropdownMenuSeparator className="bg-[#E5D4CC]/10" />
            <DropdownMenuItem
              onClick={() => navigate("/vendor/settings")}
              className="text-[#C4B0A8] focus:text-[#F5EDE8] focus:bg-white/5"
            >
              <User className="h-4 w-4 mr-2" /> Account settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#E5D4CC]/10" />
            <DropdownMenuItem onClick={handleLogout} className="text-[#E04A2F] focus:text-[#F4A89A] focus:bg-white/5">
              <LogOut className="h-4 w-4 mr-2" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex flex-1 relative z-[1]">
        <aside
          className={cn(
            "hidden md:flex flex-col border-r border-[#E5D4CC]/10 bg-[#120808]/60 backdrop-blur-md transition-all duration-300",
            sidebarOpen ? "w-60" : "w-[4.25rem]"
          )}
          style={{ height: "calc(100vh - 3.75rem)", position: "sticky", top: "3.75rem" }}
        >
          {sidebarContent()}
        </aside>

        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}>
            <aside
              className="w-[min(18rem,88vw)] h-full bg-[#120808] border-r border-[#E5D4CC]/10 shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent(true)}
              <div className="p-3 border-t border-[#E5D4CC]/10 mt-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full justify-start text-[#A89088] hover:text-[#E04A2F] hover:bg-white/5"
                >
                  <LogOut className="h-4 w-4 mr-2" /> Logout
                </Button>
              </div>
            </aside>
          </div>
        )}

        <main className="flex-1 overflow-y-auto" style={{ minHeight: "calc(100vh - 3.75rem)" }}>
          {showMainSpinner || gateLoading ? (
            <VendorLoading />
          ) : denied ? (
            <VendorAccessDenied />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}

export default function VendorLayout() {
  return (
    <OrganizerProvider>
      <VendorLayoutInner />
    </OrganizerProvider>
  );
}
