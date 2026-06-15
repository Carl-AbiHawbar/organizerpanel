/**
 * InstallmentsPanel — shared partial-payment tracker.
 *
 * One self-contained surface the organizer embeds wherever installment plans need
 * watching: scoped to a single event (VendorEventDetail "Installments" tab) or
 * org-wide (VendorFinance receivables section). It is the only place the installment
 * mutations live, so every embed gets the same KPIs, overdue banner, filters,
 * schedule drilldown and record/extend/cancel/default/resale actions.
 *
 * Data + every mutation routes through src/services/organizerApi.ts (demo-backend
 * aware) and is gated by the `orders` module — pass `canEdit={can('orders','edit')}`.
 * All copy comes from the installments.* dictionary (en/fr/ar) via t().
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Coins,
  Download,
  Lock,
  Plus,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  DetailRow,
  DetailSheet,
  EmptyState,
  ErrorState,
  FilterChips,
  RefreshControl,
  RowCard,
  SearchInput,
  SortMenu,
  StatCard,
  StatStrip,
  StatusBadge,
} from "@/components/vendor/VendorKit";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { useOrganizerData } from "@/hooks/useOrganizerData";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { fmtDate, fmtDateTime, fmtMoney } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import {
  INSTALLMENT_CONFIG_DEFAULTS,
  cancelInstallmentPlan,
  createInstallmentPlan,
  defaultInstallmentPlan,
  extendInstallmentDue,
  fetchInstallmentPlans,
  recordInstallmentPayment,
  recordInstallmentResale,
  type InstallmentConfig,
  type InstallmentPlan,
  type InstallmentScheduleEntry,
} from "@/services/organizerApi";

/* ─────────────────────────── Public props ─────────────────────────── */

export interface InstallmentTicketType {
  id: string;
  name: string;
  price?: number;
  installmentsEnabled?: boolean;
  installments?: Partial<InstallmentConfig> | null;
}

export interface InstallmentsPanelProps {
  /** Scope to one event (event detail). Omit for org-wide (finance) monitoring. */
  eventId?: string;
  /** Currency used for the create form preview (single-event scope). */
  currency?: string;
  /** Ticket types of the scoped event — enables "New plan" when canEdit. */
  ticketTypes?: InstallmentTicketType[];
  /** `orders` module edit permission — gates every mutation. */
  canEdit: boolean;
  /** Render the big section heading + subtitle (default true). */
  heading?: boolean;
  /** Optional override for the heading title. */
  title?: ReactNode;
  /** Notified after any successful mutation so an embedding page can refresh its own roll-ups. */
  onMutated?: () => void;
  className?: string;
}

/* ─────────────────────────── Helpers ─────────────────────────── */

type StatusFilter = "all" | "active" | "overdue" | "completed" | "defaulted" | "cancelled";
type SortKey = "due" | "newest" | "remaining" | "buyer";

const EMPTY_PLANS: InstallmentPlan[] = [];

/** First still-owed schedule chunk — what "Record payment" settles next. */
function nextChunk(plan: InstallmentPlan): InstallmentScheduleEntry | null {
  return plan.schedule.find((s) => !s.paidAt) ?? null;
}

function matchesStatus(plan: InstallmentPlan, f: StatusFilter): boolean {
  if (f === "all") return true;
  if (f === "overdue") return plan.overdue;
  return plan.status === f;
}

/* ─────────────────────────── Schedule view ─────────────────────────── */

