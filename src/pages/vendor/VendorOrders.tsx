import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Download, Filter, Undo2, ArrowRight } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useToast } from "@/hooks/use-toast";
import {
  fetchOrganizerEvents,
  fetchOrganizerOrders,
  fetchRefundRequests,
  type OrganizerOrder,
  type RefundRequest,
} from "@/services/organizerApi";

const statusColors: Record<string, string> = {
  confirmed: "bg-success/10 text-success",
  refund_requested: "bg-amber-500/10 text-amber-500",
  refunded: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};

function statusLabel(status: string) {
  return status
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

function csvEscape(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

type FilterType = "all" | "tier" | "zone";

export default function VendorOrders() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [orders, setOrders] = useState<OrganizerOrder[]>([]);
  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [selectedTier, setSelectedTier] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<string>("all");
  const [selectedEvent, setSelectedEvent] = useState<string>("all");

  const loadOrders = useCallback(
    async (eventId: string) => {
      setOrdersLoading(true);
      try {
        const o = await fetchOrganizerOrders(eventId === "all" ? undefined : eventId);
        setOrders(o);
      } catch (e) {
        toast({
          title: "Could not load orders",
          description: e instanceof Error ? e.message : undefined,
          variant: "destructive",
        });
      } finally {
        setOrdersLoading(false);
      }
    },
    [toast]
  );

  const loadRefunds = useCallback(async () => {
    try {
      const r = await fetchRefundRequests();
      setRefunds(r);
    } catch (e) {
      toast({
        title: "Could not load refund requests",
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
    }
  }, [toast]);

  useEffect(() => {
    void loadOrders(selectedEvent);
  }, [selectedEvent, loadOrders]);

  useEffect(() => {
    void loadRefunds();
    fetchOrganizerEvents()
      .then((ev) => setEvents(ev.map((e) => ({ id: e.id, title: e.title }))))
      .catch((e: unknown) => {
        toast({
          title: "Could not load events",
          description: e instanceof Error ? e.message : undefined,
          variant: "destructive",
        });
      });
  }, [loadRefunds, toast]);

  // Derive tier / zone option lists from the loaded orders
  const tiers = Array.from(new Set(orders.map((o) => o.ticketType).filter(Boolean)));
  const zones = Array.from(new Set(orders.map((o) => o.zone).filter((z) => z && z !== "—")));

  // Apply all filters
  const filteredOrders = orders.filter((order) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      order.buyerName.toLowerCase().includes(q) ||
      order.id.toLowerCase().includes(q) ||
      order.eventTitle.toLowerCase().includes(q);

    const matchesTier = filterType !== "tier" || selectedTier === "all" || order.ticketType === selectedTier;
    const matchesZone = filterType !== "zone" || selectedZone === "all" || order.zone === selectedZone;

    return matchesSearch && matchesTier && matchesZone;
  });

  // Calculate stats based on filtered orders
  const confirmedFilteredOrders = filteredOrders.filter((o) => o.status === "confirmed");
  const totalRevenue = confirmedFilteredOrders.reduce((sum, o) => sum + o.amount, 0);
  const totalTickets = confirmedFilteredOrders.reduce((sum, o) => sum + o.quantity, 0);
  const totalOrders = filteredOrders.length;
  const confirmedOrders = confirmedFilteredOrders.length;

  // Get breakdown data for the summary table
  const getBreakdownData = () => {
    const confirmed = orders.filter((o) => o.status === "confirmed");

    if (filterType === "tier") {
      return tiers
        .map((tier) => {
          const tierOrders = confirmed.filter((o) => o.ticketType === tier);
          return {
            name: tier,
            orders: tierOrders.length,
            tickets: tierOrders.reduce((sum, o) => sum + o.quantity, 0),
            revenue: tierOrders.reduce((sum, o) => sum + o.amount, 0),
          };
        })
        .filter((item) => item.orders > 0);
    } else if (filterType === "zone") {
      return zones
        .map((zone) => {
          const zoneOrders = confirmed.filter((o) => o.zone === zone);
          return {
            name: zone,
            orders: zoneOrders.length,
            tickets: zoneOrders.reduce((sum, o) => sum + o.quantity, 0),
            revenue: zoneOrders.reduce((sum, o) => sum + o.amount, 0),
          };
        })
        .filter((item) => item.orders > 0);
    }
    return [];
  };

  const breakdownData = getBreakdownData();
  const breakdownTotals = {
    orders: breakdownData.reduce((sum, item) => sum + item.orders, 0),
    tickets: breakdownData.reduce((sum, item) => sum + item.tickets, 0),
    revenue: breakdownData.reduce((sum, item) => sum + item.revenue, 0),
  };

  const exportCsv = () => {
    if (filteredOrders.length === 0) {
      toast({ title: "Nothing to export", variant: "destructive" });
      return;
    }
    const header = ["id", "event", "buyer", "email", "ticketType", "zone", "quantity", "amount", "currency", "status", "date"];
    const rows = filteredOrders.map((o) =>
      [o.id, o.eventTitle, o.buyerName, o.email || "", o.ticketType, o.zone, o.quantity, o.amount, o.currency, o.status, o.date]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Export ready", description: `${filteredOrders.length} orders exported` });
  };

  // Refunds are reviewed in the dedicated Refunds center; Orders just surfaces a
  // pointer when requests are waiting so the queue is never silently missed here.
  const pendingRefunds = refunds.filter((r) => r.status === "pending").length;

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-row items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold">Orders</h1>
          <p className="text-muted-foreground text-sm">Track and manage all ticket orders</p>
        </div>
        <Button variant="outline" onClick={exportCsv} className="shrink-0">
          <Download className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Export All</span>
        </Button>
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
            <ToggleGroupItem value="all" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
              All
            </ToggleGroupItem>
            <ToggleGroupItem value="tier" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
              By Tier
            </ToggleGroupItem>
            <ToggleGroupItem value="zone" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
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
                {tiers.map((tier) => (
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
                {zones.map((zone) => (
                  <SelectItem key={zone} value={zone}>{zone}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={selectedEvent} onValueChange={setSelectedEvent}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All events" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All events</SelectItem>
              {events.map((e) => (
                <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Orders</p>
          <p className="text-2xl font-bold">{totalOrders}</p>
          {filterType !== "all" && (
            <p className="text-xs text-primary mt-1">Filtered</p>
          )}
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Confirmed</p>
          <p className="text-2xl font-bold">{confirmedOrders}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Tickets</p>
          <p className="text-2xl font-bold">{totalTickets}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Revenue</p>
          <p className="text-2xl font-bold text-success">${totalRevenue.toLocaleString()}</p>
        </div>
      </div>

      {/* Breakdown Table - Show when filter is active */}
      {filterType !== "all" && (
        <div className="glass-card rounded-xl p-5">
          <h2 className="text-lg font-heading font-semibold mb-4">
            {filterType === "tier" ? "Summary by Tier" : "Summary by Zone"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">
                    {filterType === "tier" ? "Tier" : "Zone"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Orders</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Tickets</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {breakdownData.map((item) => (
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
                    <td className="text-right py-3 px-2">{item.orders}</td>
                    <td className="text-right py-3 px-2">{item.tickets}</td>
                    <td className="text-right py-3 px-2 font-medium text-success">${item.revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Total Summary Card */}
          <div className="mt-4 p-4 bg-primary rounded-xl flex items-center justify-between">
            <span className="font-semibold text-[#F6F6D6]">Total</span>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Orders</p>
                <p className="text-[#F6F6D6] font-bold">{breakdownTotals.orders}</p>
              </div>
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Tickets</p>
                <p className="text-[#F6F6D6] font-bold">{breakdownTotals.tickets}</p>
              </div>
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Revenue</p>
                <p className="text-[#F6F6D6] font-bold text-lg">${breakdownTotals.revenue.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by order ID, customer, or event..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Refunds live in their own center — surface a pointer when any are waiting. */}
      {pendingRefunds > 0 && (
        <Link
          to="/vendor/refunds"
          className="flex items-center gap-3 glass-card rounded-xl p-4 border border-amber-500/25 hover:border-amber-500/40 transition-colors group"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <Undo2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {pendingRefunds} refund {pendingRefunds === 1 ? "request" : "requests"} waiting for review
            </p>
            <p className="text-xs text-muted-foreground">Approve or deny them in the Refunds center.</p>
          </div>
          <span className="flex items-center gap-1 text-sm text-amber-500 shrink-0">
            Review
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {/* Orders */}
      <div className="glass-card rounded-xl overflow-hidden">
        {/* Mobile cards */}
        <div className="md:hidden">
          {ordersLoading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading orders…</p>
          ) : filteredOrders.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No orders found</p>
          ) : (
            <div className="divide-y divide-border/60">
              {filteredOrders.map((order) => (
                <div key={order.id} className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{order.buyerName}</p>
                      <p className="text-xs text-muted-foreground truncate">{order.eventTitle}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold tabular-nums">
                        ${order.amount} <span className="text-xs text-muted-foreground font-normal">× {order.quantity}</span>
                      </p>
                      <Badge variant="secondary" className={statusColors[order.status] || "bg-muted text-muted-foreground"}>
                        {statusLabel(order.status)}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px]">{order.ticketType}</Badge>
                    {order.zone && order.zone !== "—" && <span>{order.zone}</span>}
                    <span>{new Date(order.date).toLocaleDateString()}</span>
                    <span className="font-mono text-[10px] opacity-70">{order.id}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Order ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden lg:table-cell">Event</TableHead>
              <TableHead className="hidden md:table-cell">Tier</TableHead>
              <TableHead className="hidden md:table-cell">Zone</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ordersLoading ? (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  Loading orders…
                </TableCell>
              </TableRow>
            ) : filteredOrders.length === 0 ? (
              <TableRow className="border-border">
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  No orders found
                </TableCell>
              </TableRow>
            ) : (
              filteredOrders.map((order) => (
                <TableRow key={order.id} className="border-border">
                  <TableCell className="font-mono text-xs">{order.id}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{order.buyerName}</p>
                      <p className="text-xs text-muted-foreground hidden sm:block">{order.email || ""}</p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{order.eventTitle}</TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge variant="outline" className="text-xs">
                      {order.ticketType}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className="text-sm text-muted-foreground">{order.zone}</span>
                  </TableCell>
                  <TableCell>
                    <div>
                      <span className="font-semibold">${order.amount}</span>
                      <span className="text-xs text-muted-foreground ml-1">× {order.quantity}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">
                    {new Date(order.date).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={statusColors[order.status] || "bg-muted text-muted-foreground"}>
                      {statusLabel(order.status)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
}
