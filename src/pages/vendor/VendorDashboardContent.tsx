import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Calendar, DollarSign, Ticket, TrendingUp, Users, Eye, ArrowUpRight, Clock } from "lucide-react";

interface DashboardStats {
  totalEvents: number;
  ticketsSold: number;
  revenue: number;
  totalAttendees: number;
  recentOrders: Array<{
    id: string;
    eventTitle: string;
    buyerName: string;
    amount: number;
    date: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    date: string;
    ticketsSold: number;
    capacity: number;
  }>;
}

export default function VendorDashboardContent() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    await new Promise(resolve => setTimeout(resolve, 300));
    setStats({
      totalEvents: 12,
      ticketsSold: 1456,
      revenue: 45780,
      totalAttendees: 1320,
      recentOrders: [
        { id: "ORD001", eventTitle: "Summer Music Fest", buyerName: "John Doe", amount: 150, date: "2025-01-28" },
        { id: "ORD002", eventTitle: "Tech Summit 2025", buyerName: "Jane Smith", amount: 299, date: "2025-01-27" },
        { id: "ORD003", eventTitle: "Comedy Night Live", buyerName: "Mike Johnson", amount: 75, date: "2025-01-27" },
        { id: "ORD004", eventTitle: "Summer Music Fest", buyerName: "Sarah Wilson", amount: 300, date: "2025-01-26" },
      ],
      upcomingEvents: [
        { id: "1", title: "Summer Music Fest", date: "2025-07-15", ticketsSold: 340, capacity: 500 },
        { id: "2", title: "Tech Summit 2025", date: "2025-06-20", ticketsSold: 156, capacity: 200 },
        { id: "3", title: "Comedy Night Live", date: "2025-05-28", ticketsSold: 89, capacity: 150 },
      ],
    });
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="animate-pulse text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your event overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Calendar className="h-5 w-5 text-primary" />
            </div>
            <span className="text-xs text-success flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> +12%
            </span>
          </div>
          <p className="text-2xl font-bold">{stats?.totalEvents}</p>
          <p className="text-sm text-muted-foreground">Total Events</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 rounded-lg bg-accent/10">
              <Ticket className="h-5 w-5 text-accent" />
            </div>
            <span className="text-xs text-success flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> +8%
            </span>
          </div>
          <p className="text-2xl font-bold">{stats?.ticketsSold?.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Tickets Sold</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 rounded-lg bg-success/10">
              <DollarSign className="h-5 w-5 text-success" />
            </div>
            <span className="text-xs text-success flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> +24%
            </span>
          </div>
          <p className="text-2xl font-bold">${stats?.revenue?.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total Revenue</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <span className="text-xs text-success flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> +15%
            </span>
          </div>
          <p className="text-2xl font-bold">{stats?.totalAttendees?.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total Attendees</p>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Events */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-heading font-semibold">Upcoming Events</h2>
            <Link to="/vendor/events">
              <Button variant="ghost" size="sm" className="text-primary">
                View All <ArrowUpRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="space-y-3">
            {stats?.upcomingEvents?.map((event) => {
              const progress = (event.ticketsSold / event.capacity) * 100;
              return (
                <Link
                  key={event.id}
                  to={`/vendor/events/${event.id}`}
                  className="block p-3 rounded-lg bg-background/50 hover:bg-background/80 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-sm">{event.title}</h3>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(event.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {event.ticketsSold}/{event.capacity}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-heading font-semibold">Recent Orders</h2>
            <Link to="/vendor/orders">
              <Button variant="ghost" size="sm" className="text-primary">
                View All <ArrowUpRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="space-y-3">
            {stats?.recentOrders?.map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between p-3 rounded-lg bg-background/50"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{order.buyerName}</p>
                  <p className="text-xs text-muted-foreground truncate">{order.eventTitle}</p>
                </div>
                <div className="text-right ml-4">
                  <p className="font-semibold text-sm">${order.amount}</p>
                  <p className="text-xs text-muted-foreground">{new Date(order.date).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="glass-card rounded-xl p-5">
        <h2 className="text-lg font-heading font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link to="/vendor/events/create">
            <Button variant="outline" className="w-full h-auto py-4 flex-col gap-2">
              <Calendar className="h-5 w-5" />
              <span className="text-xs">Create Event</span>
            </Button>
          </Link>
          <Link to="/vendor/orders">
            <Button variant="outline" className="w-full h-auto py-4 flex-col gap-2">
              <Ticket className="h-5 w-5" />
              <span className="text-xs">View Orders</span>
            </Button>
          </Link>
          <Link to="/vendor/attendees">
            <Button variant="outline" className="w-full h-auto py-4 flex-col gap-2">
              <Users className="h-5 w-5" />
              <span className="text-xs">Manage Attendees</span>
            </Button>
          </Link>
          <Link to="/vendor/payouts">
            <Button variant="outline" className="w-full h-auto py-4 flex-col gap-2">
              <DollarSign className="h-5 w-5" />
              <span className="text-xs">Payouts</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
