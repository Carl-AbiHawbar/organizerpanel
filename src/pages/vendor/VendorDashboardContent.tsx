import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Calendar, DollarSign, Ticket, TrendingUp, Users, ArrowUpRight, Clock, Filter } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface TicketTierData {
  tier: string;
  zone: string;
  ticketsSold: number;
  capacity: number;
  revenue: number;
}

interface DashboardStats {
  totalEvents: number;
  ticketsSold: number;
  revenue: number;
  totalAttendees: number;
  ticketBreakdown: TicketTierData[];
  recentOrders: Array<{
    id: string;
    eventTitle: string;
    buyerName: string;
    amount: number;
    date: string;
    tier: string;
    zone: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    date: string;
    ticketsSold: number;
    capacity: number;
  }>;
}

type FilterType = "all" | "tier" | "zone";

const TIERS = ["Early Bird", "Wave 1", "Wave 2", "VIP", "General"];
const ZONES = ["Zone A", "Zone B", "Zone C", "Standing"];

export default function VendorDashboardContent() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [selectedTier, setSelectedTier] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<string>("all");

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
      ticketBreakdown: [
        { tier: "Early Bird", zone: "Zone A", ticketsSold: 120, capacity: 150, revenue: 6000 },
        { tier: "Early Bird", zone: "Zone B", ticketsSold: 100, capacity: 120, revenue: 4500 },
        { tier: "Early Bird", zone: "Zone C", ticketsSold: 80, capacity: 100, revenue: 3200 },
        { tier: "Wave 1", zone: "Zone A", ticketsSold: 150, capacity: 200, revenue: 9000 },
        { tier: "Wave 1", zone: "Zone B", ticketsSold: 130, capacity: 180, revenue: 7150 },
        { tier: "Wave 1", zone: "Zone C", ticketsSold: 90, capacity: 150, revenue: 4050 },
        { tier: "Wave 2", zone: "Zone A", ticketsSold: 180, capacity: 250, revenue: 12600 },
        { tier: "Wave 2", zone: "Zone B", ticketsSold: 140, capacity: 200, revenue: 8400 },
        { tier: "Wave 2", zone: "Standing", ticketsSold: 200, capacity: 300, revenue: 8000 },
        { tier: "VIP", zone: "Zone A", ticketsSold: 45, capacity: 50, revenue: 6750 },
        { tier: "VIP", zone: "Zone B", ticketsSold: 30, capacity: 40, revenue: 4500 },
        { tier: "General", zone: "Standing", ticketsSold: 191, capacity: 260, revenue: 5730 },
      ],
      recentOrders: [
        { id: "ORD001", eventTitle: "Summer Music Fest", buyerName: "John Doe", amount: 150, date: "2025-01-28", tier: "Wave 2", zone: "Zone A" },
        { id: "ORD002", eventTitle: "Tech Summit 2025", buyerName: "Jane Smith", amount: 299, date: "2025-01-27", tier: "VIP", zone: "Zone A" },
        { id: "ORD003", eventTitle: "Comedy Night Live", buyerName: "Mike Johnson", amount: 75, date: "2025-01-27", tier: "Early Bird", zone: "Zone B" },
        { id: "ORD004", eventTitle: "Summer Music Fest", buyerName: "Sarah Wilson", amount: 300, date: "2025-01-26", tier: "Wave 1", zone: "Zone A" },
      ],
      upcomingEvents: [
        { id: "1", title: "Summer Music Fest", date: "2025-07-15", ticketsSold: 340, capacity: 500 },
        { id: "2", title: "Tech Summit 2025", date: "2025-06-20", ticketsSold: 156, capacity: 200 },
        { id: "3", title: "Comedy Night Live", date: "2025-05-28", ticketsSold: 89, capacity: 150 },
      ],
    });
    setLoading(false);
  };

  // Calculate filtered stats
  const getFilteredStats = () => {
    if (!stats) return { ticketsSold: 0, capacity: 0, revenue: 0 };

    let filtered = stats.ticketBreakdown;

    if (filterType === "tier" && selectedTier !== "all") {
      filtered = filtered.filter(item => item.tier === selectedTier);
    } else if (filterType === "zone" && selectedZone !== "all") {
      filtered = filtered.filter(item => item.zone === selectedZone);
    }

    return {
      ticketsSold: filtered.reduce((sum, item) => sum + item.ticketsSold, 0),
      capacity: filtered.reduce((sum, item) => sum + item.capacity, 0),
      revenue: filtered.reduce((sum, item) => sum + item.revenue, 0),
    };
  };

  const filteredStats = getFilteredStats();

  // Get breakdown data for display
  const getBreakdownData = () => {
    if (!stats) return [];

    if (filterType === "tier") {
      // Group by tier
      const grouped = TIERS.map(tier => {
        const items = stats.ticketBreakdown.filter(item => item.tier === tier);
        return {
          name: tier,
          ticketsSold: items.reduce((sum, i) => sum + i.ticketsSold, 0),
          capacity: items.reduce((sum, i) => sum + i.capacity, 0),
          revenue: items.reduce((sum, i) => sum + i.revenue, 0),
        };
      }).filter(item => item.ticketsSold > 0);
      return grouped;
    } else if (filterType === "zone") {
      // Group by zone
      const grouped = ZONES.map(zone => {
        const items = stats.ticketBreakdown.filter(item => item.zone === zone);
        return {
          name: zone,
          ticketsSold: items.reduce((sum, i) => sum + i.ticketsSold, 0),
          capacity: items.reduce((sum, i) => sum + i.capacity, 0),
          revenue: items.reduce((sum, i) => sum + i.revenue, 0),
        };
      }).filter(item => item.ticketsSold > 0);
      return grouped;
    }

    return [];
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

      {/* Filter Controls */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Filter by:</span>
          </div>
          
          <ToggleGroup 
            type="single" 
            value={filterType} 
            onValueChange={(value) => {
              if (value) {
                setFilterType(value as FilterType);
                setSelectedTier("all");
                setSelectedZone("all");
              }
            }}
            className="bg-muted/50 rounded-lg p-1"
          >
            <ToggleGroupItem value="all" className="text-xs px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
              All
            </ToggleGroupItem>
            <ToggleGroupItem value="tier" className="text-xs px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
              By Tier
            </ToggleGroupItem>
            <ToggleGroupItem value="zone" className="text-xs px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
              By Zone
            </ToggleGroupItem>
          </ToggleGroup>

          {filterType === "tier" && (
            <Select value={selectedTier} onValueChange={setSelectedTier}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Select tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tiers</SelectItem>
                {TIERS.map(tier => (
                  <SelectItem key={tier} value={tier}>{tier}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {filterType === "zone" && (
            <Select value={selectedZone} onValueChange={setSelectedZone}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Select zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Zones</SelectItem>
                {ZONES.map(zone => (
                  <SelectItem key={zone} value={zone}>{zone}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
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
            {filterType !== "all" && (
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                Filtered
              </span>
            )}
          </div>
          <p className="text-2xl font-bold">
            {filterType === "all" ? stats?.ticketsSold?.toLocaleString() : filteredStats.ticketsSold.toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground">
            Tickets Sold {filterType !== "all" && `/ ${filteredStats.capacity.toLocaleString()}`}
          </p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 rounded-lg bg-success/10">
              <DollarSign className="h-5 w-5 text-success" />
            </div>
            {filterType !== "all" && (
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                Filtered
              </span>
            )}
          </div>
          <p className="text-2xl font-bold">
            ${filterType === "all" ? stats?.revenue?.toLocaleString() : filteredStats.revenue.toLocaleString()}
          </p>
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

      {/* Breakdown Table - Show when filter is active */}
      {filterType !== "all" && (
        <div className="glass-card rounded-xl p-5">
          <h2 className="text-lg font-heading font-semibold mb-4">
            {filterType === "tier" ? "Breakdown by Tier" : "Breakdown by Zone"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">
                    {filterType === "tier" ? "Tier" : "Zone"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Sold</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Capacity</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Revenue</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">%</th>
                </tr>
              </thead>
              <tbody>
                {getBreakdownData().map((item) => (
                  <tr 
                    key={item.name} 
                    className={`border-b border-border/50 hover:bg-muted/50 transition-colors cursor-pointer ${
                      (filterType === "tier" && selectedTier === item.name) || 
                      (filterType === "zone" && selectedZone === item.name) 
                        ? "bg-primary/5" 
                        : ""
                    }`}
                    onClick={() => {
                      if (filterType === "tier") {
                        setSelectedTier(selectedTier === item.name ? "all" : item.name);
                      } else {
                        setSelectedZone(selectedZone === item.name ? "all" : item.name);
                      }
                    }}
                  >
                    <td className="py-3 px-2 font-medium">{item.name}</td>
                    <td className="text-right py-3 px-2">{item.ticketsSold.toLocaleString()}</td>
                    <td className="text-right py-3 px-2 text-muted-foreground">{item.capacity.toLocaleString()}</td>
                    <td className="text-right py-3 px-2 font-medium text-success">${item.revenue.toLocaleString()}</td>
                    <td className="text-right py-3 px-2">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${(item.ticketsSold / item.capacity) * 100}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-10">
                          {Math.round((item.ticketsSold / item.capacity) * 100)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/30 font-semibold">
                  <td className="py-3 px-2">Total</td>
                  <td className="text-right py-3 px-2">{filteredStats.ticketsSold.toLocaleString()}</td>
                  <td className="text-right py-3 px-2">{filteredStats.capacity.toLocaleString()}</td>
                  <td className="text-right py-3 px-2 text-success">${filteredStats.revenue.toLocaleString()}</td>
                  <td className="text-right py-3 px-2">
                    <span className="text-xs">
                      {Math.round((filteredStats.ticketsSold / filteredStats.capacity) * 100)}%
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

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
                  <p className="text-xs text-muted-foreground truncate">
                    {order.eventTitle} • {order.tier} • {order.zone}
                  </p>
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
