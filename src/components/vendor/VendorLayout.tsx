import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TazakerLogo } from "@/components/TazakerLogo";
import { getOrganizerToken, removeOrganizerToken } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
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
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const sidebarLinks = [
  { label: "Dashboard", href: "/vendor/dashboard", icon: LayoutDashboard },
  { label: "Events", href: "/vendor/events", icon: Calendar },
  { label: "Orders", href: "/vendor/orders", icon: Ticket },
  { label: "Attendees", href: "/vendor/attendees", icon: Users },
  { label: "Check-in", href: "/vendor/checkin", icon: ScanLine },
  { label: "PR", href: "/vendor/pr", icon: Megaphone },
  { label: "Analytics", href: "/vendor/analytics", icon: BarChart3 },
  { label: "Finance", href: "/vendor/finance", icon: Wallet },
  { label: "Users & Permissions", href: "/vendor/users", icon: UserCog },
  { label: "Settings", href: "/vendor/settings", icon: Settings },
  { label: "Audit Log", href: "/vendor/audit-log", icon: ScrollText },
];

export default function VendorLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const organizerName = localStorage.getItem('organizerName') || 'Organizer';
  const organizerEmail = localStorage.getItem('organizerEmail') || 'org@tazaker.co';

  useEffect(() => {
    const token = getOrganizerToken();
    if (!token) {
      navigate("/vendor/auth");
    }
  }, [navigate]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    removeOrganizerToken();
    localStorage.removeItem('organizerEmail');
    localStorage.removeItem('organizerName');
    toast({ title: "Logged out successfully" });
    navigate("/vendor/auth");
  };

  const isActive = (path: string) => {
    if (path === "/vendor/dashboard") {
      return location.pathname === path || location.pathname === "/vendor" || location.pathname === "/vendor/";
    }
    return location.pathname.startsWith(path);
  };

  const filteredLinks = globalSearch
    ? sidebarLinks.filter(l => l.label.toLowerCase().includes(globalSearch.toLowerCase()))
    : sidebarLinks;

  return (
    <div className="min-h-screen bg-secondary flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-card border-b border-border shadow-sm h-14 flex items-center px-4 gap-4">
        {/* Mobile hamburger */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden h-8 w-8"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>

        {/* Sidebar toggle (desktop) */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:flex h-8 w-8"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")} />
        </Button>

        {/* Global Search */}
        <div className="flex-1 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Jump to module..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="pl-9 h-9 bg-secondary/50 border-transparent focus:border-border"
          />
          {globalSearch && filteredLinks.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 py-1">
              {filteredLinks.map(link => (
                <button
                  key={link.href}
                  onClick={() => { navigate(link.href); setGlobalSearch(""); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                >
                  <link.icon className="h-4 w-4 text-muted-foreground" />
                  {link.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1" />

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 h-9 px-3">
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-xs">
                {organizerName.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-sm font-medium">{organizerName}</span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-3 py-2">
              <p className="text-sm font-medium">{organizerName}</p>
              <p className="text-xs text-muted-foreground">{organizerEmail}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/vendor/settings")}>
              <User className="h-4 w-4 mr-2" />
              Account Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden md:flex flex-col border-r border-border bg-card transition-all duration-300 overflow-y-auto",
            sidebarOpen ? "w-56" : "w-16"
          )}
          style={{ height: "calc(100vh - 3.5rem)", position: "sticky", top: "3.5rem" }}
        >
          {/* Logo */}
          <div className="p-3 border-b border-border">
            {sidebarOpen ? <TazakerLogo size="sm" /> : <TazakerLogo size="sm" showText={false} />}
          </div>

          {/* Create Event */}
          <div className="p-3">
            <Link to="/vendor/events/create">
              <Button className={cn("bg-primary hover:bg-primary/90 h-9 text-xs", sidebarOpen ? "w-full" : "w-full justify-center")}>
                <Plus className="h-4 w-4" />
                {sidebarOpen && <span className="ml-1.5">Create Event</span>}
              </Button>
            </Link>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-2 py-1 space-y-0.5">
            {sidebarLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors",
                  isActive(link.href)
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
                  !sidebarOpen && "justify-center px-0"
                )}
                title={!sidebarOpen ? link.label : undefined}
              >
                <link.icon className="h-4 w-4 flex-shrink-0" />
                {sidebarOpen && <span>{link.label}</span>}
              </Link>
            ))}
          </nav>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMobileMenuOpen(false)}>
            <aside className="w-72 h-full bg-card shadow-xl overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-4 border-b border-border">
                <TazakerLogo size="sm" />
              </div>
              <div className="p-3">
                <Link to="/vendor/events/create" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full bg-primary hover:bg-primary/90 h-9 text-xs">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Create Event
                  </Button>
                </Link>
              </div>
              <nav className="px-2 py-1 space-y-0.5">
                {sidebarLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors",
                      isActive(link.href)
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    <link.icon className="h-4 w-4" />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </nav>
              <div className="p-3 border-t border-border mt-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full justify-start text-muted-foreground"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </Button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto" style={{ minHeight: "calc(100vh - 3.5rem)" }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
