import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Download,
  Filter,
  Undo2,
  ArrowRight,
  ChevronRight,
  ShoppingCart,
  CheckCircle2,
  Ticket,
  Banknote,
  RotateCcw,
  Users,
  Mail,
  Phone,
  CalendarClock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { InstallmentsPanel } from "@/components/vendor/InstallmentsPanel";
import {
  PageHeader,
  StatCard,
  StatStrip,
  FilterChips,
  SearchInput,
  SortMenu,
  EmptyState,
  ErrorState,
  RefreshControl,
  DetailSheet,
  DetailRow,
  StatusBadge,
  CopyButton,
} from "@/components/vendor/VendorKit";
import { fmtMoney, fmtDate, fmtDateTime, fmtNumber } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import {
  fetchOrganizerEvents,
  fetchOrganizerOrders,
  fetchRefundRequests,
  fetchInstallmentPlans,
  type OrganizerOrder,
  type InstallmentPlan,
} from "@/services/organizerApi";

type FilterType = "all" | "tier" | "zone";

const STATUS_ORDER = ["confirmed", "pending", "refund_requested", "refunded", "cancelled"];

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "amount-asc", label: "Lowest amount" },
];

function SkeletonRows({ count = 5, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-2 p-4", className)} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-14 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
      ))}
    </div>
  );
}

