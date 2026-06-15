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
  Area, AreaChart, Bar as ChartBar, BarChart, Cell, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  TrendingUp, TrendingDown, Users, Ticket, DollarSign, Calendar, Download, FileText, Plus, Mail, Trash2,
  Wallet, Receipt, UserCheck, Repeat, Sparkles, Trophy, Clock, Tag, Heart, Gauge,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { usePanelPrefs } from "@/hooks/usePanelPrefs";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { fmtMoney, fmtNumber, fmtPct, fmtTimeAgo, fmtDateTime, clampPct } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import { useSwipe } from "@/hooks/useSwipe";
import { useActiveTabScrollIntoView } from "@/hooks/useActiveTabScrollIntoView";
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
import { ExportDataDialog, type ExportGroup } from "@/components/vendor/ExportDataDialog";
import {
  fetchAnalytics, fetchOrganizerAttendees, fetchOrganizerEvents, fetchOrganizerOrders,
  fetchReports, createReport, deleteReport, fetchInstallmentPlans,
  type OrganizerAttendee, type OrganizerEventRow, type OrganizerOrder, type ScheduledReport,
  type InstallmentPlan,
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

/** Short → full weekday, for the friendlier "Best day" highlight. */
const WEEKDAY_FULL: Record<string, string> = {
  Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday",
};

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

/** Paid-ish orders only — cancelled/refunded/pending don't count as sales. */
const isSold = (o: OrganizerOrder) => o.status === "confirmed" || o.status === "refund_requested";

/* ─────────────────────────── Toggleable insight sections ─────────────────────────── */
/* Split by purpose: money lives on the Revenue tab, people/behaviour on the Audience tab. */

const ANALYTICS_SECTIONS = {
  // ── At a glance ──
  highlights: { label: "Highlights", default: true, description: "Plain-language takeaways auto-written from your data" },
  // ── Revenue (money) ──
  moneyTrend: { label: "Revenue & tickets trend", default: true, description: "Revenue area + tickets bars over the range" },
  topEvents: { label: "Top events by revenue", default: true, description: "Your highest-grossing events" },
  sellThrough: { label: "Sell-through by event", default: true, description: "Tickets sold vs capacity per event" },
  ticketRevenue: { label: "Revenue by ticket type", default: true, description: "Which tiers earn the most" },
  installments: { label: "Installment plans", default: true, description: "Partial payments: collected, outstanding, overdue & defaults" },
  revenueByDay: { label: "Revenue by day of week", default: false, description: "Which weekdays earn best" },
  aov: { label: "Average order value", default: false, description: "AOV trend over the range" },
  // ── Audience (no money) ──
  gender: { label: "Gender split", default: true, description: "Attendee gender breakdown" },
  ticketCounts: { label: "Tickets sold by type", default: true, description: "Sale counts per ticket type" },
  checkinRate: { label: "Check-in rate by event", default: true, description: "Checked-in vs total attendees" },
  ordersByHour: { label: "Orders by hour of day", default: false, description: "Find peak selling hours" },
  buyers: { label: "New vs repeat buyers", default: false, description: "First-time vs returning, by email" },
};

/* ─────────────────────────── Gender (audience) helpers ─────────────────────────── */

type GenderKey = "male" | "female" | "other";

const GENDER_META: Record<GenderKey, { label: string; color: string }> = {
  male: { label: "Male", color: "#AA2C1F" },
  female: { label: "Female", color: "#E8E8C4" },
  other: { label: "Other", color: "#9C9C78" },
};

/** Map loose self-reported values ("M", "woman", "non-binary"…) onto our three buckets. */
function normalizeGender(raw: string | null | undefined): GenderKey | null {
  const v = String(raw ?? "").trim().toLowerCase();
  if (!v) return null;
  if (["m", "male", "man", "men", "boy", "ذكر"].includes(v)) return "male";
  if (["f", "female", "woman", "women", "girl", "أنثى"].includes(v)) return "female";
  return "other";
}

/* ─────────────────────────── Chart tooltips (dark, no white recharts box) ─────────────────────────── */

type TipPayload = ReadonlyArray<{ payload?: Record<string, unknown> }>;

function TipShell({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-[#E8E8C4]/15 bg-black/60 backdrop-blur-xl px-3 py-2 text-xs shadow-xl">{children}</div>;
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

/** Unsigned whole-percent label — fmtPct is signed (+/-), wrong for shares. */
const pctLabel = (value: number, total: number) => `${Math.round(clampPct(total ? (value / total) * 100 : 0))}%`;

type GenderSlice = { key: GenderKey; label: string; value: number; color: string };

function GenderTooltip({ active, payload, total }: { active?: boolean; payload?: TipPayload; total: number }) {
  const p = payload?.[0]?.payload as GenderSlice | undefined;
  if (!active || !p) return null;
  return (
    <TipShell>
      <p className="text-[#9C9C78] mb-0.5">{p.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{pctLabel(p.value, total)}</p>
      <p className="text-[#C9C9A4] tabular-nums">{fmtNumber(p.value)} attendees</p>
    </TipShell>
  );
}

/** Donut + legend for the gender breakdown (audience tab). */
function GenderDonut({ slices, total }: { slices: GenderSlice[]; total: number }) {
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
      <div className="relative w-40 h-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={70}
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
            >
              {slices.map((s) => <Cell key={s.key} fill={s.color} />)}
            </Pie>
            <Tooltip content={<GenderTooltip total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-semibold text-[#F6F6D6] tabular-nums leading-none">{fmtNumber(total)}</span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#6E6E54] mt-1">attendees</span>
        </div>
      </div>
      <div className="space-y-2 w-full">
        {slices.map((s) => (
          <div key={s.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-[#E8E8C4] min-w-0">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="text-[#9C9C78] tabular-nums shrink-0">
              {pctLabel(s.value, total)} · {fmtNumber(s.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Placeholder shown until attendees start reporting gender — keeps the card intentional, not broken. */
function GenderPlaceholder() {
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
      <div className="relative w-40 h-40 shrink-0 opacity-40" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={[{ name: "a", value: 1 }, { name: "b", value: 1 }, { name: "c", value: 1 }]}
              dataKey="value"
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={70}
              paddingAngle={2}
              stroke="none"
            >
              <Cell fill="#3A3A2C" />
              <Cell fill="#2A2A20" />
              <Cell fill="#222219" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm text-[#C9C9A4]">Gender isn’t collected yet.</p>
        <p className="text-xs text-[#6E6E54] font-light">
          This breakdown fills in automatically once attendees share their gender at checkout.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────── Highlights band (auto-written takeaways) ─────────────────────────── */

type HighlightTone = "default" | "accent" | "up" | "down";

interface Highlight {
  id: string;
  icon: LucideIcon;
  /** Small uppercase eyebrow, e.g. "Best day". */
  label: string;
  /** The punchy bit, e.g. "Saturday" or "82%". */
  value: string;
  /** Supporting detail under the value. */
  hint?: string;
  tone?: HighlightTone;
}

const HIGHLIGHT_TONE: Record<HighlightTone, string> = {
  default: "bg-[#F6F6D6]/10 text-[#E8E8C4]",
  accent: "bg-[#3A0D0A]/60 text-[#E5D4CC]",
  up: "bg-emerald-500/15 text-emerald-300",
  down: "bg-red-500/15 text-red-300",
};

/**
 * The "love at first sight" band: turns the charts below into a few sentences a
 * non-technical organizer can read in two seconds. Pure read — no interaction.
 */
function HighlightBand({ items, loading, scope }: { items: Highlight[]; loading?: boolean; scope: string }) {
  return (
    <div className="vendor-card rounded-xl p-5 relative overflow-hidden">
      {/* Soft brand glow so the hero band feels a touch more alive than the plain cards. */}
      <div className="pointer-events-none absolute -top-20 -right-12 h-44 w-44 rounded-full bg-[#AA2C1F]/10 blur-3xl" aria-hidden />
      <div className="relative flex items-center gap-2.5 mb-4">
        <span className="p-1.5 rounded-lg bg-[#F6F6D6]/10 border border-[#F6F6D6]/10 shrink-0">
          <Sparkles className="h-4 w-4 text-[#E8E8C4]" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-[#F6F6D6] leading-tight">Highlights</h2>
          <p className="text-xs text-[#6E6E54] font-light truncate">{scope}</p>
        </div>
      </div>
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[76px] rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-[#6E6E54] font-light">
          Highlights appear here as soon as you have sales in this period.
        </p>
      ) : (
        <div className="relative grid grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((h) => {
            const Icon = h.icon;
            return (
              <div key={h.id} className="rounded-lg bg-[#F6F6D6]/[0.04] border border-[#F6F6D6]/8 p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={cn("p-1 rounded-md shrink-0", HIGHLIGHT_TONE[h.tone ?? "default"])}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#9C9C78] truncate">{h.label}</span>
                </div>
                <p className="text-base font-semibold text-[#F6F6D6] leading-tight truncate" title={h.value}>
                  {h.value}
                </p>
                {h.hint ? <p className="text-xs text-[#6E6E54] font-light mt-0.5 truncate" title={h.hint}>{h.hint}</p> : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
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
            aria-label={`Export ${title} as Excel`}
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

  // Controlled tabs so a swipe moves between sections and the active trigger
  // stays scrolled into view. Order mirrors the rendered TabsTriggers.
  const [tab, setTab] = useState("revenue");
  const analyticsTabs = ["revenue", "audience", "reports", "insights"];
  const goTab = (dir: 1 | -1) => {
    const next = analyticsTabs[analyticsTabs.indexOf(tab) + dir];
    if (next) setTab(next);
  };
  const swipeRef = useSwipe<HTMLDivElement>({ onSwipeLeft: () => goTab(1), onSwipeRight: () => goTab(-1) });
  const tabsListRef = useActiveTabScrollIntoView<HTMLDivElement>(tab);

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
  // Installment plans (orders-gated) — drive the partial-payments insight section.
  const installmentsState = useSoftData<InstallmentPlan[]>(
    () => (can("orders", "view") ? fetchInstallmentPlans(eventFilter === "all" ? undefined : { eventId: eventFilter }) : Promise.resolve([])),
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
    void installmentsState.refresh();
  };

  // Installment plan metrics: collection vs default health of partial payments.
  const installmentMetrics = useMemo(() => {
    const rows = installmentsState.data ?? [];
    let secured = 0, collected = 0, outstanding = 0, overdue = 0;
    const byStatus = { active: 0, completed: 0, defaulted: 0, cancelled: 0 };
    for (const p of rows) {
      collected += p.paid;
      byStatus[p.status] += 1;
      if (p.status === "active" || p.status === "completed") secured += p.qty;
      if (p.status === "active") outstanding += p.remaining;
      if (p.overdue) overdue += 1;
    }
    const committed = collected + outstanding;
    const collectionRate = committed > 0 ? (collected / committed) * 100 : 0;
    const decided = byStatus.completed + byStatus.defaulted;
    const defaultRate = decided > 0 ? (byStatus.defaulted / decided) * 100 : 0;
    return { count: rows.length, secured, collected, outstanding, overdue, byStatus, collectionRate, defaultRate };
  }, [installmentsState.data]);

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
  const ticketTypeByCount = useMemo(() => [...ticketTypeRows].sort((a, b) => b.tickets - a.tickets), [ticketTypeRows]);
  const maxTicketTypeTickets = Math.max(1, ...ticketTypeRows.map((t) => t.tickets));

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
    const orderCounts = new Map<string, number>();
    for (const o of all) {
      if (eventFilter !== "all" && o.eventId !== eventFilter) continue;
      if (!isSold(o)) continue;
      const key = (o.email || o.buyerName || "").toLowerCase();
      if (!key) continue;
      orderCounts.set(key, (orderCounts.get(key) ?? 0) + 1);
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
      if (start == null) {
        // All-time: "first purchase in range" is true for everyone, so repeat = multiple orders.
        if ((orderCounts.get(key) ?? 0) > 1) returning += 1;
        else newBuyers += 1;
      } else {
        const first = earliest.get(key);
        if (first != null && first >= start) newBuyers += 1;
        else returning += 1;
      }
    }
    return { newBuyers, returning, total: newBuyers + returning };
  }, [ordersData, soldOrders, eventFilter, timeFilter]);

  /* ── Gender breakdown (audience) — activates only when attendees carry a gender ── */

  const genderStats = useMemo(() => {
    const rows = attendeesData ?? [];
    const counts: Record<GenderKey, number> = { male: 0, female: 0, other: 0 };
    let known = 0;
    for (const a of rows) {
      if (eventFilter !== "all" && a.eventId !== eventFilter) continue;
      const g = normalizeGender(a.gender);
      if (!g) continue;
      const qty = a.quantity || 1;
      counts[g] += qty;
      known += qty;
    }
    const slices: GenderSlice[] = (Object.keys(counts) as GenderKey[])
      .filter((k) => counts[k] > 0)
      .map((k) => ({ key: k, label: GENDER_META[k].label, value: counts[k], color: GENDER_META[k].color }));
    return { slices, known };
  }, [attendeesData, eventFilter]);

  /* ── Money KPI derivations (orders-backed; gracefully blank when orders are unavailable) ── */

  const paidOrderCount = soldOrders.length;
  const grossFromOrders = useMemo(() => soldOrders.reduce((s, o) => s + (o.amount || 0), 0), [soldOrders]);
  const avgOrderValue = paidOrderCount ? grossFromOrders / paidOrderCount : 0;

  /* ── Audience KPI derivations ── */

  const checkinTotals = useMemo(
    () => checkinRows.reduce((acc, r) => ({ checked: acc.checked + r.checked, total: acc.total + r.total }), { checked: 0, total: 0 }),
    [checkinRows]
  );
  const repeatAttendeeCount = data?.repeatAttendees?.length ?? 0;

  /* ── Sell-through (capacity utilisation) — reflects each event's full capacity, not the range ── */

  const sellThroughRows = useMemo(() => {
    const scoped = eventFilter === "all" ? events : events.filter((e) => e.id === eventFilter);
    return scoped
      .map((e) => ({
        id: e.id,
        title: e.title,
        sold: Math.max(0, e.ticketsSold || 0),
        capacity: Math.max(0, e.capacity || 0),
      }))
      .filter((e) => e.capacity > 0)
      .map((e) => ({ ...e, pct: clampPct((e.sold / e.capacity) * 100) }))
      .sort((a, b) => b.pct - a.pct);
  }, [events, eventFilter]);

  const sellThroughTotals = useMemo(() => {
    const sold = sellThroughRows.reduce((s, r) => s + r.sold, 0);
    const capacity = sellThroughRows.reduce((s, r) => s + r.capacity, 0);
    return { sold, capacity, pct: clampPct(capacity ? (sold / capacity) * 100 : 0) };
  }, [sellThroughRows]);

  /* ── Highlights — a few plain-language takeaways, built from whatever data is available ── */

  const highlights = useMemo<Highlight[]>(() => {
    const out: Highlight[] = [];

    const top = data?.topEvents?.[0];
    if (top && top.revenue > 0) {
      out.push({
        id: "topEvent",
        icon: Trophy,
        label: "Top event",
        value: top.name,
        hint: `${fmtMoney(top.revenue)} · ${fmtNumber(top.tickets)} tickets`,
        tone: "accent",
      });
    }

    if (ordersData != null && soldOrders.length > 0) {
      const best = dayOfWeekRows.reduce((b, r) => (r.revenue > b.revenue ? r : b), dayOfWeekRows[0]);
      if (best && best.revenue > 0) {
        out.push({
          id: "bestDay",
          icon: Calendar,
          label: "Best day",
          value: WEEKDAY_FULL[best.label] ?? best.label,
          hint: `${fmtMoney(best.revenue)} in sales`,
        });
      }
    }

    if (ordersData != null && peakHour && peakHour.orders > 0) {
      out.push({
        id: "peakTime",
        icon: Clock,
        label: "Peak time",
        value: peakHour.label,
        hint: `${fmtNumber(peakHour.orders)} orders placed`,
      });
    }

    const tier = ticketTypeByCount[0];
    if (ordersData != null && tier && tier.tickets > 0) {
      out.push({
        id: "bestSeller",
        icon: Tag,
        label: "Best seller",
        value: tier.name,
        hint: `${fmtNumber(tier.tickets)} tickets sold`,
      });
    }

    if (ordersData != null && buyerStats.total > 0) {
      const pct = Math.round(clampPct((buyerStats.returning / buyerStats.total) * 100));
      out.push({
        id: "loyalty",
        icon: Heart,
        label: "Returning fans",
        value: `${pct}%`,
        hint: `${fmtNumber(buyerStats.returning)} of ${fmtNumber(buyerStats.total)} buyers came back`,
        tone: pct >= 50 ? "up" : "default",
      });
    }

    if (sellThroughTotals.capacity > 0) {
      out.push({
        id: "sellThrough",
        icon: Gauge,
        label: "Sell-through",
        value: `${Math.round(sellThroughTotals.pct)}%`,
        hint: `${fmtNumber(sellThroughTotals.sold)} of ${fmtNumber(sellThroughTotals.capacity)} capacity sold`,
        tone: sellThroughTotals.pct >= 75 ? "up" : "default",
      });
    }

    if (attendeesData != null && checkinTotals.total > 0) {
      const pct = Math.round(clampPct((checkinTotals.checked / checkinTotals.total) * 100));
      out.push({
        id: "turnout",
        icon: UserCheck,
        label: "Turnout",
        value: `${pct}%`,
        hint: `${fmtNumber(checkinTotals.checked)} of ${fmtNumber(checkinTotals.total)} checked in`,
      });
    }

    if (attendeesData != null && genderStats.known > 0 && genderStats.slices.length > 0) {
      const topG = [...genderStats.slices].sort((a, b) => b.value - a.value)[0];
      const pct = Math.round(clampPct((topG.value / genderStats.known) * 100));
      out.push({
        id: "audience",
        icon: Users,
        label: "Audience",
        value: `${pct}% ${topG.label.toLowerCase()}`,
        hint: "of attendees who shared their gender",
      });
    }

    return out;
  }, [
    data, ordersData, attendeesData, soldOrders, dayOfWeekRows, peakHour,
    ticketTypeByCount, buyerStats, sellThroughTotals, checkinTotals, genderStats,
  ]);

  /* ── Excel exports ── */

  const exportCard = (name: string, rows: unknown[][]) => {
    downloadXlsx(`analytics-${name}-${timeFilter}`, rows, name);
    toast({ title: "Export ready", description: "Excel file downloaded." });
  };

  const [exportOpen, setExportOpen] = useState(false);

  const rangeLabel = useMemo(() => {
    switch (timeFilter) {
      case "last-7": return "Last 7 days";
      case "last-30": return "Last 30 days";
      case "last-90": return "Last 90 days";
      default: return "All time";
    }
  }, [timeFilter]);

  const eventLabel = useMemo(() => {
    if (eventFilter === "all") return "All events";
    return events.find((e) => e.id === eventFilter)?.title ?? "Selected event";
  }, [events, eventFilter]);

  // Attendee rows are fetched per-event already; re-filter defensively for "all".
  const attendeesScoped = useMemo(() => {
    const rows = attendeesData ?? [];
    return eventFilter === "all" ? rows : rows.filter((a) => a.eventId === eventFilter);
  }, [attendeesData, eventFilter]);

  const round2 = (n: number) => Number((Number.isFinite(n) ? n : 0).toFixed(2));

  // Organized into money / tickets / people so a non-technical user can quickly
  // find what they came for. Nothing is pre-selected — see ExportDataDialog.
  const exportGroups = useMemo<ExportGroup[]>(() => {
    const totals = data?.totals;
    const series = data?.series ?? [];
    const topEvents = data?.topEvents ?? [];
    const repeats = data?.repeatAttendees ?? [];
    const ordersNote = "Needs order data — unavailable in demo.";
    const attendeesNote = "Needs attendee data — unavailable in demo.";
    const emptyNote = "Nothing in the selected range yet.";

    return [
      {
        id: "money",
        label: "Money & revenue",
        hint: "Earnings, trends and top performers",
        icon: DollarSign,
        datasets: [
          {
            id: "summary",
            label: "Performance summary",
            description: "Headline totals: revenue, tickets, attendees and events.",
            sheetName: "Summary",
            available: !!totals,
            unavailableNote: emptyNote,
            build: () => [
              ["Metric", "Value"],
              ["Total revenue", totals?.revenue ?? 0],
              ["Tickets sold", totals?.ticketsSold ?? 0],
              ["Unique attendees", totals?.uniqueAttendees ?? 0],
              ["Total events", totals?.eventCount ?? 0],
              ["Revenue change %", totals?.revenueDeltaPct ?? 0],
              ["Tickets change %", totals?.ticketsDeltaPct ?? 0],
              ["Attendees change %", totals?.attendeesDeltaPct ?? 0],
              ["New events", totals?.eventsNew ?? 0],
            ],
          },
          {
            id: "salesOverTime",
            label: "Sales over time",
            description: "Revenue and tickets sold for each day/period in range.",
            sheetName: "Sales over time",
            available: series.length > 0,
            unavailableNote: emptyNote,
            build: () => [["Period", "Revenue", "Tickets"], ...series.map((s) => [s.label, s.revenue, s.tickets])],
          },
          {
            id: "topEvents",
            label: "Top events by revenue",
            description: "Your highest-earning events, ranked.",
            sheetName: "Top events",
            available: topEvents.length > 0,
            unavailableNote: emptyNote,
            build: () => [
              ["Rank", "Event", "Tickets", "Revenue"],
              ...topEvents.map((e, i) => [i + 1, e.name, e.tickets, e.revenue]),
            ],
          },
          {
            id: "dayOfWeek",
            label: "Revenue by day of week",
            description: "Which weekdays bring in the most money.",
            sheetName: "Revenue by weekday",
            available: ordersData != null && soldOrders.length > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [
              ["Weekday", "Revenue", "Orders"],
              ...dayOfWeekRows.map((r) => [r.label, round2(r.revenue), r.orders]),
            ],
          },
          {
            id: "aov",
            label: "Average order value",
            description: "Average spend per order across the range.",
            sheetName: "Avg order value",
            available: ordersData != null && aovRows.length > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [["Period", "AOV", "Orders"], ...aovRows.map((r) => [r.label, round2(r.aov), r.orders])],
          },
        ],
      },
      {
        id: "tickets",
        label: "Tickets & sales",
        hint: "What sold, and when",
        icon: Ticket,
        datasets: [
          {
            id: "ticketTypes",
            label: "Sales by ticket type",
            description: "Tickets sold and revenue for each ticket type.",
            sheetName: "Sales by ticket type",
            available: ordersData != null && ticketTypeRows.length > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [
              ["Ticket type", "Tickets", "Revenue"],
              ...ticketTypeRows.map((t) => [t.name, t.tickets, round2(t.revenue)]),
            ],
          },
          {
            id: "sellThrough",
            label: "Sell-through by event",
            description: "Tickets sold vs capacity for each event.",
            sheetName: "Sell-through",
            available: sellThroughRows.length > 0,
            unavailableNote: emptyNote,
            build: () => [
              ["Event", "Sold", "Capacity", "Sell-through %"],
              ...sellThroughRows.map((r) => [r.title, r.sold, r.capacity, Number(r.pct.toFixed(1))]),
            ],
          },
          {
            id: "hourOfDay",
            label: "Orders by hour of day",
            description: "When buyers purchase, hour by hour.",
            sheetName: "Orders by hour",
            available: ordersData != null && soldOrders.length > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [["Hour", "Orders", "Tickets"], ...hourRows.map((r) => [r.label, r.orders, r.tickets])],
          },
          {
            id: "orders",
            label: "All orders",
            description: "Full order list: buyer, contact, amount and status.",
            sheetName: "All orders",
            available: ordersData != null && scopedOrders.length > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [
              ["Order ID", "Date", "Event", "Buyer", "Email", "Phone", "Ticket type", "Zone", "Quantity", "Subtotal", "Fees", "Amount", "Currency", "Status"],
              ...scopedOrders.map((o) => [
                o.id, fmtDateTime(o.date), o.eventTitle, o.buyerName, o.email ?? "", o.phone ?? "",
                o.ticketType, o.zone, o.quantity, o.subtotal, o.fees, o.amount, o.currency, o.status,
              ]),
            ],
          },
        ],
      },
      {
        id: "people",
        label: "Attendees & buyers",
        hint: "Who's coming and who's returning",
        icon: Users,
        datasets: [
          {
            id: "attendees",
            label: "All attendees",
            description: "Every attendee with ticket, contact and check-in status.",
            sheetName: "All attendees",
            available: attendeesData != null && attendeesScoped.length > 0,
            unavailableNote: attendeesData == null ? attendeesNote : emptyNote,
            build: () => [
              ["Name", "Email", "Phone", "Event", "Ticket type", "Quantity", "Ticket code", "Checked in", "Check-in time"],
              ...attendeesScoped.map((a) => [
                a.name, a.email, a.phone, a.eventTitle, a.ticketType, a.quantity, a.ticketCode ?? "",
                a.checkedIn ? "Yes" : "No", a.checkInTime ? fmtDateTime(a.checkInTime) : "",
              ]),
            ],
          },
          {
            id: "checkinRate",
            label: "Check-in rate by event",
            description: "Checked-in vs total attendees for each event.",
            sheetName: "Check-in rate",
            available: attendeesData != null && checkinRows.length > 0,
            unavailableNote: attendeesData == null ? attendeesNote : emptyNote,
            build: () => [
              ["Event", "Checked in", "Total", "Rate %"],
              ...checkinRows.map((r) => [r.title, r.checked, r.total, r.total ? Number(((r.checked / r.total) * 100).toFixed(1)) : 0]),
            ],
          },
          {
            id: "buyers",
            label: "New vs repeat buyers",
            description: "How many buyers are first-timers vs returning.",
            sheetName: "New vs repeat buyers",
            available: ordersData != null && buyerStats.total > 0,
            unavailableNote: ordersData == null ? ordersNote : emptyNote,
            build: () => [
              ["Segment", "Buyers"],
              ["New", buyerStats.newBuyers],
              ["Returning", buyerStats.returning],
              ["Total", buyerStats.total],
            ],
          },
          {
            id: "gender",
            label: "Gender split",
            description: "Attendee gender breakdown (when collected at checkout).",
            sheetName: "Gender split",
            available: attendeesData != null && genderStats.known > 0,
            unavailableNote: attendeesData == null ? attendeesNote : "Gender isn’t collected yet.",
            build: () => [
              ["Gender", "Attendees", "Share %"],
              ...genderStats.slices.map((s) => [s.label, s.value, Number(((s.value / genderStats.known) * 100).toFixed(1))]),
            ],
          },
          {
            id: "repeatAttendees",
            label: "Repeat attendees",
            description: "People who attended multiple events (org-wide).",
            sheetName: "Repeat attendees",
            available: repeats.length > 0,
            unavailableNote: emptyNote,
            build: () => [
              ["Name", "Email", "Events attended", "Total spent"],
              ...repeats.map((a) => [a.name, a.email, a.eventsAttended, a.totalSpent]),
            ],
          },
        ],
      },
    ];
  }, [
    data, ordersData, attendeesData, attendeesScoped, soldOrders, scopedOrders,
    ticketTypeRows, checkinRows, dayOfWeekRows, hourRows, aovRows, buyerStats, genderStats, sellThroughRows,
  ]);

  const handleExported = (count: number) => {
    toast({
      title: "Export ready",
      description: `${count} sheet${count === 1 ? "" : "s"} downloaded as one Excel file.`,
    });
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
              onClick={() => setExportOpen(true)}
              disabled={!data}
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
            >
              <Download className="h-4 w-4" />
              <span className="ml-1.5">Export Data</span>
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

      <Tabs ref={swipeRef} value={tab} onValueChange={setTab} className="space-y-4">
        {/* Scrollable on narrow phones (labels overflow 375px) — same pattern as EventDetail tabs.
            Sticky under the top bar so the section switcher stays reachable on tall pages;
            data-noswipe keeps a horizontal drag scrolling the bar, not changing the tab. */}
        <TabsList
          ref={tabsListRef}
          data-noswipe
          className="sticky top-[3.75rem] z-30 max-w-full justify-start overflow-x-auto overscroll-x-contain flex-nowrap bg-[#0B0B07]/85 backdrop-blur-md border border-[#F6F6D6]/8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(90deg,#000_92%,transparent)] sm:[mask-image:none]"
        >
          <TabsTrigger value="revenue" className="shrink-0 data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Revenue</TabsTrigger>
          <TabsTrigger value="audience" className="shrink-0 data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Audience</TabsTrigger>
          <TabsTrigger value="reports" className="shrink-0 data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Scheduled Reports</TabsTrigger>
          <TabsTrigger value="insights" className="shrink-0 data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">Attendee Insights</TabsTrigger>
        </TabsList>

        {/* ───────────── Revenue (money only) ───────────── */}
        <TabsContent value="revenue" className="space-y-5 sm:space-y-6">
          <div className={cn("space-y-5 sm:space-y-6 transition-opacity", overviewDimmed && "opacity-60")}>
            {analytics.error && !data ? (
              <div className="vendor-card rounded-xl">
                <ErrorState message={analytics.error} onRetry={() => void analytics.refresh()} />
              </div>
            ) : (
              <>
                {/* Highlights — the at-a-glance story, first thing an organizer sees */}
                {visible.highlights ? (
                  <HighlightBand
                    items={highlights.slice(0, 6)}
                    loading={analytics.loading || ordersPending || attendeesPending}
                    scope={`${rangeLabel} · ${eventLabel}`}
                  />
                ) : null}

                {/* Money KPIs */}
                <StatStrip>
                  <StatCard
                    label="Total Revenue"
                    value={fmtMoney(totals?.revenue ?? 0)}
                    hint={deltaHint(totals?.revenueDeltaPct ?? 0)}
                    icon={DollarSign}
                    loading={analytics.loading}
                    to={can("finance") ? "/vendor/finance" : undefined}
                  />
                  <StatCard
                    label="Tickets Sold"
                    value={fmtNumber(totals?.ticketsSold ?? 0)}
                    hint={deltaHint(totals?.ticketsDeltaPct ?? 0)}
                    icon={Ticket}
                    loading={analytics.loading}
                    to={can("orders") ? "/vendor/orders" : undefined}
                  />
                  <StatCard
                    label="Avg Order Value"
                    value={ordersData == null ? "—" : fmtMoney(avgOrderValue)}
                    hint={ordersData == null ? "Needs order data" : "Per paid order"}
                    icon={Wallet}
                    loading={analytics.loading}
                    to={can("orders") ? "/vendor/orders" : undefined}
                  />
                  <StatCard
                    label="Paid Orders"
                    value={ordersData == null ? "—" : fmtNumber(paidOrderCount)}
                    hint={ordersData == null ? "Needs order data" : "Confirmed in range"}
                    icon={Receipt}
                    loading={analytics.loading}
                    to={can("orders") ? "/vendor/orders" : undefined}
                  />
                </StatStrip>

                {/* Installments — partial-payment collection health */}
                {visible.installments && can("orders", "view") ? (
                  <InsightCard
                    title="Installment plans"
                    hint="Partial payments — collection health & defaults"
                    onExport={() =>
                      exportCard("installments", [
                        ["Metric", "Value"],
                        ["Plans", installmentMetrics.count],
                        ["Secured spots", installmentMetrics.secured],
                        ["Collected", installmentMetrics.collected],
                        ["Outstanding", installmentMetrics.outstanding],
                        ["Overdue", installmentMetrics.overdue],
                        ["Active", installmentMetrics.byStatus.active],
                        ["Fully paid", installmentMetrics.byStatus.completed],
                        ["Defaulted", installmentMetrics.byStatus.defaulted],
                        ["Cancelled", installmentMetrics.byStatus.cancelled],
                        ["Collection rate %", Math.round(installmentMetrics.collectionRate)],
                        ["Default rate %", Math.round(installmentMetrics.defaultRate)],
                      ])
                    }
                    exportDisabled={installmentMetrics.count === 0}
                  >
                    {installmentsState.loading ? (
                      <PulseRows count={3} />
                    ) : installmentMetrics.count === 0 ? (
                      <SoftNote message="No installment plans yet." />
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {[
                            { label: "Secured spots", value: fmtNumber(installmentMetrics.secured), tone: "" },
                            { label: "Collected", value: fmtMoney(installmentMetrics.collected), tone: "text-success" },
                            { label: "Outstanding", value: fmtMoney(installmentMetrics.outstanding), tone: installmentMetrics.outstanding > 0 ? "text-[#E5B8A0]" : "" },
                            { label: "Overdue", value: fmtNumber(installmentMetrics.overdue), tone: installmentMetrics.overdue > 0 ? "text-[#E5B8A0]" : "" },
                          ].map((s) => (
                            <div key={s.label} className="rounded-lg border border-[#E8E8C4]/10 bg-black/20 p-3">
                              <p className="text-[10px] uppercase tracking-wider text-[#6E6E54]">{s.label}</p>
                              <p className={cn("text-base font-semibold tabular-nums mt-0.5", s.tone || "text-[#F6F6D6]")}>{s.value}</p>
                            </div>
                          ))}
                        </div>
                        <div>
                          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                            {([["active", "#DCDCB0"], ["completed", "#6E9E6E"], ["defaulted", "#AA2C1F"], ["cancelled", "#6E6E54"]] as const).map(([k, c]) => {
                              const pct = installmentMetrics.count > 0 ? (installmentMetrics.byStatus[k] / installmentMetrics.count) * 100 : 0;
                              return pct > 0 ? <div key={k} style={{ width: `${pct}%`, backgroundColor: c }} title={`${k}: ${installmentMetrics.byStatus[k]}`} /> : null;
                            })}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-[#9C9C78]">
                            <span>Collection rate <span className="text-[#F6F6D6] tabular-nums">{Math.round(installmentMetrics.collectionRate)}%</span></span>
                            <span>Default rate <span className="text-[#E5B8A0] tabular-nums">{Math.round(installmentMetrics.defaultRate)}%</span></span>
                            <span>Active <span className="text-[#C9C9A4] tabular-nums">{installmentMetrics.byStatus.active}</span></span>
                            <span>Fully paid <span className="text-[#C9C9A4] tabular-nums">{installmentMetrics.byStatus.completed}</span></span>
                            <span>Defaulted <span className="text-[#C9C9A4] tabular-nums">{installmentMetrics.byStatus.defaulted}</span></span>
                          </div>
                        </div>
                      </div>
                    )}
                  </InsightCard>
                ) : null}

                {/* Revenue & tickets chart */}
                {visible.moneyTrend ? (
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

            {/* Money insight cards */}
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
                        <div key={e.id} className="flex items-center gap-3 p-3 rounded-lg bg-[#F6F6D6]/5 border border-[#F6F6D6]/10">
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

              {visible.sellThrough ? (
                <InsightCard
                  title="Sell-through"
                  hint={
                    sellThroughTotals.capacity > 0
                      ? `${Math.round(sellThroughTotals.pct)}% sold · ${fmtNumber(sellThroughTotals.sold)} of ${fmtNumber(sellThroughTotals.capacity)} capacity`
                      : "Tickets sold vs each event's capacity"
                  }
                  onExport={() =>
                    exportCard("sell-through", [
                      ["Event", "Sold", "Capacity", "Sell-through %"],
                      ...sellThroughRows.map((r) => [r.title, r.sold, r.capacity, Number(r.pct.toFixed(1))]),
                    ])
                  }
                  exportDisabled={sellThroughRows.length === 0}
                >
                  {eventsState.loading && sellThroughRows.length === 0 ? (
                    <PulseRows />
                  ) : sellThroughRows.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">
                      Add ticket capacities to your events to see sell-through.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {sellThroughRows.slice(0, 8).map((r) => (
                        <div key={r.id}>
                          <div className="flex items-center justify-between gap-2 text-sm mb-1">
                            <span className="text-[#E8E8C4] truncate">{r.title}</span>
                            <span className="text-[#9C9C78] tabular-nums shrink-0 text-xs">
                              {fmtNumber(r.sold)} / {fmtNumber(r.capacity)} · {Math.round(r.pct)}%
                            </span>
                          </div>
                          <MeterBar value={r.sold} max={r.capacity} />
                        </div>
                      ))}
                    </div>
                  )}
                </InsightCard>
              ) : null}

              {visible.ticketRevenue ? (
                <InsightCard
                  title="Revenue by Ticket Type"
                  hint="Highest-earning tiers in this period"
                  onExport={() =>
                    exportCard("ticket-revenue", [
                      ["Ticket type", "Revenue", "Tickets"],
                      ...ticketTypeRows.map((t) => [t.name, Number(t.revenue.toFixed(2)), t.tickets]),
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
                            <span className="text-[#9C9C78] tabular-nums shrink-0 text-xs">{fmtMoney(t.revenue)}</span>
                          </div>
                          <MeterBar value={t.revenue} max={maxTicketTypeRevenue} />
                        </div>
                      ))}
                    </div>
                  )}
                </InsightCard>
              ) : null}

              {visible.revenueByDay ? (
                <InsightCard
                  title="Revenue by Day of Week"
                  hint="Which weekdays earn the most in this period"
                  onExport={() =>
                    exportCard("revenue-by-day", [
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
            </div>
          </div>
        </TabsContent>

        {/* ───────────── Audience (no money) ───────────── */}
        <TabsContent value="audience" className="space-y-5 sm:space-y-6">
          <div className={cn("space-y-5 sm:space-y-6 transition-opacity", overviewDimmed && "opacity-60")}>
            {analytics.error && !data ? (
              <div className="vendor-card rounded-xl">
                <ErrorState message={analytics.error} onRetry={() => void analytics.refresh()} />
              </div>
            ) : (
              <StatStrip>
                <StatCard
                  label="Unique Attendees"
                  value={fmtNumber(totals?.uniqueAttendees ?? 0)}
                  hint={deltaHint(totals?.attendeesDeltaPct ?? 0)}
                  icon={Users}
                  loading={analytics.loading}
                  to={can("attendees") ? "/vendor/attendees" : undefined}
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
                  to={can("events") ? "/vendor/events" : undefined}
                />
                <StatCard
                  label="Checked In"
                  value={attendeesData == null ? "—" : fmtNumber(checkinTotals.checked)}
                  hint={
                    attendeesData == null
                      ? "Needs attendee data"
                      : `${pctLabel(checkinTotals.checked, checkinTotals.total)} of ${fmtNumber(checkinTotals.total)}`
                  }
                  icon={UserCheck}
                  loading={analytics.loading}
                  to={can("checkin") ? "/vendor/checkin" : undefined}
                />
                <StatCard
                  label="Repeat Attendees"
                  value={fmtNumber(repeatAttendeeCount)}
                  hint="Across all events"
                  icon={Repeat}
                  loading={analytics.loading}
                  to={can("attendees") ? "/vendor/attendees" : undefined}
                />
              </StatStrip>
            )}

            {/* Audience insight cards (no money) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {visible.gender ? (
                <InsightCard
                  title="Gender Split"
                  hint={genderStats.known > 0 ? "Share of attendees by gender" : "Activates once attendees share gender"}
                  onExport={() =>
                    exportCard("gender", [
                      ["Gender", "Attendees", "Share %"],
                      ...genderStats.slices.map((s) => [s.label, s.value, Number(((s.value / genderStats.known) * 100).toFixed(1))]),
                    ])
                  }
                  exportDisabled={genderStats.known === 0}
                >
                  {attendeesPending ? (
                    <div className="h-40 rounded-xl bg-[#F6F6D6]/5 animate-pulse" aria-hidden />
                  ) : genderStats.known === 0 ? (
                    <GenderPlaceholder />
                  ) : (
                    <GenderDonut slices={genderStats.slices} total={genderStats.known} />
                  )}
                </InsightCard>
              ) : null}

              {visible.ticketCounts ? (
                <InsightCard
                  title="Tickets Sold by Type"
                  hint="Sale counts per ticket type in this period"
                  onExport={() =>
                    exportCard("ticket-counts", [
                      ["Ticket type", "Tickets", "Revenue"],
                      ...ticketTypeByCount.map((t) => [t.name, t.tickets, Number(t.revenue.toFixed(2))]),
                    ])
                  }
                  exportDisabled={ordersData == null || ticketTypeByCount.length === 0}
                >
                  {ordersPending ? (
                    <PulseRows />
                  ) : ordersData == null ? (
                    <SoftNote />
                  ) : ticketTypeByCount.length === 0 ? (
                    <p className="text-sm text-[#6E6E54] font-light">No orders in this period.</p>
                  ) : (
                    <div className="space-y-3">
                      {ticketTypeByCount.slice(0, 8).map((t) => (
                        <div key={t.name}>
                          <div className="flex items-center justify-between gap-2 text-sm mb-1">
                            <span className="text-[#E8E8C4] truncate">{t.name}</span>
                            <span className="text-[#9C9C78] tabular-nums shrink-0 text-xs">{fmtNumber(t.tickets)} sold</span>
                          </div>
                          <MeterBar value={t.tickets} max={maxTicketTypeTickets} />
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

              {visible.ordersByHour ? (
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
                        <div className="rounded-lg bg-[#F6F6D6]/5 p-3 border border-[#F6F6D6]/10">
                          <p className="text-2xl font-semibold text-[#F6F6D6] tabular-nums">{fmtNumber(buyerStats.newBuyers)}</p>
                          <p className="text-xs text-[#9C9C78] font-light">New buyers</p>
                        </div>
                        <div className="rounded-lg bg-[#F6F6D6]/5 p-3 border border-[#F6F6D6]/10">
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

      {/* Export data — pick-what-you-want, organized by category */}
      <ExportDataDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        groups={exportGroups}
        fileName={`analytics-${timeFilter}-${new Date().toISOString().slice(0, 10)}`}
        scopeHint={`${rangeLabel} · ${eventLabel}`}
        onExported={handleExported}
      />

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
