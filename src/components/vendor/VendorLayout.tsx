import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TazakerLogo } from "@/components/TazakerLogo";
import { getOrganizerToken, removeOrganizerToken } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  Users,
  DollarSign,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  Plus,
  BarChart3,
} from "lucide-react";

const sidebarLinks = [
  { label: "Dashboard", href: "/vendor/dashboard", icon: LayoutDashboard },
  { label: "Events", href: "/vendor/events", icon: Calendar },
  { label: "Orders", href: "/vendor/orders", icon: Ticket },
  { label: "Attendees", href: "/vendor/attendees", icon: Users },
  { label: "Analytics", href: "/vendor/analytics", icon: BarChart3 },
  { label: "Payouts", href: "/vendor/payouts", icon: DollarSign },
  { label: "Settings", href: "/vendor/settings", icon: Settings },
];

export default function VendorLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const organizerName = localStorage.getItem('organizerName') || 'Organizer';

  useEffect(() => {
    const token = getOrganizerToken();
    if (!token) {
      navigate("/vendor/auth");
    }
  }, [navigate]);

  const handleLogout = () => {
    removeOrganizerToken();
    localStorage.removeItem('organizerEmail');
    localStorage.removeItem('organizerName');
    toast({ title: "Logged out successfully" });
    navigate("/vendor/auth");
  };

  const isActive = (path: string) => {
    if (path === "/vendor/dashboard") {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-border bg-card/50 transition-all duration-300",
          sidebarOpen ? "w-64" : "w-20"
        )}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          {sidebarOpen ? (
            <TazakerLogo size="md" />
          ) : (
            <TazakerLogo size="sm" showText={false} />
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="h-8 w-8"
          >
            <ChevronLeft className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")} />
          </Button>
        </div>

        {/* Create Event Button */}
        <div className="p-4">
          <Link to="/vendor/events/create">
            <Button className={cn("bg-primary hover:bg-primary/90", sidebarOpen ? "w-full" : "w-full justify-center")}>
              <Plus className="h-4 w-4" />
              {sidebarOpen && <span className="ml-2">Create Event</span>}
            </Button>
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {sidebarLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive(link.href)
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <link.icon className="h-5 w-5 flex-shrink-0" />
              {sidebarOpen && <span>{link.label}</span>}
            </Link>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-border">
          <div className={cn("flex items-center gap-3", !sidebarOpen && "justify-center")}>
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
              {organizerName.charAt(0).toUpperCase()}
            </div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{organizerName}</p>
                <p className="text-xs text-muted-foreground">Organizer</p>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className={cn("mt-3 text-muted-foreground hover:text-foreground", sidebarOpen ? "w-full justify-start" : "w-full justify-center")}
          >
            <LogOut className="h-4 w-4" />
            {sidebarOpen && <span className="ml-2">Logout</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
        <div className="flex items-center justify-between p-4">
          <TazakerLogo size="sm" />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="absolute top-full left-0 right-0 bg-background border-b border-border p-4 space-y-2">
            <Link to="/vendor/events/create" onClick={() => setMobileMenuOpen(false)}>
              <Button className="w-full bg-primary hover:bg-primary/90 mb-4">
                <Plus className="h-4 w-4 mr-2" />
                Create Event
              </Button>
            </Link>
            {sidebarLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <link.icon className="h-5 w-5" />
                <span>{link.label}</span>
              </Link>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="w-full justify-start text-muted-foreground hover:text-foreground mt-4"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 md:overflow-y-auto">
        <div className="md:hidden h-16" /> {/* Spacer for mobile header */}
        <Outlet />
      </main>
    </div>
  );
}
