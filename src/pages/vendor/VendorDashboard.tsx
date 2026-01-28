import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getOrganizerToken, removeOrganizerToken } from "@/services/api";
import { Calendar, DollarSign, Ticket, TrendingUp, Plus, LogOut } from "lucide-react";
import { TazakerLogo } from "@/components/TazakerLogo";

interface DashboardStats {
  totalEvents: number;
  ticketsSold: number;
  revenue: number;
  upcomingEvents: Array<{
    id: string;
    title: string;
    date: string;
    ticketsSold: number;
  }>;
}

export default function VendorDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();
  const organizerName = localStorage.getItem('organizerName') || 'Organizer';

  useEffect(() => {
    const token = getOrganizerToken();
    if (!token) {
      navigate("/vendor/auth");
      return;
    }
    fetchDashboard();
  }, [navigate]);

  const fetchDashboard = async () => {
    try {
      // Demo mode - use sample data
      await new Promise(resolve => setTimeout(resolve, 300));
      setStats({
        totalEvents: 12,
        ticketsSold: 1456,
        revenue: 45780,
        upcomingEvents: [
          { id: "1", title: "Summer Music Fest", date: "2025-07-15", ticketsSold: 340 },
          { id: "2", title: "Tech Summit 2025", date: "2025-06-20", ticketsSold: 156 },
          { id: "3", title: "Comedy Night Live", date: "2025-05-28", ticketsSold: 89 },
        ],
      });
    } catch (error) {
      toast({
        title: "Error loading dashboard",
        description: "Using sample data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    removeOrganizerToken();
    localStorage.removeItem('organizerEmail');
    localStorage.removeItem('organizerName');
    toast({ title: "Logged out successfully" });
    navigate("/vendor/auth");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Vendor Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <TazakerLogo size="md" />
            <span className="text-muted-foreground border-l border-border pl-4">Vendor Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground hidden md:block">
              Welcome, {organizerName}
            </span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-heading font-bold mb-2">Dashboard</h1>
            <p className="text-muted-foreground">Manage your events and track performance</p>
          </div>
          <Link to="/vendor/events/create">
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" />
              Create Event
            </Button>
          </Link>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">Total Events</span>
            </div>
            <p className="text-3xl font-bold">{stats?.totalEvents || 0}</p>
          </div>

          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-accent/10">
                <Ticket className="h-5 w-5 text-accent" />
              </div>
              <span className="text-sm text-muted-foreground">Tickets Sold</span>
            </div>
            <p className="text-3xl font-bold">{stats?.ticketsSold || 0}</p>
          </div>

          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-success/10">
                <DollarSign className="h-5 w-5 text-success" />
              </div>
              <span className="text-sm text-muted-foreground">Revenue</span>
            </div>
            <p className="text-3xl font-bold">${stats?.revenue?.toLocaleString() || 0}</p>
          </div>

          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-error/10">
                <TrendingUp className="h-5 w-5 text-error" />
              </div>
              <span className="text-sm text-muted-foreground">Growth</span>
            </div>
            <p className="text-3xl font-bold">+24%</p>
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="glass-card rounded-xl p-6">
          <h2 className="text-xl font-heading font-bold mb-4">Upcoming Events</h2>
          <div className="space-y-4">
            {stats?.upcomingEvents?.map((event) => (
              <div
                key={event.id}
                className="flex items-center justify-between p-4 rounded-lg bg-background/50 hover:bg-background/80 transition-colors"
              >
                <div>
                  <h3 className="font-semibold">{event.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {new Date(event.date).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{event.ticketsSold} tickets sold</p>
                  <Link to={`/vendor/events/${event.id}`}>
                    <Button variant="ghost" size="sm" className="mt-1">
                      View Details
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
