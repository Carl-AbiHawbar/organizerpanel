import { BarChart3, TrendingUp, Users, Ticket, DollarSign, Calendar } from "lucide-react";

export default function VendorAnalytics() {
  const monthlyData = [
    { month: "Sep", revenue: 12500, tickets: 180 },
    { month: "Oct", revenue: 18200, tickets: 245 },
    { month: "Nov", revenue: 21500, tickets: 310 },
    { month: "Dec", revenue: 28900, tickets: 420 },
    { month: "Jan", revenue: 45780, tickets: 456 },
  ];

  const topEvents = [
    { name: "Summer Music Fest", tickets: 340, revenue: 25500 },
    { name: "Tech Summit 2025", tickets: 156, revenue: 46644 },
    { name: "Comedy Night Live", tickets: 89, revenue: 3115 },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold">Analytics</h1>
        <p className="text-muted-foreground">Track your performance and insights</p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
          </div>
          <p className="text-2xl font-bold">$126,880</p>
          <p className="text-sm text-muted-foreground">Total Revenue</p>
          <p className="text-xs text-success flex items-center gap-1 mt-1">
            <TrendingUp className="h-3 w-3" /> +58% vs last period
          </p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-accent/10">
              <Ticket className="h-4 w-4 text-accent" />
            </div>
          </div>
          <p className="text-2xl font-bold">1,611</p>
          <p className="text-sm text-muted-foreground">Tickets Sold</p>
          <p className="text-xs text-success flex items-center gap-1 mt-1">
            <TrendingUp className="h-3 w-3" /> +42% vs last period
          </p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-success/10">
              <Users className="h-4 w-4 text-success" />
            </div>
          </div>
          <p className="text-2xl font-bold">1,456</p>
          <p className="text-sm text-muted-foreground">Unique Attendees</p>
          <p className="text-xs text-success flex items-center gap-1 mt-1">
            <TrendingUp className="h-3 w-3" /> +35% vs last period
          </p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Calendar className="h-4 w-4 text-primary" />
            </div>
          </div>
          <p className="text-2xl font-bold">12</p>
          <p className="text-sm text-muted-foreground">Total Events</p>
          <p className="text-xs text-success flex items-center gap-1 mt-1">
            <TrendingUp className="h-3 w-3" /> +3 new this month
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Revenue Trend</h2>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {monthlyData.map((data, index) => (
              <div key={data.month} className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-10">{data.month}</span>
                <div className="flex-1 h-8 bg-muted rounded-lg overflow-hidden relative">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary/60 rounded-lg transition-all duration-500"
                    style={{ width: `${(data.revenue / 50000) * 100}%` }}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium">
                    ${(data.revenue / 1000).toFixed(1)}k
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ticket Sales Chart */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Ticket Sales</h2>
            <Ticket className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {monthlyData.map((data) => (
              <div key={data.month} className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-10">{data.month}</span>
                <div className="flex-1 h-8 bg-muted rounded-lg overflow-hidden relative">
                  <div
                    className="h-full bg-gradient-to-r from-accent to-accent/60 rounded-lg transition-all duration-500"
                    style={{ width: `${(data.tickets / 500) * 100}%` }}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium">
                    {data.tickets}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Events */}
      <div className="glass-card rounded-xl p-5">
        <h2 className="font-semibold mb-4">Top Performing Events</h2>
        <div className="space-y-4">
          {topEvents.map((event, index) => (
            <div key={event.name} className="flex items-center gap-4 p-3 rounded-lg bg-background/50">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                {index + 1}
              </div>
              <div className="flex-1">
                <p className="font-medium">{event.name}</p>
                <p className="text-sm text-muted-foreground">{event.tickets} tickets sold</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">${event.revenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">revenue</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