export default function VendorOrders() {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const { t } = useLanguage();
  const [showInstallments, setShowInstallments] = useState(false);

  /* ── Event filter syncs with ?eventId= so Events-page deep links preselect it. ── */
  const [searchParams, setSearchParams] = useSearchParams();
  const urlEventId = searchParams.get("eventId") || "all";
  const [selectedEvent, setSelectedEvent] = useState(urlEventId);
  useEffect(() => {
    setSelectedEvent(urlEventId);
  }, [urlEventId]);
  const changeEventFilter = (value: string) => {
    setSelectedEvent(value);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === "all") next.delete("eventId");
        else next.set("eventId", value);
        return next;
      },
      { replace: true }
    );
  };

  /* ── Filters / sort / detail state ── */
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [selectedTier, setSelectedTier] = useState("all");
  const [selectedZone, setSelectedZone] = useState("all");
  const [sortKey, setSortKey] = useState("date-desc");
  const [detailOrder, setDetailOrder] = useState<OrganizerOrder | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  /* ── Data: previous orders stay visible (dimmed) while an event switch / refresh loads. ── */
  const {
    data: ordersData,
    loading: ordersLoading,
    refreshing,
    error: ordersError,
    refresh,
    lastUpdated,
  } = useOrganizerData(
    () => fetchOrganizerOrders(selectedEvent === "all" ? undefined : selectedEvent),
    [selectedEvent]
  );
  // Secondary fetches soft-fail: the page must render fully without them.
  const eventsData = useSoftData(() => fetchOrganizerEvents(), []);
  const events = useMemo(
    () => (eventsData.data ?? []).map((e) => ({ id: e.id, title: e.title })),
    [eventsData.data]
  );
  const refunds = useSoftData(() => fetchRefundRequests(), []);
  // Installment plans for the scoped event — partial payments are "orders not fully paid".
  const installmentsQ = useSoftData(
    () => fetchInstallmentPlans(selectedEvent === "all" ? undefined : { eventId: selectedEvent }),
    [selectedEvent]
  );

  // The real server returns rich rows; the demo backend returns thin ones (no items/
  // eventTitle/quantity/ticketType/zone). Backfill so search, stats and the detail
  // sheet never crash on a missing field.
  const orders = useMemo<OrganizerOrder[]>(() => {
    const titles = new Map(events.map((e) => [e.id, e.title]));
    return (ordersData ?? []).map((o) => ({
      ...o,
      eventTitle: o.eventTitle || titles.get(o.eventId) || "Event",
      quantity: Number(o.quantity) > 0 ? Number(o.quantity) : 1,
      ticketType: o.ticketType || "General",
      zone: o.zone || "—",
      subtotal: Number.isFinite(Number(o.subtotal)) ? Number(o.subtotal) : o.amount,
      fees: Number.isFinite(Number(o.fees)) ? Number(o.fees) : 0,
      items: Array.isArray(o.items) ? o.items : [],
    }));
  }, [ordersData, events]);

  // Refunds are reviewed in the dedicated Refunds center; Orders just surfaces a
  // pointer when requests are waiting so the queue is never silently missed here.
  const pendingRefunds = useMemo(
    () => (refunds.data ?? []).filter((r) => r.status === "pending").length,
    [refunds.data]
  );

  /* ── Derived option lists ── */
  const tiers = useMemo(
    () => Array.from(new Set(orders.map((o) => o.ticketType).filter(Boolean))),
    [orders]
  );
  const zones = useMemo(
    () => Array.from(new Set(orders.map((o) => o.zone).filter((z) => z && z !== "—"))),
    [orders]
  );

  /* ── Filtering: search (name / id / event / email / code) + tier/zone, then status. ── */
  // Search-only base — shared by the stat strip, the list, AND the tier/zone breakdown so
  // every number reflects the active search. (The breakdown intentionally ignores the
  // tier/zone *selection* since it IS the per-tier/zone distribution.)
  const searchedOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (order) =>
        order.buyerName.toLowerCase().includes(q) ||
        order.id.toLowerCase().includes(q) ||
        order.eventTitle.toLowerCase().includes(q) ||
        (order.email || "").toLowerCase().includes(q) ||
        (order.ticketCode || "").toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  const scopedOrders = useMemo(() => {
    return searchedOrders.filter((order) => {
      const matchesTier = filterType !== "tier" || selectedTier === "all" || order.ticketType === selectedTier;
      const matchesZone = filterType !== "zone" || selectedZone === "all" || order.zone === selectedZone;
      return matchesTier && matchesZone;
    });
  }, [searchedOrders, filterType, selectedTier, selectedZone]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of scopedOrders) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return counts;
  }, [scopedOrders]);

  const statusChips = useMemo(
    () => [
      { value: "all", label: "All", count: scopedOrders.length },
      ...STATUS_ORDER.filter((s) => (statusCounts[s] ?? 0) > 0 || statusFilter === s).map((s) => ({
        value: s,
        label: s === "refund_requested" ? "Refund requested" : s.charAt(0).toUpperCase() + s.slice(1),
        count: statusCounts[s] ?? 0,
      })),
    ],
    [scopedOrders.length, statusCounts, statusFilter]
  );

  const filteredOrders = useMemo(() => {
    const rows = statusFilter === "all" ? scopedOrders : scopedOrders.filter((o) => o.status === statusFilter);
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sortKey) {
        case "date-asc":
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        case "amount-desc":
          return (b.amount ?? 0) - (a.amount ?? 0);
        case "amount-asc":
          return (a.amount ?? 0) - (b.amount ?? 0);
        default:
          return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
    });
    return sorted;
  }, [scopedOrders, statusFilter, sortKey]);

  const isFiltered =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    (filterType === "tier" && selectedTier !== "all") ||
    (filterType === "zone" && selectedZone !== "all");

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setFilterType("all");
    setSelectedTier("all");
    setSelectedZone("all");
  };

  /* ── Stats (follow search/tier/zone/event scope; status cards stay per-status). ── */
  const currency = orders[0]?.currency;

  // Installment roll-up: attention counts for the pointer + a map of orderId→plan so
  // any order linked to a still-owed plan is flagged "Not fully paid".
  const installmentAttention = useMemo(() => {
    let active = 0, overdue = 0, outstanding = 0;
    const byOrder = new Map<string, InstallmentPlan>();
    for (const p of installmentsQ.data ?? []) {
      if (p.status === "active") { active += 1; outstanding += p.remaining; }
      if (p.overdue) overdue += 1;
      if (p.orderId && p.status === "active") byOrder.set(p.orderId, p);
    }
    return { active, overdue, outstanding, byOrder };
  }, [installmentsQ.data]);

  const confirmedScoped = useMemo(() => scopedOrders.filter((o) => o.status === "confirmed"), [scopedOrders]);
  const refundedScoped = useMemo(() => scopedOrders.filter((o) => o.status === "refunded"), [scopedOrders]);
  const totalRevenue = confirmedScoped.reduce((sum, o) => sum + o.amount, 0);
  const totalTickets = confirmedScoped.reduce((sum, o) => sum + o.quantity, 0);
  const refundedAmount = refundedScoped.reduce((sum, o) => sum + o.amount, 0);

  /* ── Breakdown by tier / zone (confirmed only — matches the revenue definition). ── */
  const breakdownData = useMemo(() => {
    const confirmed = searchedOrders.filter((o) => o.status === "confirmed");
    const names = filterType === "tier" ? tiers : filterType === "zone" ? zones : [];
    const pick = (o: OrganizerOrder) => (filterType === "tier" ? o.ticketType : o.zone);
    return names
      .map((name) => {
        const group = confirmed.filter((o) => pick(o) === name);
        return {
          name,
          orders: group.length,
          tickets: group.reduce((sum, o) => sum + o.quantity, 0),
          revenue: group.reduce((sum, o) => sum + o.amount, 0),
        };
      })
      .filter((item) => item.orders > 0);
  }, [searchedOrders, filterType, tiers, zones]);

  const breakdownTotals = {
    orders: breakdownData.reduce((sum, item) => sum + item.orders, 0),
    tickets: breakdownData.reduce((sum, item) => sum + item.tickets, 0),
    revenue: breakdownData.reduce((sum, item) => sum + item.revenue, 0),
  };

  /* ── Export ── */
  const exportCsv = () => {
    if (filteredOrders.length === 0) {
      toast({ title: "Nothing to export", variant: "destructive" });
      return;
    }
    const rows: unknown[][] = [
      ["id", "event", "buyer", "email", "phone", "ticketType", "zone", "quantity", "subtotal", "fees", "amount", "currency", "ticketCode", "status", "date"],
      ...filteredOrders.map((o) => [
        o.id, o.eventTitle, o.buyerName, o.email || "", o.phone || "", o.ticketType, o.zone,
        o.quantity, o.subtotal, o.fees, o.amount, o.currency, o.ticketCode || "", o.status, o.date,
      ]),
    ];
    downloadXlsx(`orders-${new Date().toISOString().slice(0, 10)}`, rows, "Orders");
    toast({
      title: "Export ready",
      description: `${filteredOrders.length} order${filteredOrders.length === 1 ? "" : "s"} exported`,
    });
  };

  const openDetail = (order: OrganizerOrder) => {
    setDetailOrder(order);
    setDetailOpen(true);
  };

  /* ── Render ── */

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Orders"
        subtitle="Track and manage all ticket orders"
        actions={
          <>
            <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} lastUpdated={lastUpdated} />
            <Button
              variant="outline"
              onClick={exportCsv}
              className="h-9 shrink-0"
              aria-label={`Export ${filteredOrders.length} orders`}
            >
              <Download className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Export ({fmtNumber(filteredOrders.length)})</span>
              <span className="sm:hidden ml-1">({fmtNumber(filteredOrders.length)})</span>
            </Button>
          </>
        }
      />

      {/* Stats */}
      <div className={cn("transition-opacity", refreshing && "opacity-60")}>
        <StatStrip className="lg:grid-cols-5">
          <StatCard
            label="Total Orders"
            value={fmtNumber(scopedOrders.length)}
            hint={isFiltered || selectedEvent !== "all" ? "Filtered" : "All statuses"}
            icon={ShoppingCart}
            loading={ordersLoading}
          />
          <StatCard
            label="Confirmed"
            value={fmtNumber(confirmedScoped.length)}
            hint={`of ${fmtNumber(scopedOrders.length)} orders`}
            icon={CheckCircle2}
            loading={ordersLoading}
          />
          <StatCard
            label="Tickets"
            value={fmtNumber(totalTickets)}
            hint="Confirmed orders only"
            icon={Ticket}
            loading={ordersLoading}
            to={can("attendees") ? "/vendor/attendees" : undefined}
          />
          <StatCard
            label="Revenue"
            value={fmtMoney(totalRevenue, currency)}
            hint="Confirmed orders only — excludes pending & refunds"
            icon={Banknote}
            loading={ordersLoading}
            to={can("finance") ? "/vendor/finance" : undefined}
          />
          <StatCard
            label="Refunded"
            value={fmtMoney(refundedAmount, currency)}
            hint={`${fmtNumber(refundedScoped.length)} refunded order${refundedScoped.length === 1 ? "" : "s"}`}
            icon={RotateCcw}
            loading={ordersLoading}
            to={can("orders") ? "/vendor/refunds" : undefined}
          />
        </StatStrip>
      </div>

      {/* Filter controls */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 shrink-0">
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
            className="bg-muted/50 rounded-lg p-1 self-start"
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
              <SelectTrigger className="h-11 sm:h-10 w-full sm:w-[160px]">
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
              <SelectTrigger className="h-11 sm:h-10 w-full sm:w-[160px]">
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

          <Select value={selectedEvent} onValueChange={changeEventFilter}>
            <SelectTrigger className="h-11 sm:h-10 w-full sm:w-[200px]">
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

      {/* Breakdown table — shown when a tier/zone lens is active */}
      {filterType !== "all" && (
        <div className={cn("glass-card rounded-xl p-5 transition-opacity", refreshing && "opacity-60")}>
          <h2 className="text-lg font-heading font-semibold mb-4">
            {filterType === "tier" ? "Summary by Tier" : "Summary by Zone"}
          </h2>
          {/* Desktop: the full table. Phones get the stacked cards below instead — no sideways scroll. */}
          <div className="hidden sm:block overflow-x-auto">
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
                    <td className="text-right py-3 px-2 tabular-nums">{fmtNumber(item.orders)}</td>
                    <td className="text-right py-3 px-2 tabular-nums">{fmtNumber(item.tickets)}</td>
                    <td className="text-right py-3 px-2 font-medium text-success tabular-nums">
                      {fmtMoney(item.revenue, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: each tier/zone as a tappable stacked card — same filter toggle + active state. */}
          <div className="space-y-2 sm:hidden">
            {breakdownData.map((item) => {
              const active =
                (filterType === "tier" && selectedTier === item.name) ||
                (filterType === "zone" && selectedZone === item.name);
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={active}
                  aria-label={item.name}
                  onClick={() => {
                    if (filterType === "tier") {
                      setSelectedTier(selectedTier === item.name ? "all" : item.name);
                    } else {
                      setSelectedZone(selectedZone === item.name ? "all" : item.name);
                    }
                  }}
                  className={cn(
                    "w-full text-left rounded-xl border p-3.5 transition-colors",
                    active
                      ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC]"
                      : "border-[#E8E8C4]/8 bg-black/20 active:bg-[#F6F6D6]/5"
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-[#F6F6D6] truncate">{item.name}</span>
                    <span className="shrink-0 font-semibold text-success tabular-nums">
                      {fmtMoney(item.revenue, currency)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-xs text-[#9C9C78]">
                    <span className="tabular-nums">
                      {fmtNumber(item.orders)} <span className="text-[#6E6E54]">orders</span>
                    </span>
                    <span className="tabular-nums">
                      {fmtNumber(item.tickets)} <span className="text-[#6E6E54]">tickets</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-4 bg-black/20 border border-[#F6F6D6]/10 rounded-xl flex items-center justify-between">
            <span className="font-semibold text-[#F6F6D6]">Total</span>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Orders</p>
                <p className="text-[#F6F6D6] font-bold tabular-nums">{fmtNumber(breakdownTotals.orders)}</p>
              </div>
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Tickets</p>
                <p className="text-[#F6F6D6] font-bold tabular-nums">{fmtNumber(breakdownTotals.tickets)}</p>
              </div>
              <div className="text-center">
                <p className="text-[#F6F6D6]/70 text-xs">Revenue</p>
                <p className="text-[#F6F6D6] font-bold text-lg tabular-nums">{fmtMoney(breakdownTotals.revenue, currency)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refunds live in their own center — surface a pointer when any are waiting. */}
      {pendingRefunds > 0 && (
        <Link
          to="/vendor/refunds"
          className="flex items-center gap-3 glass-card rounded-xl p-4 min-h-[2.75rem] border border-amber-500/25 hover:border-amber-500/40 active:bg-amber-500/5 transition-colors group"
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

      {/* Installment plans — partial payments are "orders not fully paid". Pointer toggles
          an inline tracker scoped to the current event filter. */}
      {installmentAttention.active > 0 && (
        <button
          type="button"
          onClick={() => setShowInstallments((v) => !v)}
          className="w-full flex items-center gap-3 glass-card rounded-xl p-4 min-h-[2.75rem] border border-[#AA2C1F]/30 hover:border-[#AA2C1F]/50 active:bg-[#3A0D0A]/10 transition-colors group text-left"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3A0D0A]/40 text-[#E5B8A0]">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t("installments.ordersPointer", { n: installmentAttention.active })}</p>
            <p className="text-xs text-muted-foreground">
              {t("installments.ordersPointerHint", {
                overdue: installmentAttention.overdue,
                amount: fmtMoney(installmentAttention.outstanding, currency),
              })}
            </p>
          </div>
          <span className="flex items-center gap-1 text-sm text-[#E5B8A0] shrink-0">
            {t("installments.review")}
            <ChevronRight className={cn("h-4 w-4 transition-transform", showInstallments && "rotate-90")} />
          </span>
        </button>
      )}
      {showInstallments && (
        <div className="glass-card rounded-xl p-4 sm:p-5">
          <InstallmentsPanel
            eventId={selectedEvent === "all" ? undefined : selectedEvent}
            currency={currency}
            canEdit={can("orders", "edit")}
            heading={false}
          />
        </div>
      )}

      {/* Search + sort + status chips — sticky under the top bar on phones */}
      <div className="sticky top-[3.75rem] z-40 -mx-4 px-4 py-2 sm:-mx-6 sm:px-6 bg-[#050503]/90 backdrop-blur-md md:static md:z-auto md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search order ID, buyer, email, event, code…"
            className="flex-1"
          />
          <SortMenu value={sortKey} onChange={setSortKey} options={SORT_OPTIONS} className="w-full sm:w-auto" />
        </div>
        <FilterChips
          value={statusFilter}
          onChange={setStatusFilter}
          options={statusChips}
          aria-label="Filter orders by status"
        />
      </div>

      {isFiltered && !ordersLoading && (
        <p className="text-xs text-muted-foreground -mt-2">
          Showing {fmtNumber(filteredOrders.length)} of {fmtNumber(orders.length)} orders
        </p>
      )}

      {/* Orders */}
      <div className="glass-card rounded-xl overflow-hidden">
        {ordersError && !ordersData ? (
          <ErrorState message={ordersError} onRetry={() => void refresh()} />
        ) : ordersLoading ? (
          <SkeletonRows count={6} />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No orders yet"
            hint={
              selectedEvent !== "all"
                ? "This event has no orders so far. Try another event or check back later."
                : "Ticket orders will show up here as soon as sales start."
            }
            action={
              selectedEvent !== "all" ? (
                <Button variant="outline" className="h-11 sm:h-10" onClick={() => changeEventFilter("all")}>
                  Show all events
                </Button>
              ) : undefined
            }
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No orders match"
            hint="Try a different search, status, tier, or zone."
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className={cn("transition-opacity", refreshing && "opacity-60")}>
            {/* Mobile cards — tap to open the order detail */}
            <div className="md:hidden divide-y divide-border/60">
              {filteredOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => openDetail(order)}
                  className="w-full text-left p-4 flex items-center gap-3 active:bg-[#F6F6D6]/5 transition-colors"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{order.buyerName}</p>
                        <p className="text-xs text-muted-foreground truncate">{order.eventTitle}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold tabular-nums">
                          {fmtMoney(order.amount, order.currency)}{" "}
                          <span className="text-xs text-muted-foreground font-normal">× {order.quantity}</span>
                        </p>
                        <StatusBadge status={order.status} />
                        {installmentAttention.byOrder.has(order.id) && (
                          <span className="mt-1 block rounded-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 px-2 py-0.5 text-[10px] whitespace-nowrap">
                            {t("installments.notFullyPaid")}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{order.ticketType}</Badge>
                      {order.zone && order.zone !== "—" && <span>{order.zone}</span>}
                      <span>{fmtDate(order.date)}</span>
                      <span className="font-mono text-[10px] opacity-70">{order.id}</span>
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#6E6E54] shrink-0" aria-hidden />
                </button>
              ))}
            </div>

            {/* Desktop table — click a row for the full order detail */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead>Order ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="hidden lg:table-cell">Event</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => (
                    <TableRow
                      key={order.id}
                      className="border-border cursor-pointer"
                      onClick={() => openDetail(order)}
                    >
                      <TableCell className="font-mono text-xs">{order.id}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">{order.buyerName}</p>
                          <p className="text-xs text-muted-foreground">{order.email || ""}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{order.eventTitle}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {order.ticketType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{order.zone}</span>
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-semibold tabular-nums">{fmtMoney(order.amount, order.currency)}</span>
                          <span className="text-xs text-muted-foreground ml-1">× {order.quantity}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm" title={order.date}>
                        {fmtDate(order.date)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={order.status} />
                          {installmentAttention.byOrder.has(order.id) && (
                            <span className="rounded-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 px-2 py-0.5 text-[10px] whitespace-nowrap">
                              {t("installments.notFullyPaid")}
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Order detail */}
      <DetailSheet
        open={detailOpen && Boolean(detailOrder)}
        onOpenChange={(open) => {
          setDetailOpen(open);
          if (!open) setDetailOrder(null);
        }}
        title={detailOrder?.buyerName ?? "Order"}
        description={
          detailOrder ? (
            <span className="font-mono text-xs">{detailOrder.id}</span>
          ) : undefined
        }
        footer={
          detailOrder ? (
            <Button asChild variant="outline" className="h-11 w-full">
              <Link to={`/vendor/attendees?eventId=${encodeURIComponent(detailOrder.eventId)}`}>
                <Users className="h-4 w-4 mr-2" /> View attendees of this event
              </Link>
            </Button>
          ) : undefined
        }
      >
        {detailOrder && (
          <div className="space-y-4">
            {/* Installment plan flag — this order is secured by a still-owed plan */}
            {(() => {
              const plan = installmentAttention.byOrder.get(detailOrder.id);
              if (!plan) return null;
              return (
                <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/30 px-3 py-2.5">
                  <p className="text-sm font-medium text-[#E5D4CC] flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" /> {t("installments.notFullyPaid")}
                  </p>
                  <p className="text-xs text-[#C9C9A4] mt-0.5">
                    {t("installments.paidOfTotal", { paid: fmtMoney(plan.paid, plan.currency), total: fmtMoney(plan.total, plan.currency) })}
                    {plan.nextDueAt ? ` · ${t("installments.nextDue", { date: fmtDate(plan.nextDueAt) })}` : ""}
                  </p>
                </div>
              );
            })()}

            {/* Items & seats */}
            {detailOrder.items.length > 0 && (
              <div className="rounded-xl border border-[#E8E8C4]/10 bg-black/20 divide-y divide-[#E8E8C4]/[0.06]">
                {detailOrder.items.map((item, i) => (
                  <div key={item.id || `${item.name}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm text-[#E8E8C4] truncate">{item.name}</p>
                      {item.seat ? <p className="text-xs text-[#9C9C78]">Seat {item.seat}</p> : null}
                    </div>
                    <p className="text-sm text-[#C9C9A4] tabular-nums shrink-0">
                      {item.quantity} × {fmtMoney(item.price, detailOrder.currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Money */}
            <div className="rounded-xl border border-[#E8E8C4]/10 bg-black/20 px-3">
              <div className="flex items-center justify-between py-2.5 border-b border-[#E8E8C4]/[0.06]">
                <span className="text-xs uppercase tracking-wider text-[#6E6E54]">Subtotal</span>
                <span className="text-sm text-[#E8E8C4] tabular-nums">{fmtMoney(detailOrder.subtotal, detailOrder.currency)}</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-[#E8E8C4]/[0.06]">
                <span className="text-xs uppercase tracking-wider text-[#6E6E54]">Fees</span>
                <span className="text-sm text-[#E8E8C4] tabular-nums">{fmtMoney(detailOrder.fees, detailOrder.currency)}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs uppercase tracking-wider text-[#C9C9A4]">Total</span>
                <span className="text-sm font-semibold text-[#F6F6D6] tabular-nums">{fmtMoney(detailOrder.amount, detailOrder.currency)}</span>
              </div>
            </div>

            {/* Order facts */}
            <div>
              <DetailRow label="Status">
                <StatusBadge status={detailOrder.status} />
              </DetailRow>
              <DetailRow label="Date">{fmtDateTime(detailOrder.date)}</DetailRow>
              <DetailRow label="Event">{detailOrder.eventTitle}</DetailRow>
              <DetailRow label="Tier">{detailOrder.ticketType}</DetailRow>
              {detailOrder.zone && detailOrder.zone !== "—" ? (
                <DetailRow label="Zone">{detailOrder.zone}</DetailRow>
              ) : null}
              <DetailRow label="Tickets">{detailOrder.quantity}</DetailRow>
              {detailOrder.ticketCode ? (
                <DetailRow label="Ticket code">
                  <span className="inline-flex items-center gap-1">
                    <span className="font-mono text-xs break-all">{detailOrder.ticketCode}</span>
                    <CopyButton text={detailOrder.ticketCode} label="Copy ticket code" toastTitle="Ticket code copied" className="h-11 w-11 sm:h-8 sm:w-8 shrink-0" />
                  </span>
                </DetailRow>
              ) : null}
              {detailOrder.email ? (
                <DetailRow label="Email">
                  <span className="inline-flex items-center gap-1">
                    <a
                      href={`mailto:${detailOrder.email}`}
                      className="inline-flex items-center gap-1.5 underline underline-offset-2 decoration-[#6E6E54] hover:decoration-[#E8E8C4] break-all"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /> {detailOrder.email}
                    </a>
                    <CopyButton text={detailOrder.email} label="Copy email" toastTitle="Email copied" className="h-11 w-11 sm:h-8 sm:w-8 shrink-0" />
                  </span>
                </DetailRow>
              ) : null}
              {detailOrder.phone ? (
                <DetailRow label="Phone">
                  <span className="inline-flex items-center gap-1">
                    <a
                      href={`tel:${detailOrder.phone}`}
                      className="inline-flex items-center gap-1.5 underline underline-offset-2 decoration-[#6E6E54] hover:decoration-[#E8E8C4]"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden /> {detailOrder.phone}
                    </a>
                    <CopyButton text={detailOrder.phone} label="Copy phone" toastTitle="Phone copied" className="h-11 w-11 sm:h-8 sm:w-8 shrink-0" />
                  </span>
                </DetailRow>
              ) : null}
              <DetailRow label="Order ID">
                <span className="inline-flex items-center gap-1">
                  <span className="font-mono text-xs break-all">{detailOrder.id}</span>
                  <CopyButton text={detailOrder.id} label="Copy order ID" toastTitle="Order ID copied" className="h-11 w-11 sm:h-8 sm:w-8 shrink-0" />
                </span>
              </DetailRow>
            </div>
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
