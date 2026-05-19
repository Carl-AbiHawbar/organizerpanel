import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DollarSign,
  Ticket,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Clock,
  ScanLine,
  CalendarPlus,
  Sparkles,
} from "lucide-react";
import { fetchOrganizerDashboard } from "@/services/organizerApi";
import { useToast } from "@/hooks/use-toast";
import { VendorPage, VendorPanel, VendorStatCard } from "@/components/vendor/VendorUi";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import { isOrganizerDemoMode } from "@/config/organizerDemo";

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
        if (!cancelled)
          toast({ title: e instanceof Error ? e.message : "Failed to load dashboard", variant: "destructive" });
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
  const name = localStorage.getItem("organizerName") || "Organizer";

  return (
    <VendorPage
      className="p-6 sm:p-8 max-w-[1400px] mx-auto"
      title={`Welcome back, ${name.split(" ")[0]}`}
      subtitle="Your event control room — revenue, tickets, check-ins, and what needs attention next."
      actions={
        <Link to="/vendor/events/create">
          <Button className="bg-gradient-to-r from-[#AA2C1F] to-[#E04A2F] hover:opacity-90 border-0 text-white h-10 px-5 shadow-lg shadow-[#AA2C1F]/20">
            <CalendarPlus className="h-4 w-4 mr-2" /> New event
          </Button>
        </Link>
      }
    >
      {isOrganizerDemoMode() && (
        <VendorPanel className="!p-4 border-[#E04A2F]/25 bg-gradient-to-r from-[#AA2C1F]/12 to-transparent">
          <p className="text-sm text-[#E5D4CC] flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-[#E04A2F] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#F5EDE8]">Demo control room</strong> — explore Events, Orders, PR, Finance, and
              the 9-step create wizard with sample data. Sign in with <code className="text-[#F4A89A]">demo@tazaker.com</code> /{" "}
              <code className="text-[#F4A89A]">demo123</code>.
            </span>
          </p>
        </VendorPanel>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <VendorStatCard label="Gross revenue" value={`$${gross.toLocaleString()}`} icon={DollarSign} accent="rust" />
        <VendorStatCard label="Net revenue" value={`$${net.toLocaleString()}`} icon={DollarSign} accent="gold" />
        <VendorStatCard label="Tickets sold" value={tickets.toLocaleString()} icon={Ticket} accent="cream" />
        <VendorStatCard
          label="Sales today"
          value={String(salesToday)}
          hint={`${salesDelta >= 0 ? "+" : ""}${salesDelta} vs yesterday`}
          icon={salesDelta >= 0 ? TrendingUp : TrendingDown}
          accent={salesDelta >= 0 ? "green" : "rust"}
        />
        <VendorStatCard label="Check-ins" value={checkins.toLocaleString()} icon={ScanLine} accent="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <VendorPanel>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#C4B0A8]" style={{ fontFamily: ORG_DISPLAY }}>
              Upcoming events
            </h2>
            <Link to="/vendor/events">
              <Button variant="ghost" size="sm" className="text-[#E04A2F] hover:text-[#F4A89A] hover:bg-white/5 text-xs h-8">
                View all <ArrowUpRight className="h-3 w-3 ml-1" />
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
                  className="block p-4 rounded-xl bg-black/20 border border-[#E5D4CC]/8 hover:border-[#E04A2F]/30 transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-[#F5EDE8] text-sm group-hover:text-[#F4A89A] transition-colors">
                      {event.title}
                    </h3>
                    <span className="text-xs text-[#A89088] flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {event.date ? new Date(event.date).toLocaleDateString() : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-black/40 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#AA2C1F] to-[#E04A2F]"
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-[#A89088] tabular-nums">
                      {event.ticketsSold}/{event.capacity}
                    </span>
                  </div>
                </Link>
              );
            })}
            {!data?.upcomingEvents?.length && (
              <p className="text-sm text-[#A89088] py-8 text-center font-light">No upcoming events — create your first.</p>
            )}
          </div>
        </VendorPanel>

        <VendorPanel>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#C4B0A8]" style={{ fontFamily: ORG_DISPLAY }}>
              Recent orders
            </h2>
            <Link to="/vendor/orders">
              <Button variant="ghost" size="sm" className="text-[#E04A2F] hover:text-[#F4A89A] hover:bg-white/5 text-xs h-8">
                View all <ArrowUpRight className="h-3 w-3 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="space-y-2">
            {(data?.recentOrders?.length ? data.recentOrders : []).map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-black/20 border border-[#E5D4CC]/6"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5EDE8]">{order.buyer}</p>
                  <p className="text-xs text-[#A89088]">{order.event}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-[#E5D4CC]">${order.amount}</p>
                  <p className="text-xs text-[#8a7068]">
                    {order.date ? new Date(order.date).toLocaleDateString() : "—"}
                  </p>
                </div>
              </div>
            ))}
            {!data?.recentOrders?.length && (
              <p className="text-sm text-[#A89088] py-8 text-center font-light">No orders yet.</p>
            )}
          </div>
        </VendorPanel>
      </div>
    </VendorPage>
  );
}

