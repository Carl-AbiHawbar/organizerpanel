import { Link } from "@/components/RouterLink";
import { Button } from "@/components/ui/button";
import {
  DollarSign,
  Ticket,
  TrendingUp,
  TrendingDown,
  Users,
  ArrowUpRight,
  Clock,
  ScanLine,
} from "lucide-react";

const stats = [
  { label: "Gross Revenue", value: "$45,780", change: "+12%", up: true, icon: DollarSign, color: "bg-primary/10 text-primary" },
  { label: "Net Revenue", value: "$41,202", change: "+10%", up: true, icon: DollarSign, color: "bg-success/10 text-success" },
  { label: "Tickets Sold", value: "1,456", change: "+8%", up: true, icon: Ticket, color: "bg-accent/10 text-accent" },
  { label: "Sales Today", value: "42", change: "-3 vs yesterday", up: false, icon: TrendingUp, color: "bg-primary/10 text-primary" },
  { label: "Check-ins", value: "1,120", change: "76% rate", up: true, icon: ScanLine, color: "bg-success/10 text-success" },
];

const upcomingEvents = [
  { id: "1", title: "Summer Music Fest", date: "2025-07-15", ticketsSold: 340, capacity: 500 },
  { id: "2", title: "Tech Summit 2025", date: "2025-06-20", ticketsSold: 156, capacity: 200 },
  { id: "3", title: "Comedy Night Live", date: "2025-05-28", ticketsSold: 89, capacity: 150 },
];

const recentOrders = [
  { id: "ORD001", buyer: "John Doe", event: "Summer Music Fest", amount: 150, date: "2025-01-28" },
  { id: "ORD002", buyer: "Jane Smith", event: "Tech Summit 2025", amount: 299, date: "2025-01-27" },
  { id: "ORD003", buyer: "Mike Johnson", event: "Comedy Night Live", amount: 75, date: "2025-01-27" },
  { id: "ORD004", buyer: "Sarah Wilson", event: "Summer Music Fest", amount: 300, date: "2025-01-26" },
];

export default function VendorDashboardContent() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your overview.</p>
      </div>

      {/* Stat Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="glass-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className={`p-2 rounded-lg ${s.color}`}>
                <s.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="text-xl font-bold">{s.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            <p className={`text-xs mt-1 flex items-center gap-1 ${s.up ? "text-success" : "text-destructive"}`}>
              {s.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {s.change}
            </p>
          </div>
        ))}
      </div>

      {/* Two Column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Events */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider">Upcoming Events</h2>
            <Link to="/vendor/events">
              <Button variant="ghost" size="sm" className="text-primary text-xs">
                View All <ArrowUpRight className="h-3 w-3 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingEvents.map((event) => {
              const progress = (event.ticketsSold / event.capacity) * 100;
              return (
                <Link
                  key={event.id}
                  to={`/vendor/events/${event.id}`}
                  className="block p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-sm">{event.title}</h3>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(event.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{event.ticketsSold}/{event.capacity}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider">Recent Orders</h2>
            <Link to="/vendor/orders">
              <Button variant="ghost" size="sm" className="text-primary text-xs">
                View All <ArrowUpRight className="h-3 w-3 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="space-y-2">
            {recentOrders.map((order) => (
              <div key={order.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div>
                  <p className="text-sm font-medium">{order.buyer}</p>
                  <p className="text-xs text-muted-foreground">{order.event}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">${order.amount}</p>
                  <p className="text-xs text-muted-foreground">{new Date(order.date).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