function ScheduleList({ plan }: { plan: InstallmentPlan }) {
  const { t } = useLanguage();
  const now = Date.now();
  return (
    <div className="space-y-1.5">
      {plan.schedule.map((s) => {
        const label = s.seq === 0 ? t("installments.deposit") : t("installments.installmentN", { n: s.seq });
        const paid = Boolean(s.paidAt);
        const overdue = !paid && s.dueAt != null && new Date(s.dueAt).getTime() < now;
        return (
          <div
            key={s.seq}
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm",
              paid
                ? "border-[#E8E8C4]/10 bg-black/20"
                : overdue
                  ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/30"
                  : "border-[#E8E8C4]/10 bg-black/10"
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              {paid ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
              ) : overdue ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5B8A0]" />
              ) : (
                <CalendarClock className="h-4 w-4 shrink-0 text-[#6E6E54]" />
              )}
              <div className="min-w-0">
                <p className="text-[#E8E8C4] truncate">{label}</p>
                <p className="text-xs text-[#9C9C78] font-light truncate">
                  {paid
                    ? t("installments.paidOn", { date: fmtDate(s.paidAt) })
                    : s.dueAt
                      ? t("installments.dueOn", { date: fmtDate(s.dueAt) })
                      : ""}
                  {s.method ? ` · ${t(`installments.method${s.method.charAt(0).toUpperCase()}${s.method.slice(1)}`) || s.method}` : ""}
                </p>
              </div>
            </div>
            <span className="tabular-nums text-[#F6F6D6] shrink-0">{fmtMoney(s.amount, plan.currency)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Plan drilldown ─────────────────────────── */

function dueLine(plan: InstallmentPlan, t: (k: string, v?: Record<string, string | number>) => string): ReactNode {
  if (plan.status === "completed") {
    return <span className="text-success">{t("installments.planCompleted")}</span>;
  }
  if (plan.status === "defaulted" || plan.status === "cancelled") {
    return <span className="text-[#9C9C78]">{t(`installments.chip${plan.status === "defaulted" ? "Defaulted" : "Cancelled"}`)}</span>;
  }
  if (plan.overdue) {
    return (
      <span className="text-[#E5B8A0]">
        {t("installments.daysOverdue", { n: plan.daysOverdue })}
        {plan.graceEndsAt ? ` · ${t("installments.graceEnds", { date: fmtDate(plan.graceEndsAt) })}` : ""}
      </span>
    );
  }
  if (plan.nextDueAt) return <span className="text-[#9C9C78]">{t("installments.nextDue", { date: fmtDate(plan.nextDueAt) })}</span>;
  return null;
}

/* ─────────────────────────── Main panel ─────────────────────────── */

export function InstallmentsPanel({
  eventId,
  currency = "USD",
  ticketTypes = [],
  canEdit,
  heading = true,
  title,
  onMutated,
  className,
}: InstallmentsPanelProps) {
  const { t } = useLanguage();
  const { toast } = useToast();

  const { data, loading, refreshing, error, refresh, lastUpdated } = useOrganizerData<InstallmentPlan[]>(
    () => fetchInstallmentPlans(eventId ? { eventId } : undefined).catch(() => EMPTY_PLANS),
    [eventId]
  );
  const plans = data ?? EMPTY_PLANS;

  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("due");
  const [selected, setSelected] = useState<InstallmentPlan | null>(null);

  // Per-plan action dialogs (driven by the currently-open plan).
  const [recordFor, setRecordFor] = useState<InstallmentPlan | null>(null);
  const [extendFor, setExtendFor] = useState<InstallmentPlan | null>(null);
  const [cancelFor, setCancelFor] = useState<InstallmentPlan | null>(null);
  const [defaultFor, setDefaultFor] = useState<InstallmentPlan | null>(null);
  const [resaleFor, setResaleFor] = useState<InstallmentPlan | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Keep the open drilldown in sync with refreshed data after a mutation.
  const syncSelected = (updated: InstallmentPlan) => {
    setSelected((cur) => (cur && cur.id === updated.id ? updated : cur));
  };

  const kpis = useMemo(() => {
    let secured = 0;
    let collected = 0;
    let outstanding = 0;
    let overdue = 0;
    for (const p of plans) {
      collected += p.paid;
      if (p.status === "active" || p.status === "completed") secured += p.qty;
      if (p.status === "active") outstanding += p.remaining;
      if (p.overdue) overdue += 1;
    }
    return { secured, collected, outstanding, overdue };
  }, [plans]);

  const counts = useMemo(() => {
    const c = { all: plans.length, active: 0, overdue: 0, completed: 0, defaulted: 0, cancelled: 0 };
    for (const p of plans) {
      if (p.status === "active") c.active += 1;
      if (p.overdue) c.overdue += 1;
      if (p.status === "completed") c.completed += 1;
      if (p.status === "defaulted") c.defaulted += 1;
      if (p.status === "cancelled") c.cancelled += 1;
    }
    return c;
  }, [plans]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = plans.filter((p) => {
      if (!matchesStatus(p, status)) return false;
      if (!q) return true;
      return (
        p.buyerName.toLowerCase().includes(q) ||
        (p.buyerEmail || "").toLowerCase().includes(q) ||
        p.ticketTypeName.toLowerCase().includes(q) ||
        p.eventTitle.toLowerCase().includes(q) ||
        p.seats.some((s) => s.toLowerCase().includes(q))
      );
    });
    const due = (p: InstallmentPlan) => (p.nextDueAt ? new Date(p.nextDueAt).getTime() : Number.MAX_SAFE_INTEGER);
    rows.sort((a, b) => {
      switch (sort) {
        case "newest":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "remaining":
          return b.remaining - a.remaining;
        case "buyer":
          return a.buyerName.localeCompare(b.buyerName);
        case "due":
        default:
          return due(a) - due(b);
      }
    });
    return rows;
  }, [plans, status, search, sort]);

  const canCreate = canEdit && Boolean(eventId) && ticketTypes.length > 0;

  const exportPlans = () => {
    const rows: unknown[][] = [
      [
        t("installments.colBuyer"),
        t("installments.event"),
        t("installments.colPlan"),
        t("installments.planTotal"),
        t("installments.paid"),
        t("installments.remaining"),
        t("installments.colNextDue"),
        t("installments.colStatus"),
      ],
      ...filtered.map((p) => [
        p.buyerName,
        p.eventTitle,
        `${p.qty} × ${p.ticketTypeName}${p.seats.length ? ` (${p.seats.join(", ")})` : ""}`,
        p.total,
        p.paid,
        p.remaining,
        p.nextDueAt ? fmtDate(p.nextDueAt) : "",
        p.overdue ? "overdue" : p.status,
      ]),
    ];
    downloadXlsx(`installments-${new Date().toISOString().slice(0, 10)}`, rows, "Installments");
    toast({ title: t("installments.exported", { n: filtered.length }) });
  };

  const runMutation = async (fn: () => Promise<InstallmentPlan>, successTitle: string, after?: () => void) => {
    setBusy(true);
    try {
      const updated = await fn();
      syncSelected(updated);
      await refresh();
      onMutated?.();
      toast({ title: successTitle });
      after?.();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const statusOptions = [
    { value: "all", label: t("installments.chipAll"), count: counts.all },
    { value: "active", label: t("installments.chipActive"), count: counts.active },
    { value: "overdue", label: t("installments.chipOverdue"), count: counts.overdue },
    { value: "completed", label: t("installments.chipCompleted"), count: counts.completed },
    { value: "defaulted", label: t("installments.chipDefaulted"), count: counts.defaulted },
    { value: "cancelled", label: t("installments.chipCancelled"), count: counts.cancelled },
  ];

  return (
    <div className={cn("space-y-4", className)}>
      {heading ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#F6F6D6]">{title ?? t("installments.title")}</h2>
            <p className="text-sm text-[#9C9C78] font-light mt-0.5">{t("installments.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <RefreshControl refreshing={refreshing} onRefresh={refresh} lastUpdated={lastUpdated} />
            {canCreate ? (
              <Button
                size="sm"
                className="h-9 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" /> {t("installments.newPlan")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* KPIs */}
      <StatStrip>
        <StatCard label={t("installments.kpiSecured")} value={kpis.secured} hint={t("installments.kpiSecuredHint")} icon={Lock} loading={loading} />
        <StatCard label={t("installments.kpiCollected")} value={fmtMoney(kpis.collected, currency)} hint={t("installments.kpiCollectedHint")} icon={Wallet} loading={loading} />
        <StatCard label={t("installments.kpiOutstanding")} value={fmtMoney(kpis.outstanding, currency)} hint={t("installments.kpiOutstandingHint")} icon={Coins} loading={loading} />
        <StatCard label={t("installments.kpiOverdue")} value={kpis.overdue} hint={t("installments.kpiOverdueHint")} icon={AlertTriangle} loading={loading} />
      </StatStrip>

      {/* Overdue banner */}
      {kpis.overdue > 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/40 px-4 py-3">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-[#E5B8A0]" />
          <p className="text-sm text-[#E5D4CC]">{t("installments.overdueBanner", { n: kpis.overdue })}</p>
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="space-y-3">
        <FilterChips value={status} onChange={(v) => setStatus(v as StatusFilter)} options={statusOptions} aria-label={t("installments.colStatus")} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder={t("installments.searchPh")} className="flex-1" />
          <div className="flex items-center gap-2">
            <SortMenu
              value={sort}
              onChange={(v) => setSort(v as SortKey)}
              options={[
                { value: "due", label: t("installments.sortDue") },
                { value: "newest", label: t("installments.sortNewest") },
                { value: "remaining", label: t("installments.sortRemaining") },
                { value: "buyer", label: t("installments.sortBuyer") },
              ]}
            />
            {filtered.length > 0 ? (
              <Button variant="outline" size="sm" className="h-11 sm:h-10 gap-1.5" onClick={exportPlans}>
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">{t("installments.export", { n: filtered.length })}</span>
              </Button>
            ) : null}
          </div>
        </div>
        {search || status !== "all" ? (
          <p className="text-xs text-[#6E6E54]">{t("installments.showingOf", { shown: filtered.length, total: plans.length })}</p>
        ) : null}
      </div>

      {/* List */}
      {error && plans.length === 0 ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-[#F6F6D6]/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        plans.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title={t("installments.emptyTitle")}
            hint={t("installments.emptyHint")}
            action={
              canCreate ? (
                <Button size="sm" className="h-11 sm:h-10 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4 mr-1.5" /> {t("installments.emptyCta")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <EmptyState
            icon={CalendarClock}
            title={t("installments.noMatchTitle")}
            hint={t("installments.noMatchHint")}
            action={
              <Button variant="outline" size="sm" className="h-11 sm:h-10" onClick={() => { setSearch(""); setStatus("all"); }}>
                {t("installments.clearFilters")}
              </Button>
            }
          />
        )
      ) : (
        <div className={cn("space-y-2 transition-opacity", refreshing && "opacity-60")}>
          {filtered.map((p) => (
            <RowCard key={p.id} onClick={() => setSelected(p)}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-[#F6F6D6] truncate">{p.buyerName}</span>
                    <StatusBadge status={p.overdue ? "overdue" : p.status} />
                  </div>
                  <p className="text-sm text-[#9C9C78] truncate mt-0.5">
                    {t("installments.qtyType", { qty: p.qty, type: p.ticketTypeName })}
                    {p.seats.length ? ` · ${p.seats.join(", ")}` : ""}
                  </p>
                  <p className="text-xs mt-1">{dueLine(p, t)}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-[#F6F6D6] tabular-nums">{fmtMoney(p.paid, p.currency)}</p>
                  <p className="text-xs text-[#6E6E54] tabular-nums">/ {fmtMoney(p.total, p.currency)}</p>
                </div>
              </div>
              <div className="mt-2.5">
                <Bar value={p.paid} max={p.total} />
              </div>
            </RowCard>
          ))}
        </div>
      )}

      {/* ─────── Plan drilldown ─────── */}
      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
        title={selected?.buyerName ?? ""}
        description={selected ? t("installments.qtyType", { qty: selected.qty, type: selected.ticketTypeName }) : undefined}
        footer={
          selected && canEdit ? (
            <PlanActions
              plan={selected}
              onRecord={() => setRecordFor(selected)}
              onExtend={() => setExtendFor(selected)}
              onCancel={() => setCancelFor(selected)}
              onDefault={() => setDefaultFor(selected)}
              onResale={() => setResaleFor(selected)}
            />
          ) : undefined
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={selected.overdue ? "overdue" : selected.status} />
              <span className="text-xs">{dueLine(selected, t)}</span>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-3 gap-2">
              <Mini label={t("installments.planTotal")} value={fmtMoney(selected.total, selected.currency)} />
              <Mini label={t("installments.paid")} value={fmtMoney(selected.paid, selected.currency)} tone="good" />
              <Mini label={t("installments.remaining")} value={fmtMoney(selected.remaining, selected.currency)} tone={selected.remaining > 0 ? "warn" : undefined} />
            </div>
            <Bar value={selected.paid} max={selected.total} />

            {selected.seats.length ? (
              <p className="text-sm text-[#C9C9A4]">{t("installments.seats", { seats: selected.seats.join(", ") })}</p>
            ) : null}

            <div>
              <p className="text-xs uppercase tracking-wider text-[#6E6E54] mb-2">{t("installments.schedule")}</p>
              <ScheduleList plan={selected} />
            </div>

            {selected.releasedQty > 0 ? (
              <div className="rounded-lg border border-[#E8E8C4]/10 bg-black/20 p-3">
                <p className="text-xs uppercase tracking-wider text-[#6E6E54] mb-1">{t("installments.releasedSpots")}</p>
                <p className="text-sm text-[#E8E8C4]">
                  {t("installments.releasedOf", { resold: selected.resold, released: selected.releasedQty })}
                  {selected.resalePrice ? ` · ${fmtMoney(selected.resalePrice, selected.currency)}` : ""}
                </p>
              </div>
            ) : null}

            <div className="pt-1">
              <DetailRow label={t("installments.event")}>{selected.eventTitle}</DetailRow>
              {selected.orderId ? <DetailRow label={t("installments.order")}>{selected.orderId}</DetailRow> : null}
              {selected.buyerEmail ? <DetailRow label={t("installments.buyer")}>{selected.buyerEmail}</DetailRow> : null}
              {selected.buyerPhone ? <DetailRow label={t("installments.buyer")}>{selected.buyerPhone}</DetailRow> : null}
              {selected.note ? <DetailRow label={t("installments.note")}>{selected.note}</DetailRow> : null}
              <DetailRow label={t("installments.created")}>{fmtDateTime(selected.createdAt)}</DetailRow>
            </div>
          </div>
        ) : null}
      </DetailSheet>

      {/* ─────── Action dialogs ─────── */}
      {recordFor ? (
        <RecordPaymentDialog
          plan={recordFor}
          busy={busy}
          onClose={() => setRecordFor(null)}
          onSubmit={(body) =>
            runMutation(
              () => recordInstallmentPayment(recordFor.id, body),
              t("installments.paymentRecorded"),
              () => setRecordFor(null)
            )
          }
        />
      ) : null}

      {extendFor ? (
        <ExtendDialog
          busy={busy}
          onClose={() => setExtendFor(null)}
          onSubmit={(days) =>
            runMutation(
              () => extendInstallmentDue(extendFor.id, days),
              t("installments.extended", { n: days }),
              () => setExtendFor(null)
            )
          }
        />
      ) : null}

      <ResponsiveConfirm
        open={Boolean(cancelFor)}
        onOpenChange={(o) => !o && setCancelFor(null)}
        title={t("installments.cancelPlan")}
        description={t("installments.cancelDesc")}
        confirmLabel={t("installments.cancelPlan")}
        busyLabel={t("installments.cancelling")}
        destructive
        busy={busy}
        onConfirm={() =>
          cancelFor &&
          runMutation(() => cancelInstallmentPlan(cancelFor.id), t("installments.cancelled"), () => setCancelFor(null))
        }
      />

      <ResponsiveConfirm
        open={Boolean(defaultFor)}
        onOpenChange={(o) => !o && setDefaultFor(null)}
        title={t("installments.markDefaulted")}
        description={t("installments.defaultDesc")}
        confirmLabel={t("installments.markDefaulted")}
        busyLabel={t("installments.defaulting")}
        destructive
        busy={busy}
        onConfirm={() =>
          defaultFor &&
          runMutation(() => defaultInstallmentPlan(defaultFor.id), t("installments.defaulted"), () => setDefaultFor(null))
        }
      />

      {resaleFor ? (
        <ResaleDialog
          plan={resaleFor}
          busy={busy}
          onClose={() => setResaleFor(null)}
          onSubmit={(body) =>
            runMutation(
              () => recordInstallmentResale(resaleFor.id, body),
              t("installments.resaleRecorded"),
              () => setResaleFor(null)
            )
          }
        />
      ) : null}

      {createOpen && eventId ? (
        <CreatePlanDialog
          eventId={eventId}
          currency={currency}
          ticketTypes={ticketTypes}
          busy={busy}
          onClose={() => setCreateOpen(false)}
          onSubmit={(body) =>
            runMutation(() => createInstallmentPlan(body), t("installments.created2"), () => setCreateOpen(false))
          }
        />
      ) : null}
    </div>
  );
}

/* ─────────────────────────── Small bits ─────────────────────────── */

function Mini({ label, value, tone }: { label: string; value: ReactNode; tone?: "good" | "warn" }) {
  return (
    <div className="rounded-lg border border-[#E8E8C4]/10 bg-black/20 p-2.5 text-center">
      <p className="text-[10px] uppercase tracking-wider text-[#6E6E54] truncate">{label}</p>
      <p className={cn("text-sm font-semibold tabular-nums mt-0.5", tone === "good" ? "text-success" : tone === "warn" ? "text-[#E5B8A0]" : "text-[#F6F6D6]")}>
        {value}
      </p>
    </div>
  );
}

function PlanActions({
  plan,
  onRecord,
  onExtend,
  onCancel,
  onDefault,
  onResale,
}: {
  plan: InstallmentPlan;
  onRecord: () => void;
  onExtend: () => void;
  onCancel: () => void;
  onDefault: () => void;
  onResale: () => void;
}) {
  const { t } = useLanguage();
  if (plan.status === "active") {
    return (
      <>
        <Button className="h-11 sm:h-10 w-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]" onClick={onRecord}>
          {t("installments.recordPayment")}
        </Button>
        <div className="grid grid-cols-3 gap-2">
          <Button variant="outline" className="h-11 sm:h-10" onClick={onExtend}>{t("installments.extendDue")}</Button>
          <Button variant="outline" className="h-11 sm:h-10" onClick={onDefault}>{t("installments.markDefaulted")}</Button>
          <Button variant="outline" className="h-11 sm:h-10" onClick={onCancel}>{t("installments.cancelPlan")}</Button>
        </div>
      </>
    );
  }
  if (plan.status === "defaulted" || plan.status === "cancelled") {
    return (
      <Button variant="outline" className="h-11 sm:h-10 w-full" onClick={onResale}>
        {t("installments.recordResale")}
      </Button>
    );
  }
  return null;
}

/* ─────────────────────────── Record payment ─────────────────────────── */

function RecordPaymentDialog({
  plan,
  busy,
  onClose,
  onSubmit,
}: {
  plan: InstallmentPlan;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: { amount?: number; method?: string; note?: string }) => void;
}) {
  const { t } = useLanguage();
  const chunk = nextChunk(plan);
  const [amount, setAmount] = useState(chunk ? String(chunk.amount) : "");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("installments.recordPayment")}
      description={t("installments.recordPaymentDesc")}
      dismissible={!busy}
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={onClose}>
            {t("kit.cancel")}
          </Button>
          <Button
            className="h-11 sm:h-10 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
            disabled={busy}
            onClick={() => onSubmit({ amount: Number(amount) || undefined, method, note: note.trim() || undefined })}
          >
            {busy ? t("installments.recording") : t("installments.recordPayment")}
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-1">
        <div>
          <Label>{t("installments.amount")}</Label>
          <Input type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 h-11 sm:h-10" />
          <p className="text-xs text-[#6E6E54] mt-1">{t("installments.amountHint")}</p>
        </div>
        <div>
          <Label>{t("installments.method")}</Label>
          <Select value={method} onValueChange={setMethod}>
            <SelectTrigger className="mt-1 h-11 sm:h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">{t("installments.methodCash")}</SelectItem>
              <SelectItem value="card">{t("installments.methodCard")}</SelectItem>
              <SelectItem value="transfer">{t("installments.methodTransfer")}</SelectItem>
              <SelectItem value="other">{t("installments.methodOther")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>{t("installments.noteOptional")}</Label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1" />
        </div>
      </div>
    </ResponsiveModal>
  );
}

/* ─────────────────────────── Extend due ─────────────────────────── */

function ExtendDialog({ busy, onClose, onSubmit }: { busy: boolean; onClose: () => void; onSubmit: (days: number) => void }) {
  const { t } = useLanguage();
  const [days, setDays] = useState("7");
  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("installments.extendDue")}
      description={t("installments.extendDesc")}
      dismissible={!busy}
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={onClose}>{t("kit.cancel")}</Button>
          <Button className="h-11 sm:h-10 bg-primary text-primary-foreground hover:bg-primary/90" disabled={busy || !(Number(days) >= 1)} onClick={() => onSubmit(Math.floor(Number(days)))}>
            {busy ? t("installments.extending") : t("installments.extendDue")}
          </Button>
        </>
      }
    >
      <div className="py-1">
        <Label>{t("installments.extendDays")}</Label>
        <Input type="number" inputMode="numeric" min="1" max="60" value={days} onChange={(e) => setDays(e.target.value)} className="mt-1 h-11 sm:h-10" />
      </div>
    </ResponsiveModal>
  );
}

/* ─────────────────────────── Resale ─────────────────────────── */

function ResaleDialog({
  plan,
  busy,
  onClose,
  onSubmit,
}: {
  plan: InstallmentPlan;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: { qty: number; price?: number }) => void;
}) {
  const { t } = useLanguage();
  const [qty, setQty] = useState(String(plan.resold || plan.releasedQty || plan.qty));
  const [price, setPrice] = useState(plan.resalePrice ? String(plan.resalePrice) : "");
  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("installments.recordResale")}
      description={t("installments.resaleDesc")}
      dismissible={!busy}
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={onClose}>{t("kit.cancel")}</Button>
          <Button className="h-11 sm:h-10 bg-primary text-primary-foreground hover:bg-primary/90" disabled={busy} onClick={() => onSubmit({ qty: Math.floor(Number(qty)) || 0, price: Number(price) || undefined })}>
            {busy ? t("installments.saving") : t("installments.recordResale")}
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-1">
        <div>
          <Label>{t("installments.resoldQty")}</Label>
          <Input type="number" inputMode="numeric" min="0" max={plan.qty} value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1 h-11 sm:h-10" />
          <p className="text-xs text-[#6E6E54] mt-1">{t("installments.releasedOf", { resold: qty || 0, released: plan.releasedQty || plan.qty })}</p>
        </div>
        <div>
          <Label>{t("installments.resalePrice")}</Label>
          <Input type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 h-11 sm:h-10" />
        </div>
      </div>
    </ResponsiveModal>
  );
}

/* ─────────────────────────── Create plan ─────────────────────────── */

function CreatePlanDialog({
  eventId,
  currency,
  ticketTypes,
  busy,
  onClose,
  onSubmit,
}: {
  eventId: string;
  currency: string;
  ticketTypes: InstallmentTicketType[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: Parameters<typeof createInstallmentPlan>[0]) => void;
}) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [typeId, setTypeId] = useState(ticketTypes[0]?.id ?? "");
  const selectedType = ticketTypes.find((tt) => tt.id === typeId) ?? ticketTypes[0];
  const cfg = { ...INSTALLMENT_CONFIG_DEFAULTS, ...(selectedType?.installments || {}) };

  const [qty, setQty] = useState("1");
  const [seats, setSeats] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [depositPct, setDepositPct] = useState(String(cfg.depositPct));
  const [count, setCount] = useState(String(cfg.count));
  const [cadenceDays, setCadenceDays] = useState(String(cfg.cadenceDays));
  const [graceDays, setGraceDays] = useState(String(cfg.graceDays));
  const [firstDueAt, setFirstDueAt] = useState("");
  const [totalOverride, setTotalOverride] = useState("");

  const seatList = seats.split(",").map((s) => s.trim()).filter(Boolean);
  const effectiveQty = seatList.length ? seatList.length : Math.max(1, Math.floor(Number(qty) || 1));
  const total = Number(totalOverride) > 0 ? Number(totalOverride) : (Number(selectedType?.price) || 0) * effectiveQty;
  const depositAmt = (total * (Number(depositPct) || 0)) / 100;
  const nInst = Math.max(1, Math.floor(Number(count) || 1));
  const chunk = nInst > 0 ? (total - depositAmt) / nInst : 0;

  const submit = () => {
    if (!buyerName.trim()) {
      toast({ title: t("installments.buyerRequired"), variant: "destructive" });
      return;
    }
    if (!typeId) {
      toast({ title: t("installments.typeRequired"), variant: "destructive" });
      return;
    }
    onSubmit({
      eventId,
      ticketTypeId: typeId,
      qty: seatList.length ? undefined : effectiveQty,
      seats: seatList.length ? seatList : undefined,
      buyerName: buyerName.trim(),
      buyerEmail: buyerEmail.trim() || undefined,
      buyerPhone: buyerPhone.trim() || undefined,
      depositPct: Number(depositPct) || undefined,
      installments: Number(count) || undefined,
      cadenceDays: Number(cadenceDays) || undefined,
      graceDays: Number.isFinite(Number(graceDays)) ? Number(graceDays) : undefined,
      firstDueAt: firstDueAt || undefined,
      totalOverride: Number(totalOverride) || undefined,
    });
  };

  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("installments.createTitle")}
      description={t("installments.createDesc")}
      dismissible={!busy}
      className="sm:max-w-lg"
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={onClose}>{t("kit.cancel")}</Button>
          <Button className="h-11 sm:h-10 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]" disabled={busy} onClick={submit}>
            {busy ? t("installments.creating") : t("installments.newPlan")}
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-1 max-h-[60vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <Label>{t("installments.ticketType")}</Label>
            <Select value={typeId} onValueChange={setTypeId}>
              <SelectTrigger className="mt-1 h-11 sm:h-10 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ticketTypes.map((tt) => (
                  <SelectItem key={tt.id} value={tt.id}>
                    {tt.name}{typeof tt.price === "number" ? ` — ${fmtMoney(tt.price, currency)}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("installments.quantity")}</Label>
            <Input type="number" inputMode="numeric" min="1" value={seatList.length ? String(seatList.length) : qty} disabled={seatList.length > 0} onChange={(e) => setQty(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.totalOverride")}</Label>
            <Input type="number" inputMode="decimal" min="0" step="0.01" value={totalOverride} onChange={(e) => setTotalOverride(e.target.value)} className="mt-1 h-11 sm:h-10" placeholder={fmtMoney(total, currency)} />
          </div>
          <div className="col-span-2">
            <Label>{t("installments.seatLabels")}</Label>
            <Input value={seats} onChange={(e) => setSeats(e.target.value)} placeholder={t("installments.seatLabelsPh")} className="mt-1 h-11 sm:h-10" />
            <p className="text-xs text-[#6E6E54] mt-1">{t("installments.seatLabelsHint")}</p>
          </div>
          <div className="col-span-2">
            <Label>{t("installments.buyerName")}</Label>
            <Input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.buyerEmail")}</Label>
            <Input type="email" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.buyerPhone")}</Label>
            <Input value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.depositPct")}</Label>
            <Input type="number" inputMode="numeric" min="5" max="95" value={depositPct} onChange={(e) => setDepositPct(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.count")}</Label>
            <Input type="number" inputMode="numeric" min="1" max="12" value={count} onChange={(e) => setCount(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.cadence")}</Label>
            <Input type="number" inputMode="numeric" min="1" max="90" value={cadenceDays} onChange={(e) => setCadenceDays(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label>{t("installments.grace")}</Label>
            <Input type="number" inputMode="numeric" min="0" max="30" value={graceDays} onChange={(e) => setGraceDays(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div className="col-span-2">
            <Label>{t("installments.firstDue")}</Label>
            <Input type="date" value={firstDueAt} onChange={(e) => setFirstDueAt(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
        </div>

        {total > 0 ? (
          <div className="rounded-lg border border-[#AA2C1F]/30 bg-[#3A0D0A]/30 px-3 py-2.5">
            <p className="text-sm text-[#E5D4CC]">
              {t("installments.planPreview", { deposit: fmtMoney(depositAmt, currency), count: nInst, chunk: fmtMoney(chunk, currency), days: Math.floor(Number(cadenceDays) || 0) })}
            </p>
            <p className="text-xs text-[#9C9C78] mt-1">{t("installments.availabilityNote")}</p>
          </div>
        ) : null}
      </div>
    </ResponsiveModal>
  );
}

export default InstallmentsPanel;
