import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Area, AreaChart, Bar as ChartBar, BarChart, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  TrendingUp, TrendingDown, Users, Ticket, DollarSign, Calendar, Download, FileText, Plus, Mail, Trash2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { usePanelPrefs } from "@/hooks/usePanelPrefs";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { fmtMoney, fmtNumber, fmtPct, fmtTimeAgo, clampPct } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { VendorLoading } from "@/components/vendor/VendorUi";
import {
  Bar as MeterBar,
  CustomizePanelButton,
  EmptyState,
  ErrorState,
  FilterChips,
  PageHeader,
  RefreshControl,
  SearchInput,
  StatCard,
  StatStrip,
} from "@/components/vendor/VendorKit";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import {
  fetchAnalytics, fetchOrganizerAttendees, fetchOrganizerEvents, fetchOrganizerOrders,
  fetchReports, createReport, deleteReport,
  type OrganizerAttendee, type OrganizerEventRow, type OrganizerOrder, type ScheduledReport,
} from "@/services/organizerApi";

/* ─────────────────────────── Range helpers ─────────────────────────── */

const RANGE_DAYS: Record<string, number | null> = {
  "last-7": 7,
  "last-30": 30,
  "last-90": 90,
  "all-time": null,
};

const RANGE_OPTIONS = [
  { value: "last-7", label: "7d" },
  { value: "last-30", label: "30d" },
  { value: "last-90", label: "90d" },
  { value: "all-time", label: "All" },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

/** Paid-ish orders only — cancelled/refunded/pending don't count as sales. */
const isSold = (o: OrganizerOrder) => o.status === "confirmed" || o.status === "refund_requested";

/* ─────────────────────────── Toggleable insight sections ─────────────────────────── */

const ANALYTICS_SECTIONS = {
  trend: { label: "Revenue & tickets trend", default: true, description: "Main chart over the selected range" },
  topEvents: { label: "Top events", default: true, description: "Ranked by revenue" },
  ticketTypes: { label: "Sales by ticket type", default: true, description: "From order line items" },
  checkinRate: { label: "Check-in rate by event", default: true, description: "Checked-in vs total attendees" },
  dayOfWeek: { label: "Revenue by day of week", default: false, description: "Which weekdays sell best" },
  hourOfDay: { label: "Orders by hour of day", default: false, description: "Find peak selling hours" },
  aov: { label: "Average order value", default: false, description: "AOV trend over the range" },
  buyers: { label: "New vs repeat buyers", default: false, description: "By buyer email" },
};

/* ─────────────────────────── Chart tooltips (dark, no white recharts box) ─────────────────────────── */

type TipPayload = ReadonlyArray<{ payload?: Record<string, unknown> }>;

function TipShell({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-[#E8E8C4]/15 bg-[#13130D] px-3 py-2 text-xs shadow-xl">{children}</div>;
}

function TrendTooltip({ active, payload }: { active?: boolean; payload?: TipPayload }) {
  const p = payload?.[0]?.payload as { label?: string; revenue?: number; tickets?: number } | undefined;
  if (!active || !p) return null;
  return (
    <TipShell>
      <p className="text-[#9C9C78] mb-0.5">{p.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{fmtMoney(p.revenue ?? 0)}</p>
      <p className="text-[#C9C9A4] tabular-nums">{fmtNumber(p.tickets ?? 0)} tickets</p>
    </TipShell>
  );
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: TipPayload }) {
  const p = payload?.[0]?.payload as { label?: string; revenue?: number; orders?: number } | undefined;
  if (!active || !p) return null;
  return (
    <TipShell>
      <p className="text-[#9C9C78] mb-0.5">{p.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{fmtMoney(p.revenue ?? 0)}</p>
      <p className="text-[#C9C9A4] tabular-nums">{fmtNumber(p.orders ?? 0)} orders</p>
    </TipShell>
  );
}

function HourTooltip({ active, payload }: { active?: boolean; payload?: TipPayload }) {
  const p = payload?.[0]?.payload as { label?: string; orders?: number; tickets?: number } | undefined;
  if (!active || !p) return null;
  return (
    <TipShell>
      <p className="text-[#9C9C78] mb-0.5">{p.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{fmtNumber(p.orders ?? 0)} orders</p>
      <p className="text-[#C9C9A4] tabular-nums">{fmtNumber(p.tickets ?? 0)} tickets</p>
    </TipShell>
  );
}

function AovTooltip({ active, payload }: { active?: boolean; payload?: TipPayload }) {
  const p = payload?.[0]?.payload as { label?: string; aov?: number; orders?: number } | undefined;
  if (!active || !p) return null;
  return (
    <TipShell>
      <p className="text-[#9C9C78] mb-0.5">{p.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{fmtMoney(p.aov ?? 0)} avg</p>
      <p className="text-[#C9C9A4] tabular-nums">{fmtNumber(p.orders ?? 0)} orders</p>
    </TipShell>
  );
}

/* ─────────────────────────── Insight card chrome ─────────────────────────── */

function InsightCard({
  title,
  hint,
  onExport,
  exportDisabled,
  children,
}: {
  title: string;
  hint?: string;
  onExport?: () => void;
  exportDisabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="vendor-card rounded-xl p-5">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h2 className="font-semibold text-[#F6F6D6]">{title}</h2>
          {hint ? <p className="text-xs text-[#6E6E54] font-light mt-0.5">{hint}</p> : null}
        </div>
        {onExport ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Export ${title} CSV`}
            onClick={onExport}
            disabled={exportDisabled}
            className="h-9 w-9 text-[#6E6E54] hover:text-[#F6F6D6] shrink-0"
          >
            <Download className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function SoftNote({ message = "Needs order data — unavailable in demo." }: { message?: string }) {
  return <p className="text-sm text-[#6E6E54] font-light">{message}</p>;
}

function PulseRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-7 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
      ))}
    </div>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export default function VendorAnalytics() {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("analytics", "edit");
  const isMobile = useIsMobile();

  const [timeFilter, setTimeFilter] = useState("last-30");
  const [eventFilter, setEventFilter] = useState("all");
  const [attendeeQuery, setAttendeeQuery] = useState("");

  const prefs = usePanelPrefs("analytics", ANALYTICS_SECTIONS);
  const { visible } = prefs;

  /* ── Data ── */

  const analytics = useOrganizerData(() => fetchAnalytics(timeFilter, eventFilter), [timeFilter, eventFilter]);
  const reportsState = useOrganizerData(() => fetchReports(), []);
  // Soft secondary fetches — never break the page when they fail (e.g. demo mode).
  const eventsState = useSoftData<OrganizerEventRow[]>(() => fetchOrganizerEvents(), []);
  const ordersState = useSoftData<OrganizerOrder[]>(
    () => fetchOrganizerOrders(eventFilter === "all" ? undefined : eventFilter),
    [eventFilter]
  );
  const attendeesState = useSoftData<OrganizerAttendee[]>(
    () => fetchOrganizerAttendees(eventFilter === "all" ? undefined : eventFilter),
    [eventFilter]
  );

  const data = analytics.data;
  const events = eventsState.data ?? [];
  const ordersData = ordersState.data;
  const attendeesData = attendeesState.data;
  const reports = reportsState.data ?? [];

  // Refresh fires immediately, every click — no cooldown. The button only disables in flight.
  const handleRefresh = () => {
    void analytics.refresh();
    void reportsState.refresh();
    void ordersState.refresh();
    void attendeesState.refresh();
    void eventsState.refresh();
  };

  /* ── Client-side insight computations (orders/attendees scoped to range + event) ── */

  const scopedOrders = useMemo(() => {
    const rows = ordersData ?? [];
    const days = RANGE_DAYS[timeFilter] ?? null;
    const start = days == null ? null : Date.now() - days * 86_400_000;
    return rows.filter((o) => {
      if (eventFilter !== "all" && o.eventId !== eventFilter) return false;
      if (start != null) {
        const t = new Date(o.date).getTime();
        if (!Number.isFinite(t) || t < start) return false;
      }
      return true;
    });
  }, [ordersData, timeFilter, eventFilter]);

  const soldOrders = useMemo(() => scopedOrders.filter(isSold), [scopedOrders]);

  const ticketTypeRows = useMemo(() => {
    const map = new Map<string, { name: string; tickets: number; revenue: number }>();
    for (const o of soldOrders) {
      const items = o.items?.length
        ? o.items
        : [{ name: o.ticketType || "General", quantity: o.quantity || 1, price: (o.amount || 0) / Math.max(1, o.quantity || 1) }];
      for (const it of items) {
        const key = it.name || "General";
        const cur = map.get(key) ?? { name: key, tickets: 0, revenue: 0 };
        cur.tickets += it.quantity || 0;
        cur.revenue += (it.price || 0) * (it.quantity || 0);
        map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [soldOrders]);
  const maxTicketTypeRevenue = Math.max(1, ...ticketTypeRows.map((t) => t.revenue));

  const checkinRows = useMemo(() => {
    const rows = attendeesData ?? [];
    const map = new Map<string, { id: string; title: string; total: number; checked: number }>();
    for (const a of rows) {
      if (eventFilter !== "all" && a.eventId !== eventFilter) continue;
      const cur = map.get(a.eventId) ?? { id: a.eventId, title: a.eventTitle, total: 0, checked: 0 };
      const qty = a.quantity || 1;
      cur.total += qty;
      if (a.checkedIn) cur.checked += qty;
      map.set(a.eventId, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [attendeesData, eventFilter]);

  const dayOfWeekRows = useMemo(() => {
    const out = WEEKDAYS.map((label) => ({ label, revenue: 0, orders: 0 }));
    for (const o of soldOrders) {
      const d = new Date(o.date);
      if (Number.isNaN(d.getTime())) continue;
      const row = out[d.getDay()];
      row.revenue += o.amount || 0;
      row.orders += 1;
    }
    return [...out.slice(1), out[0]]; // Monday first
  }, [soldOrders]);

  const hourRows = useMemo(() => {
    const out = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: hourLabel(h), orders: 0, tickets: 0 }));
    for (const o of soldOrders) {
      const d = new Date(o.date);
      if (Number.isNaN(d.getTime())) continue;
      const row = out[d.getHours()];
      row.orders += 1;
      row.tickets += o.quantity || 0;
    }
    return out;
  }, [soldOrders]);
  const peakHour = useMemo(
    () => hourRows.reduce((best, r) => (r.orders > best.orders ? r : best), hourRows[0]),
    [hourRows]
  );

  const aovRows = useMemo(() => {
    const monthly = timeFilter === "all-time";
    const map = new Map<string, { ts: number; label: string; total: number; orders: number }>();
    for (const o of soldOrders) {
      const d = new Date(o.date);
      if (Number.isNaN(d.getTime())) continue;
      const key = monthly ? `${d.getFullYear()}-${d.getMonth()}` : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const cur =
        map.get(key) ??
        {
          ts: monthly
            ? new Date(d.getFullYear(), d.getMonth(), 1).getTime()
            : new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
          label: monthly
            ? d.toLocaleDateString("en-US", { month: "short", year: "2-digit" })
            : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          total: 0,
          orders: 0,
        };
      cur.total += o.amount || 0;
      cur.orders += 1;
      map.set(key, cur);
    }
    return [...map.values()]
      .sort((a, b) => a.ts - b.ts)
      .map((r) => ({ label: r.label, aov: r.orders ? r.total / r.orders : 0, orders: r.orders }));
  }, [soldOrders, timeFilter]);

  const buyerStats = useMemo(() => {
    const all = ordersData ?? [];
    const earliest = new Map<string, number>();
    for (const o of all) {
      if (eventFilter !== "all" && o.eventId !== eventFilter) continue;
      if (!isSold(o)) continue;
      const key = (o.email || o.buyerName || "").toLowerCase();
      if (!key) continue;
      const t = new Date(o.date).getTime();
      if (!Number.isFinite(t)) continue;
      const cur = earliest.get(key);
      if (cur == null || t < cur) earliest.set(key, t);
    }
    const days = RANGE_DAYS[timeFilter] ?? null;
    const start = days == null ? null : Date.now() - days * 86_400_000;
    let newBuyers = 0;
    let returning = 0;
    const seen = new Set<string>();
    for (const o of soldOrders) {
      const key = (o.email || o.buyerName || "").toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const first = earliest.get(key);
      if (start == null || (first != null && first >= start)) newBuyers += 1;
      else returning += 1;
    }
    return { newBuyers, returning, total: newBuyers + returning };
  }, [ordersData, soldOrders, eventFilter, timeFilter]);

  /* ── CSV exports ── */

  const exportCard = (name: string, rows: unknown[][]) => {
    downloadCsv(`analytics-${name}-${timeFilter}`, rows);
    toast({ title: "Export ready", description: "CSV downloaded." });
  };

  const handleExportCsv = () => {
    const totals = data?.totals;
    if (!totals) return;
    const rows: unknown[][] = [
      ["Metric", "Value"],
      ["Total Revenue", totals.revenue],
      ["Tickets Sold", totals.ticketsSold],
      ["Unique Attendees", totals.uniqueAttendees],
      ["Total Events", totals.eventCount],
      [],
      ["Period", "Revenue", "Tickets"],
      ...(data?.series ?? []).map((s) => [s.label, s.revenue, s.tickets]),
    ];
    if (visible.topEvents && (data?.topEvents ?? []).length > 0) {
      rows.push([], ["Top Events"], ["Rank", "Event", "Tickets", "Revenue"]);
      (data?.topEvents ?? []).forEach((e, i) => rows.push([i + 1, e.name, e.tickets, e.revenue]));
    }
    if (visible.ticketTypes && ordersData != null && ticketTypeRows.length > 0) {
      rows.push([], ["Sales by Ticket Type"], ["Ticket type", "Tickets", "Revenue"]);
      ticketTypeRows.forEach((t) => rows.push([t.name, t.tickets, Number(t.revenue.toFixed(2))]));
    }
    if (visible.checkinRate && attendeesData != null && checkinRows.length > 0) {
      rows.push([], ["Check-in Rate"], ["Event", "Checked in", "Total", "Rate %"]);
      checkinRows.forEach((r) => rows.push([r.title, r.checked, r.total, r.total ? Number(((r.checked / r.total) * 100).toFixed(1)) : 0]));
    }
    if (visible.dayOfWeek && ordersData != null) {
      rows.push([], ["Revenue by Day of Week"], ["Weekday", "Revenue", "Orders"]);
      dayOfWeekRows.forEach((r) => rows.push([r.label, Number(r.revenue.toFixed(2)), r.orders]));
    }
    if (visible.hourOfDay && ordersData != null) {
      rows.push([], ["Orders by Hour"], ["Hour", "Orders", "Tickets"]);
      hourRows.forEach((r) => rows.push([r.label, r.orders, r.tickets]));
    }
    if (visible.aov && ordersData != null && aovRows.length > 0) {
      rows.push([], ["Average Order Value"], ["Period", "AOV", "Orders"]);
      aovRows.forEach((r) => rows.push([r.label, Number(r.aov.toFixed(2)), r.orders]));
    }
    if (visible.buyers && ordersData != null) {
      rows.push([], ["New vs Repeat Buyers"], ["New buyers", buyerStats.newBuyers], ["Returning buyers", buyerStats.returning]);
    }
    downloadCsv(`analytics-${timeFilter}`, rows);
    toast({ title: "Export ready", description: "Analytics CSV downloaded." });
  };

  /* ── Scheduled reports (kept) ── */

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newFrequency, setNewFrequency] = useState("weekly");
  const [newRecipients, setNewRecipients] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ScheduledReport | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleCreateReport = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createReport({ name: newName.trim(), frequency: newFrequency, recipients: newRecipients.trim() || undefined });
      toast({ title: "Report created", description: `"${newName.trim()}" was scheduled.` });
      setCreateOpen(false);
      setNewName("");
      setNewFrequency("weekly");
      setNewRecipients("");
      await reportsState.refresh();
    } catch (e) {
      toast({
        title: "Failed to create report",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReport(deleteTarget.id);
      toast({ title: "Report deleted", description: `"${deleteTarget.name}" was removed.` });
      setDeleteTarget(null);
      await reportsState.refresh();
    } catch (e) {
      toast({
        title: "Failed to delete report",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  /* ── Repeat attendees (insights tab) ── */

  const repeatRows = data?.repeatAttendees ?? [];
  const filteredRepeat = useMemo(() => {
    const q = attendeeQuery.trim().toLowerCase();
    if (!q) return repeatRows;
    return repeatRows.filter(
      (a) => (a.name || "").toLowerCase().includes(q) || (a.email || "").toLowerCase().includes(q)
    );
  }, [repeatRows, attendeeQuery]);

  /* ── KPI cards ── */

  const totals = data?.totals;
  const series = data?.series ?? [];

  const deltaHint = (pct: number, suffix = "vs previous period") => (
    <span className={cn("inline-flex items-center gap-1", pct >= 0 ? "text-emerald-400" : "text-red-400")}>
      {pct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {fmtPct(pct)} {suffix}
    </span>
  );

  const overviewDimmed = analytics.refreshing || ordersState.refreshing || attendeesState.refreshing;
  const ordersPending = ordersData == null && (ordersState.loading || ordersState.refreshing);
  const attendeesPending = attendeesData == null && (attendeesState.loading || attendeesState.refreshing);

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="ANALYTICS"
        subtitle="Track performance and insights"
        actions={
          <>
            <RefreshControl
              refreshing={analytics.loading || analytics.refreshing}
              onRefresh={handleRefresh}
              lastUpdated={analytics.lastUpdated}
            />
            <CustomizePanelButton prefs={prefs} title="Customize insights" />
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!data}
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
            >
              <Download className="h-4 w-4" />
              <span className="ml-1.5">Export CSV</span>
            </Button>
          </>
        }
      />

      {/* Filters — range chips + event select (full-width on phones) */}
      <div className="vendor-card rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <FilterChips
          aria-label="Date range"
          value={timeFilter}
          onChange={setTimeFilter}
          options={RANGE_OPTIONS}
          className="sm:flex-1"
        />
        <Select value={eventFilter} onValueChange={setEventFilter}>
          <SelectTrigger
            aria-label="Filter by event"
            className="w-full sm:w-56 h-11 sm:h-10 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-zinc-300"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[hsl(0,0%,9%)] border-[hsl(0,0%,16%)] text-zinc-200">
            <SelectItem value="all">All Events</SelectItem>
            {events.map((ev) => (
              <SelectItem key={ev.id} value={ev.id}>{ev.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-[#F6F6D6]/5 border border-[#F6F6D6]/8">
          <TabsTrigger value="overview" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Overview</TabsTrigger>
          <TabsTrigger value="reports" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Scheduled Reports</TabsTrigger>
          <TabsTrigger value="insights" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Attendee Insights</TabsTrigger>
        </TabsList>

        {/* ───────────── Overview ───────────── */}
        <TabsContent value="overview" className="space-y-5 sm:space-y-6">
          <div className={cn("space-y-5 sm:space-y-6 transition-opacity", overviewDimmed && "opacity-60")}>
            {analytics.error && !data ? (
              <div className="vendor-card rounded-xl">
                <ErrorState message={analytics.error} onRetry={() => void analytics.refresh()} />
              </div>
            ) : (
              <>
                {/* KPI row */}
                <StatStrip>
                  <StatCard
                    label="Total Revenue"
                    value={fmtMoney(totals?.revenue ?? 0)}
                    hint={deltaHint(totals?.revenueDeltaPct ?? 0)}
                    icon={DollarSign}
                    loading={analytics.loading}
                  />
                  <StatCard
                    label="Tickets Sold"
                    value={fmtNumber(totals?.ticketsSold ?? 0)}
                    hint={deltaHint(totals?.ticketsDeltaPct ?? 0)}
                    icon={Ticket}
                    loading={analytics.loading}
                  />
                  <StatCard
                    label="Unique Attendees"
                    value={fmtNumber(totals?.uniqueAttendees ?? 0)}
                    hint={deltaHint(totals?.attendeesDeltaPct ?? 0)}
                    icon={Users}
                    loading={analytics.loading}
                  />
                  <StatCard
                    label="Total Events"
                    value={fmtNumber(totals?.eventCount ?? 0)}
                    hint={
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <TrendingUp className="h-3 w-3" /> +{fmtNumber(totals?.eventsNew ?? 0)} new
                      </span>
                    }
                    icon={Calendar}
                    loading={analytics.loading}
                  />
                </StatStrip>

                {/* Revenue & tickets chart */}
                {visible.trend ? (
                  <InsightCard
                    title="Revenue & Tickets"
                    hint="Area is revenue, bars are tickets sold"
                    onExport={() =>
                      exportCard("trend", [["Period", "Revenue", "Tickets"], ...series.map((s) => [s.label, s.revenue, s.tickets])])
                    }
                    exportDisabled={series.length === 0}
                  >
                    {analytics.loading ? (
                      <div className="h-[220px] sm:h-[280px] rounded-xl bg-[#F6F6D6]/5 animate-pulse" aria-hidden />
                    ) : series.length === 0 ? (
                      <p className="text-sm text-[#6E6E54] font-light">No sales in this period yet.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={isMobile ? 220 : 280}>
                        <ComposedChart data={series} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="analyticsRev" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F6F6D6" stopOpacity={0.35} />
                              <stop offset="100%" stopColor="#F6F6D6" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <XAxis
                            dataKey="label"
                            tick={{ fill: "#6E6E54", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            interval="preserveStartEnd"
                            minTickGap={24}
                          />
                          <YAxis yAxisId="rev" hide />
                          <YAxis yAxisId="tix" hide />
                          <Tooltip content={<TrendTooltip />} cursor={{ stroke: "#E8E8C4", strokeOpacity: 0.15 }} />
                          <ChartBar yAxisId="tix" dataKey="tickets" fill="#AA2C1F" fillOpacity={0.4} radius={[3, 3, 0, 0]} maxBarSize={28} />
                          <Area yAxisId="rev" type="monotone" dataKey="revenue" stroke="#F6F6D6" strokeWidth={2} fill="url(#analyticsRev)" />
                        </ComposedChart>
                      </ResponsiveContainer>
                    )}
                  </InsightCard>
                ) : null}
              </>
            )}

            {/* Toggleable insight cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {visible.topEvents && !(analytics.error && !data) ? (
                <InsightCard
                  title="Top Events"
                  hint="Ranked by revenue in this period"
                  onExport={() =>
                    exportCard("top-events", [
                      ["Rank", "Event", "Tickets", "Revenue"],
                      ...(data?.topEvents ?? []).map((e, i) => [i + 1, e.name, e.tickets, e.revenue]),
                    ])
                  }
                  exportDisabled={(data?.topEvents ?? []).length === 0}
                >
                  {analytics.loading ? (
                    <PulseRows />
                  ) : (data?.topEvents ?? []).length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No event sales in this period yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {(data?.topEvents ?? []).map((e, i) => (
                        <div key={e.id} className="flex items-center gap-3 p-3 rounded-lg bg-[#F6F6D6]/5">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-[#F6F6D6] truncate">{e.name}</p>
                            <p className="text-xs text-zinc-500 font-light">{fmtNumber(e.tickets)} tickets</p>
                          </div>
                          <p className="font-semibold text-sm text-[#F6F6D6] tabular-nums shrink-0">{fmtMoney(e.revenue)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </InsightCard>
              ) : null}

              {visible.ticketTypes ? (
                <InsightCard
                  title="Sales by Ticket Type"
                  hint="Confirmed orders in this period"
                  onExport={() =>
                    exportCard("ticket-types", [
                      ["Ticket type", "Tickets", "Revenue"],
                      ...ticketTypeRows.map((t) => [t.name, t.tickets, Number(t.revenue.toFixed(2))]),
                    ])
                  }
                  exportDisabled={ordersData == null || ticketTypeRows.length === 0}
                >
                  {ordersPending ? (
                    <PulseRows />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : ticketTypeRows.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No orders in this period.</p>
                  ) : (
                    <div className="space-y-3">
                      {ticketTypeRows.slice(0, 8).map((t) => (
                        <div key={t.name}>
                          <div className="flex items-center justify-between gap-2 text-sm mb-1">
                            <span className="text-[#E8E8C4] truncate">{t.name}</span>
                            <span className="text-[#9C9C78] tabular-nums shrink-0 text-xs">
                              {fmtNumber(t.tickets)} · {fmtMoney(t.revenue)}
                            </span>
                          </div>
                          <MeterBar value={t.revenue} max={maxTicketTypeRevenue} />
                        </div>
                      ))}
                    </div>
                  )}
                </InsightCard>
              ) : null}

              {visible.checkinRate ? (
                <InsightCard
                  title="Check-in Rate"
                  hint="Checked-in vs total attendees per event"
                  onExport={() =>
                    exportCard("checkin-rate", [
                      ["Event", "Checked in", "Total", "Rate %"],
                      ...checkinRows.map((r) => [r.title, r.checked, r.total, r.total ? Number(((r.checked / r.total) * 100).toFixed(1)) : 0]),
                    ])
                  }
                  exportDisabled={attendeesData == null || checkinRows.length === 0}
                >
                  {attendeesPending ? (
                    <PulseRows />
                  ) : attendeesData == null ? (
                    <SoftNote message="Needs attendee data — unavailable in demo." />
                  ) : checkinRows.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No attendees yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {checkinRows.slice(0, 8).map((r) => (
                        <div key={r.id}>
                          <div className="flex items-center justify-between gap-2 text-sm mb-1">
                            <span className="text-[#E8E8C4] truncate">{r.title}</span>
                            <span className="text-[#9C9C78] tabular-nums shrink-0 text-xs">
                              {fmtNumber(r.checked)} / {fmtNumber(r.total)} · {Math.round(clampPct(r.total ? (r.checked / r.total) * 100 : 0))}%
                            </span>
                          </div>
                          <MeterBar value={r.checked} max={r.total} />
                        </div>
                      ))}
                    </div>
                  )}
                </InsightCard>
              ) : null}

              {visible.dayOfWeek ? (
                <InsightCard
                  title="Revenue by Day of Week"
                  hint="Which weekdays sell best in this period"
                  onExport={() =>
                    exportCard("day-of-week", [
                      ["Weekday", "Revenue", "Orders"],
                      ...dayOfWeekRows.map((r) => [r.label, Number(r.revenue.toFixed(2)), r.orders]),
                    ])
                  }
                  exportDisabled={ordersData == null}
                >
                  {ordersPending ? (
                    <PulseRows />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : soldOrders.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No orders in this period.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={dayOfWeekRows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <XAxis dataKey="label" tick={{ fill: "#6E6E54", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip content={<DayTooltip />} cursor={{ fill: "#F6F6D6", fillOpacity: 0.05 }} />
                        <ChartBar dataKey="revenue" fill="#F6F6D6" fillOpacity={0.75} radius={[3, 3, 0, 0]} maxBarSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </InsightCard>
              ) : null}

              {visible.hourOfDay ? (
                <InsightCard
                  title="Orders by Hour of Day"
                  hint={
                    ordersData != null && soldOrders.length > 0 && peakHour.orders > 0
                      ? `Peak selling hour: ${peakHour.label}`
                      : "Find your peak selling hours"
                  }
                  onExport={() =>
                    exportCard("hour-of-day", [["Hour", "Orders", "Tickets"], ...hourRows.map((r) => [r.label, r.orders, r.tickets])])
                  }
                  exportDisabled={ordersData == null}
                >
                  {ordersPending ? (
                    <PulseRows />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : soldOrders.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No orders in this period.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={hourRows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <XAxis
                          dataKey="label"
                          tick={{ fill: "#6E6E54", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          interval={isMobile ? 5 : 3}
                        />
                        <Tooltip content={<HourTooltip />} cursor={{ fill: "#F6F6D6", fillOpacity: 0.05 }} />
                        <ChartBar dataKey="orders" fill="#AA2C1F" fillOpacity={0.6} radius={[2, 2, 0, 0]} maxBarSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </InsightCard>
              ) : null}

              {visible.aov ? (
                <InsightCard
                  title="Average Order Value"
                  hint="AOV trend across the selected period"
                  onExport={() =>
                    exportCard("aov", [["Period", "AOV", "Orders"], ...aovRows.map((r) => [r.label, Number(r.aov.toFixed(2)), r.orders])])
                  }
                  exportDisabled={ordersData == null || aovRows.length === 0}
                >
                  {ordersPending ? (
                    <PulseRows />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : aovRows.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No orders in this period.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={180}>
                      <AreaChart data={aovRows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="analyticsAov" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#F6F6D6" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#F6F6D6" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          tick={{ fill: "#6E6E54", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          interval="preserveStartEnd"
                          minTickGap={24}
                        />
                        <Tooltip content={<AovTooltip />} cursor={{ stroke: "#E8E8C4", strokeOpacity: 0.15 }} />
                        <Area type="monotone" dataKey="aov" stroke="#F6F6D6" strokeWidth={2} fill="url(#analyticsAov)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </InsightCard>
              ) : null}

              {visible.buyers ? (
                <InsightCard
                  title="New vs Repeat Buyers"
                  hint="Buyers whose first purchase falls in this range count as new"
                  onExport={() =>
                    exportCard("buyers", [
                      ["Segment", "Buyers"],
                      ["New", buyerStats.newBuyers],
                      ["Returning", buyerStats.returning],
                    ])
                  }
                  exportDisabled={ordersData == null}
                >
                  {ordersPending ? (
                    <PulseRows count={2} />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : buyerStats.total === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No buyers in this period.</p>
                  ) : (
                    <div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-lg bg-[#F6F6D6]/5 p-3">
                          <p className="text-2xl font-semibold text-[#F6F6D6] tabular-nums">{fmtNumber(buyerStats.newBuyers)}</p>
                          <p className="text-xs text-[#9C9C78] font-light">New buyers</p>
                        </div>
                        <div className="rounded-lg bg-[#F6F6D6]/5 p-3">
                          <p className="text-2xl font-semibold text-[#F6F6D6] tabular-nums">{fmtNumber(buyerStats.returning)}</p>
                          <p className="text-xs text-[#9C9C78] font-light">Returning buyers</p>
                        </div>
                      </div>
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs text-[#9C9C78] mb-1">
                          <span>Returning share</span>
                          <span className="tabular-nums">
                            {Math.round(clampPct(buyerStats.total ? (buyerStats.returning / buyerStats.total) * 100 : 0))}%
                          </span>
                        </div>
                        <MeterBar value={buyerStats.returning} max={buyerStats.total} />
                      </div>
                    </div>
                  )}
                </InsightCard>
              ) : null}
            </div>
          </div>
        </TabsContent>

        {/* ───────────── Scheduled reports ───────────── */}
        <TabsContent value="reports" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[#F6F6D6]">Scheduled Reports</h2>
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-zinc-300 hover:bg-[#F6F6D6]/10"
              >
                <Plus className="h-3 w-3 mr-1" /> Create Report
              </Button>
            )}
          </div>
          <p className="text-xs text-zinc-600 font-light">
            Email delivery is not configured yet — reports are stored and will send once email is set up.
          </p>
          {reportsState.loading ? (
            <VendorLoading label="Loading reports…" />
          ) : reportsState.error && reports.length === 0 ? (
            <div className="vendor-card rounded-xl">
              <ErrorState message={reportsState.error} onRetry={() => void reportsState.refresh()} />
            </div>
          ) : reports.length === 0 ? (
            <div className="vendor-card rounded-xl">
              <EmptyState
                icon={FileText}
                title="No scheduled reports yet"
                hint="Create one to get periodic summaries by email once delivery is configured."
                action={
                  canEdit ? (
                    <Button
                      variant="outline"
                      className="h-11 sm:h-10 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-zinc-300 hover:bg-[#F6F6D6]/10"
                      onClick={() => setCreateOpen(true)}
                    >
                      <Plus className="h-4 w-4 mr-1" /> Create Report
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className={cn("space-y-3 transition-opacity", reportsState.refreshing && "opacity-60")}>
              {reports.map((r) => (
                <div key={r.id} className="vendor-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-primary/10 shrink-0"><FileText className="h-4 w-4 text-primary" /></div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[#F6F6D6] truncate">{r.name}</p>
                      <div className="flex items-center gap-2 mt-0.5 min-w-0">
                        <Badge variant="outline" className="text-xs border-[#F6F6D6]/10 text-zinc-400 shrink-0">{r.frequency}</Badge>
                        <span className="text-xs text-zinc-500 flex items-center gap-1 font-light truncate">
                          <Mail className="h-3 w-3 shrink-0" /> {r.recipients || "No recipients"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-zinc-600 font-light whitespace-nowrap">
                      {r.lastSent ? `Last sent ${fmtTimeAgo(r.lastSent)}` : "Not sent yet"}
                    </span>
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete report ${r.name}`}
                        onClick={() => setDeleteTarget(r)}
                        className="h-9 w-9 text-zinc-500 hover:text-red-400 hover:bg-[#F6F6D6]/5"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ───────────── Attendee insights ───────────── */}
        <TabsContent value="insights" className="space-y-4">
          <div>
            <h2 className="font-semibold text-[#F6F6D6]">Repeat Attendees</h2>
            <p className="text-sm text-zinc-500 font-light">People who attend multiple events (org-wide view)</p>
          </div>
          {analytics.loading ? (
            <VendorLoading label="Loading insights…" />
          ) : analytics.error && !data ? (
            <div className="vendor-card rounded-xl">
              <ErrorState message={analytics.error} onRetry={() => void analytics.refresh()} />
            </div>
          ) : (
            <div className={cn("space-y-3 transition-opacity", analytics.refreshing && "opacity-60")}>
              <SearchInput
                value={attendeeQuery}
                onChange={setAttendeeQuery}
                placeholder="Search by name or email…"
                className="max-w-md"
              />
              {attendeeQuery.trim() ? (
                <p className="text-xs text-[#6E6E54]">
                  Showing {fmtNumber(filteredRepeat.length)} of {fmtNumber(repeatRows.length)}
                </p>
              ) : null}

              {repeatRows.length === 0 ? (
                <div className="vendor-card rounded-xl">
                  <EmptyState icon={Users} title="No repeat attendees yet" hint="They'll show up here once people attend more than one of your events." />
                </div>
              ) : filteredRepeat.length === 0 ? (
                <div className="vendor-card rounded-xl">
                  <EmptyState
                    icon={Users}
                    title="No matches"
                    hint="No repeat attendees match your search."
                    action={
                      <Button variant="outline" className="h-11 sm:h-10" onClick={() => setAttendeeQuery("")}>
                        Clear search
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="space-y-2 md:hidden">
                    {filteredRepeat.map((a) => (
                      <div key={a.email} className="vendor-card rounded-xl p-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-[#F6F6D6] truncate">{a.name}</p>
                            <p className="text-xs text-zinc-500 font-light truncate">{a.email}</p>
                          </div>
                          <p className="font-semibold text-sm text-[#F6F6D6] tabular-nums shrink-0">{fmtMoney(a.totalSpent)}</p>
                        </div>
                        <p className="text-xs text-[#9C9C78] mt-1.5">{fmtNumber(a.eventsAttended)} events attended</p>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="vendor-card rounded-xl overflow-hidden hidden md:block">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#F6F6D6]/8">
                          <th className="text-left p-3 font-medium text-zinc-500">Name</th>
                          <th className="text-left p-3 font-medium text-zinc-500">Email</th>
                          <th className="text-right p-3 font-medium text-zinc-500">Events</th>
                          <th className="text-right p-3 font-medium text-zinc-500">Total Spent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRepeat.map((a) => (
                          <tr key={a.email} className="border-b border-[#F6F6D6]/5">
                            <td className="p-3 font-medium text-[#F6F6D6]">{a.name}</td>
                            <td className="p-3 text-zinc-500 font-light">{a.email}</td>
                            <td className="p-3 text-right text-zinc-300 tabular-nums">{fmtNumber(a.eventsAttended)}</td>
                            <td className="p-3 text-right font-medium text-[#F6F6D6] tabular-nums">{fmtMoney(a.totalSpent)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Report — responsive modal (bottom sheet on phones) */}
      <ResponsiveModal
        open={createOpen}
        onOpenChange={(open) => { if (!creating) setCreateOpen(open); }}
        title="Create Scheduled Report"
        description="Reports are stored and will send by email once email delivery is configured."
        dismissible={!creating}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button
              className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
              onClick={() => void handleCreateReport()}
              disabled={creating || !newName.trim()}
            >
              {creating ? "Creating…" : "Create Report"}
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="report-name">Name</Label>
            <Input
              id="report-name"
              placeholder="e.g. Weekly Revenue Report"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Frequency</Label>
            <Select value={newFrequency} onValueChange={setNewFrequency}>
              <SelectTrigger className="h-11 sm:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="report-recipients">Recipients</Label>
            <Input
              id="report-recipients"
              placeholder="email@example.com, other@example.com"
              value={newRecipients}
              onChange={(e) => setNewRecipients(e.target.value)}
            />
          </div>
        </div>
      </ResponsiveModal>

      {/* Delete Report — responsive confirm */}
      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}
        title="Delete scheduled report?"
        description={deleteTarget ? `"${deleteTarget.name}" will no longer be generated. This cannot be undone.` : ""}
        confirmLabel="Delete"
        busyLabel="Deleting…"
        destructive
        busy={deleting}
        onConfirm={() => void handleDeleteReport()}
      />
    </div>
  );
}
