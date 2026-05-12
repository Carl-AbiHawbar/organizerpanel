import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getOrganizerToken, removeOrganizerToken, getSessionExpiresAt, clearSessionExpiry, isSessionExpired } from "@/services/api";
import { logoutOrganizerSession } from "@/services/organizerApi";
import { OrganizerProvider, useOrganizer, useVendorAccessGate } from "@/contexts/OrganizerContext";
import VendorAccessDenied from "@/pages/vendor/VendorAccessDenied";
import { useToast } from "@/hooks/use-toast";
import {
  LayoutDashboard, Calendar, Ticket, Users, ScanLine, Megaphone,
  BarChart3, Wallet, UserCog, Settings, ScrollText, LogOut,
  Menu, X, ChevronLeft, Plus, Search, ChevronDown, User,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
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

  const allowedLinks = sidebarLinks.filter((l) => can(l.module, "view"));

  useEffect(() => {
    const token = getOrganizerToken();
    if (!token) {
      navigate("/vendor/auth");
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
      removeOrganizerToken();
      clearSessionExpiry();
      localStorage.removeItem("organizerEmail");
      localStorage.removeItem("organizerName");
      toast({ title: "Session expired. Please sign in again.", variant: "destructive" });
      navigate("/vendor/auth");
    }, msUntilExpiry);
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

  return (
    <div className="min-h-screen vendor-dark flex flex-col">
      <header className="sticky top-0 z-50 bg-[hsl(0,0%,6%)] border-b border-[hsl(0,0%,14%)] h-14 flex items-center px-4 gap-4">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden h-8 w-8 text-zinc-400 hover:text-white hover:bg-white/5"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="hidden md:flex h-8 w-8 text-zinc-400 hover:text-white hover:bg-white/5"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")} />
        </Button>

        <div className="flex-1 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600" />
          <Input
            placeholder="Jump to module..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="pl-9 h-9 bg-white/5 border-white/8 text-white placeholder:text-zinc-600 focus:border-primary/50 focus:ring-0"
          />
          {globalSearch && searchPool.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-[hsl(0,0%,9%)] border border-[hsl(0,0%,16%)] rounded-lg shadow-2xl z-50 py-1">
              {searchPool.map((link) => (
                <button
                  key={link.href}
                  type="button"
                  onClick={() => {
                    navigate(link.href);
                    setGlobalSearch("");
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <link.icon className="h-4 w-4 text-zinc-500" />
                  {link.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 h-9 px-3 text-zinc-300 hover:text-white hover:bg-white/5">
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-xs">
                {organizerName.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-sm font-light">{organizerName}</span>
              <ChevronDown className="h-3 w-3 text-zinc-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-[hsl(0,0%,9%)] border-[hsl(0,0%,16%)] text-zinc-200">
            <div className="px-3 py-2">
              <p className="text-sm font-medium text-white">{organizerName}</p>
              <p className="text-xs text-zinc-500">{organizerEmail}</p>
            </div>
            <DropdownMenuSeparator className="bg-white/8" />
            <DropdownMenuItem
              onClick={() => navigate("/vendor/settings")}
              className="text-zinc-300 hover:text-white focus:text-white focus:bg-white/5"
            >
              <User className="h-4 w-4 mr-2" /> Account Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/8" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-red-400 hover:text-red-300 focus:text-red-300 focus:bg-white/5"
            >
              <LogOut className="h-4 w-4 mr-2" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex flex-1">
        <aside
          className={cn(
            "hidden md:flex flex-col border-r border-[hsl(0,0%,14%)] bg-[hsl(0,0%,6%)] transition-all duration-300 overflow-y-auto",
            sidebarOpen ? "w-56" : "w-16"
          )}
          style={{ height: "calc(100vh - 3.5rem)", position: "sticky", top: "3.5rem" }}
        >
          <div className="p-3 border-b border-[hsl(0,0%,14%)]">
            <span
              className={cn(
                "font-heading text-[12px] text-white/80 tracking-[0.1em] lowercase",
                !sidebarOpen && "text-center block text-[10px]"
              )}
            >
              {sidebarOpen ? "tazaker" : "t"}
            </span>
          </div>

          {can("events", "edit") && (
            <div className="p-3">
              <Link to="/vendor/events/create">
                <Button
                  className={cn(
                    "bg-primary hover:bg-primary/90 h-9 text-xs border-0",
                    sidebarOpen ? "w-full" : "w-full justify-center"
                  )}
                >
                  <Plus className="h-4 w-4" />
                  {sidebarOpen && <span className="ml-1.5">Create Event</span>}
                </Button>
              </Link>
            </div>
          )}

          <nav className="flex-1 px-2 py-1 space-y-0.5">
            {allowedLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors",
                  isActive(link.href) ? "bg-primary/10 text-primary font-medium" : "text-zinc-500 hover:text-zinc-200 hover:bg-white/5",
                  !sidebarOpen && "justify-center px-0"
                )}
                title={!sidebarOpen ? link.label : undefined}
              >
                <link.icon className="h-4 w-4 flex-shrink-0" />
                {sidebarOpen && <span className="font-light">{link.label}</span>}
              </Link>
            ))}
          </nav>
        </aside>

        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}>
            <aside
              className="w-72 h-full bg-[hsl(0,0%,6%)] shadow-2xl overflow-y-auto border-r border-[hsl(0,0%,14%)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-[hsl(0,0%,14%)]">
                <span className="font-heading text-[13px] text-white/80 tracking-[0.1em] lowercase">tazaker</span>
              </div>
              {can("events", "edit") && (
                <div className="p-3">
                  <Link to="/vendor/events/create" onClick={() => setMobileMenuOpen(false)}>
                    <Button className="w-full bg-primary hover:bg-primary/90 h-9 text-xs">
                      <Plus className="h-4 w-4 mr-1.5" /> Create Event
                    </Button>
                  </Link>
                </div>
              )}
              <nav className="px-2 py-1 space-y-0.5">
                {allowedLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors",
                      isActive(link.href) ? "bg-primary/10 text-primary font-medium" : "text-zinc-500 hover:text-zinc-200 hover:bg-white/5"
                    )}
                  >
                    <link.icon className="h-4 w-4" />
                    <span className="font-light">{link.label}</span>
                  </Link>
                ))}
              </nav>
              <div className="p-3 border-t border-[hsl(0,0%,14%)] mt-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full justify-start text-zinc-500 hover:text-red-400 hover:bg-white/5"
                >
                  <LogOut className="h-4 w-4 mr-2" /> Logout
                </Button>
              </div>
            </aside>
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-[hsl(0,0%,4%)]" style={{ minHeight: "calc(100vh - 3.5rem)" }}>
          {showMainSpinner || gateLoading ? (
            <div className="p-12 text-center text-muted-foreground text-sm">Loading…</div>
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
