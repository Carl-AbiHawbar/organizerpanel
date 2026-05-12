import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
import { fetchOrganizerDashboard } from "@/services/organizerApi";
import { useToast } from "@/hooks/use-toast";

export default function VendorDashboardContent() {
  const { toast } = useToast();
  const [data, setData] = useState<{
    grossRevenue: number;
    netRevenue: number;
    ticketsSold: number;
    checkins: number;
    salesToday: number;
    salesYesterday: number;
    upcomingEvents: { id: string; title: string; date: string; ticketsSold: number; capacity: number }[];
    recentOrders: { id: string; buyer: string; event: string; amount: number; date: string }[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await fetchOrganizerDashboard();
        if (!cancelled) setData(d);
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Failed to load dashboard", variant: "destructive" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const gross = data?.grossRevenue ?? 0;
  const net = data?.netRevenue ?? 0;
  const tickets = data?.ticketsSold ?? 0;
  const salesToday = data?.salesToday ?? 0;
  const salesYesterday = data?.salesYesterday ?? 0;
  const checkins = data?.checkins ?? 0;
  const salesDelta = salesToday - salesYesterday;
  const stats = [
    { label: "Gross Revenue", value: `$${gross.toLocaleString()}`, change: "—", up: true, icon: DollarSign, color: "bg-primary/10 text-primary" },
    { label: "Net Revenue", value: `$${net.toLocaleString()}`, change: "—", up: true, icon: DollarSign, color: "bg-success/10 text-success" },
    { label: "Tickets Sold", value: tickets.toLocaleString(), change: "—", up: true, icon: Ticket, color: "bg-accent/10 text-accent" },
    {
      label: "Sales Today",
      value: String(salesToday),
      change: `${salesDelta >= 0 ? "+" : ""}${salesDelta} vs yesterday`,
      up: salesDelta >= 0,
      icon: TrendingUp,
      color: "bg-primary/10 text-primary",
    },
    { label: "Check-ins", value: checkins.toLocaleString(), change: "—", up: true, icon: ScanLine, color: "bg-success/10 text-success" },
  ];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here&apos;s your overview.</p>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
            {(data?.upcomingEvents?.length ? data.upcomingEvents : []).map((event) => {
              const progress = event.capacity ? (event.ticketsSold / event.capacity) * 100 : 0;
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
                      {event.date ? new Date(event.date).toLocaleDateString() : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {event.ticketsSold}/{event.capacity}
                    </span>
                  </div>
                </Link>
              );
            })}
            {!data?.upcomingEvents?.length && (
              <p className="text-sm text-muted-foreground py-4 text-center">No upcoming events yet.</p>
            )}
          </div>
        </div>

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
            {(data?.recentOrders?.length ? data.recentOrders : []).map((order) => (
              <div key={order.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div>
                  <p className="text-sm font-medium">{order.buyer}</p>
                  <p className="text-xs text-muted-foreground">{order.event}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">${order.amount}</p>
                  <p className="text-xs text-muted-foreground">
                    {order.date ? new Date(order.date).toLocaleDateString() : "—"}
                  </p>
                </div>
              </div>
            ))}
            {!data?.recentOrders?.length && (
              <p className="text-sm text-muted-foreground py-4 text-center">No orders yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
