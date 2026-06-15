import { useCallback, useMemo, type ComponentType } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeDollarSign,
  BarChart3,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  DollarSign,
  Megaphone,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Undo2,
  Wallet,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  fetchAnalytics,
  fetchOrganizerDashboard,
  fetchOrganizerEvents,
  fetchOrganizerWallet,
  fetchRecentCheckins,
  fetchRefundRequests,
  fetchWithdrawals,
  type AnalyticsResponse,
  type DashboardResponse,
  type OrganizerEventRow,
  type RecentCheckin,
  type RefundRequest,
  type WalletResponse,
  type Withdrawal,
} from "@/services/organizerApi";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { usePanelPrefs } from "@/hooks/usePanelPrefs";
import { VendorPage, VendorPanel } from "@/components/vendor/VendorUi";
import {
  Bar,
  CustomizePanelButton,
  EmptyState,
  ErrorState,
  RefreshControl,
  RowCard,
  StatCard,
  StatStrip,
} from "@/components/vendor/VendorKit";
import { fmtDate, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import { isOrganizerDemoMode } from "@/config/organizerDemo";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

// label/desc hold i18n keys (module-level constants — translate with t() at render;
// CustomizePanelButton also runs section labels through t()).
const QUICK_ACTIONS = [
  { label: "dashboard.qaScan", desc: "dashboard.qaScanDesc", href: "/vendor/checkin", icon: ScanLine, module: "checkin" },
  { label: "dashboard.qaNewEvent", desc: "dashboard.qaNewEventDesc", href: "/vendor/events/create", icon: CalendarPlus, module: "events", needsEdit: true },
  { label: "dashboard.qaOrders", desc: "dashboard.qaOrdersDesc", href: "/vendor/orders", icon: Ticket, module: "orders" },
  { label: "dashboard.qaRefunds", desc: "dashboard.qaRefundsDesc", href: "/vendor/refunds", icon: Undo2, module: "orders" },
  { label: "dashboard.qaPr", desc: "dashboard.qaPrDesc", href: "/vendor/pr", icon: Megaphone, module: "pr" },
  { label: "dashboard.qaFinance", desc: "dashboard.qaFinanceDesc", href: "/vendor/finance", icon: Wallet, module: "finance" },
];

const DASH_SECTIONS = {
  attention: { label: "dashboard.secAttention", default: true, description: "dashboard.secAttentionDesc" },
  quickActions: { label: "dashboard.secQuickActions", default: true },
  sparkline: { label: "dashboard.secSparkline", default: true },
  wallet: { label: "dashboard.secWallet", default: true },
  upcoming: { label: "dashboard.secUpcoming", default: true },
  recentOrders: { label: "dashboard.secRecentOrders", default: true },
  topEvents: { label: "dashboard.secTopEvents", default: false, description: "dashboard.secTopEventsDesc" },
  recentCheckins: { label: "dashboard.secRecentCheckins", default: false, description: "dashboard.secRecentCheckinsDesc" },
};

interface AttentionChip {
  key: string;
  label: string;
  count: number;
  to: string;
  urgent?: boolean;
  icon: ComponentType<{ className?: string }>;
}

/** Minimal dark tooltip for the 7-day sparkline (no recharts default white box). */
function SparkTooltip(props: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: { label?: string; revenue?: number; tickets?: number } }>;
}) {
  const { t } = useLanguage();
  const point = props.payload?.[0]?.payload;
  if (!props.active || !point) return null;
  return (
    <div className="rounded-lg border border-[#E8E8C4]/15 bg-black/60 backdrop-blur-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-[#9C9C78] mb-0.5">{point.label}</p>
      <p className="text-[#F6F6D6] font-semibold tabular-nums">{fmtMoney(point.revenue ?? 0)}</p>
      <p className="text-[#C9C9A4] tabular-nums">{t("dashboard.ticketsN", { n: fmtNumber(point.tickets ?? 0) })}</p>
    </div>
  );
}

function PanelHeading({ title, linkTo, linkLabel }: { title: string; linkTo?: string; linkLabel?: string }) {
  const { t } = useLanguage();
  linkLabel = linkLabel ?? t("dashboard.viewAll");
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#C9C9A4]" style={{ fontFamily: ORG_DISPLAY }}>
        {title}
      </h2>
      {linkTo ? (
        <Link to={linkTo}>
          <Button variant="ghost" size="sm" className="text-[#DCDCB0] hover:text-[#F6F6D6] hover:bg-[#F6F6D6]/5 text-xs h-8">
            {linkLabel} <ArrowUpRight className="h-3 w-3 ml-1" />
          </Button>
        </Link>
      ) : null}
    </div>
  );
}

function SkeletonRows({ count = 3, rowClassName = "h-16" }: { count?: number; rowClassName?: string }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cn("rounded-xl bg-[#F6F6D6]/[0.05] animate-pulse", rowClassName)} />
      ))}
    </div>
  );
}

export default function VendorDashboardContent() {
  const { can } = useOrganizer();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const prefs = usePanelPrefs("dashboard", DASH_SECTIONS);

  const canEvents = can("events", "view");
  const canOrders = can("orders", "view");
  const canFinance = can("finance", "view");
  const canAnalytics = can("analytics", "view");
  const canCheckin = can("checkin", "view");

  /* Primary payload — skeletons on first load, keep-and-dim on refresh. */
  const dash = useOrganizerData<DashboardResponse>(fetchOrganizerDashboard, []);

  /* Secondary fetches — all soft-fail (some have no demo branch); each is fetched
     only when its widget is visible AND the viewer has the module permission. */
  const wantAttention = prefs.visible.attention;
  const eventsState = useSoftData<OrganizerEventRow[] | null>(
    () => (wantAttention && canEvents ? fetchOrganizerEvents() : Promise.resolve(null)),
    [wantAttention, canEvents]
  );
  const refundsState = useSoftData<RefundRequest[] | null>(
    () => (wantAttention && canOrders ? fetchRefundRequests() : Promise.resolve(null)),
    [wantAttention, canOrders]
  );
  const withdrawalsState = useSoftData<Withdrawal[] | null>(
    () => (wantAttention && canFinance ? fetchWithdrawals() : Promise.resolve(null)),
    [wantAttention, canFinance]
  );
  const wantAnalytics = (prefs.visible.sparkline || prefs.visible.topEvents) && canAnalytics;
  const analyticsState = useSoftData<AnalyticsResponse | null>(
    () => (wantAnalytics ? fetchAnalytics("last-7") : Promise.resolve(null)),
    [wantAnalytics]
  );
  const wantWallet = prefs.visible.wallet && canFinance;
  const walletState = useSoftData<WalletResponse | null>(
    () => (wantWallet ? fetchOrganizerWallet() : Promise.resolve(null)),
    [wantWallet]
  );
  const wantCheckins = prefs.visible.recentCheckins && canCheckin;
  const checkinsState = useSoftData<RecentCheckin[] | null>(
    () => (wantCheckins ? fetchRecentCheckins() : Promise.resolve(null)),
    [wantCheckins]
  );

  const refreshAll = useCallback(() => {
    void dash.refresh();
    void eventsState.refresh();
    void refundsState.refresh();
    void withdrawalsState.refresh();
    void analyticsState.refresh();
    void walletState.refresh();
    void checkinsState.refresh();
  }, [dash, eventsState, refundsState, withdrawalsState, analyticsState, walletState, checkinsState]);

  const gross = dash.data?.grossRevenue ?? 0;
  const net = dash.data?.netRevenue ?? 0;
  const tickets = dash.data?.ticketsSold ?? 0;
  const salesToday = dash.data?.salesToday ?? 0;
  const salesYesterday = dash.data?.salesYesterday ?? 0;
  const salesTodayAmount = dash.data?.salesTodayAmount ?? 0;
  const checkins = dash.data?.checkins ?? 0;
  const salesDelta = salesToday - salesYesterday;
  const name = localStorage.getItem("organizerName") || t("layout.organizerFallback");

  /* ── Needs-attention chips, computed client-side from soft fetches ── */
  const attentionChips = useMemo<AttentionChip[]>(() => {
    const events = eventsState.data ?? [];
    const pendingEvents = events.filter((e) => e.status === "pending").length;
    const rejectedEvents = events.filter((e) => e.status === "rejected").length;
    const nearSoldOut = events.filter(
      (e) => e.status === "live" && e.capacity > 0 && e.ticketsSold / e.capacity >= 0.9
    ).length;
    // Fall back to the dashboard payload count only when the viewer can actually
    // open /vendor/refunds (the dashboard endpoint returns pendingRefunds to anyone
    // with dashboard access — without this gate the chip deep-links into Access Denied).
    const pendingRefunds = !canOrders
      ? 0
      : refundsState.data
        ? refundsState.data.filter((r) => r.status === "pending").length
        : dash.data?.pendingRefunds ?? 0;
    const pendingWithdrawals = (withdrawalsState.data ?? []).filter((w) => w.status === "pending").length;
    // Overdue installment plans (orders-gated) — deep-links to /vendor/orders where the
    // partial-payment tracker lives; same permission, so no Access-Denied bounce.
    const overdueInstallments = canOrders ? dash.data?.installmentsOverdue ?? 0 : 0;
    // Labels are i18n keys — translated with t() at render so the memo doesn't
    // need to depend on the (per-render) t function.
    const chips: AttentionChip[] = [
      { key: "pending", label: "dashboard.chipPending", count: pendingEvents, to: "/vendor/events", icon: Clock },
      { key: "rejected", label: "dashboard.chipRejected", count: rejectedEvents, to: "/vendor/events", urgent: true, icon: ShieldAlert },
      { key: "soldout", label: "dashboard.chipSoldOut", count: nearSoldOut, to: "/vendor/events", icon: AlertTriangle },
      { key: "refunds", label: "dashboard.chipRefunds", count: pendingRefunds, to: "/vendor/refunds", urgent: true, icon: BadgeDollarSign },
      { key: "withdrawals", label: "dashboard.chipWithdrawals", count: pendingWithdrawals, to: "/vendor/finance", icon: Wallet },
      { key: "installments", label: "dashboard.chipInstallments", count: overdueInstallments, to: "/vendor/orders", urgent: true, icon: CalendarClock },
    ];
    return chips.filter((c) => c.count > 0);
  }, [eventsState.data, refundsState.data, withdrawalsState.data, dash.data?.pendingRefunds, dash.data?.installmentsOverdue, canOrders]);

  // Skeleton when a count source is in flight with nothing settled yet — including
  // "refetching after the widget was toggled back on" (toggling off nulls the soft
  // data), so the strip never claims "All clear" while counts are still loading.
  // Chips take precedence over this in render, so a permanently-failing soft source
  // (e.g. withdrawals in demo mode) never blanks already-visible chips on refresh.
  const attentionLoading =
    (dash.loading && !dash.data) ||
    [eventsState, refundsState, withdrawalsState].some((s) => s.loading || (s.refreshing && !s.data));

  /* ── Sparkline / top events derived from one 7-day analytics fetch ── */
  const series = analyticsState.data?.series ?? [];
  const weekRevenue = series.reduce((sum, p) => sum + (p.revenue || 0), 0);
  const weekTickets = series.reduce((sum, p) => sum + (p.tickets || 0), 0);
  const topEvents = analyticsState.data?.topEvents ?? [];
  const topEventsMax = topEvents.reduce((max, e) => Math.max(max, e.revenue), 0);

  const showSparkPanel = prefs.visible.sparkline && canAnalytics && (analyticsState.loading || series.length > 0);
  const showWalletPanel = wantWallet && (walletState.loading || Boolean(walletState.data));
  const showTopEvents = prefs.visible.topEvents && canAnalytics && (analyticsState.loading || topEvents.length > 0);
  const showRecentCheckins = wantCheckins && (checkinsState.loading || Boolean(checkinsState.data));

  const wallet = walletState.data;
  const fatalError = Boolean(dash.error && !dash.data);

  return (
    <VendorPage
      className="p-4 sm:p-8 max-w-[1400px] mx-auto"
      title={t("dashboard.welcome", { name: name.split(" ")[0] })}
      subtitle={t("dashboard.subtitle")}
      actions={
        <>
          <RefreshControl refreshing={dash.refreshing} onRefresh={refreshAll} lastUpdated={dash.lastUpdated} />
          <CustomizePanelButton prefs={prefs} title={t("dashboard.customizeTitle")} />
          {can("events", "edit") ? (
            <Link to="/vendor/events/create">
              <Button className="bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] hover:opacity-90 border-0 text-[#13130D] font-semibold h-11 sm:h-10 px-5 shadow-[inset_0_-3px_8px_rgba(0,0,0,0.25),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.32),0_8px_24px_rgba(0,0,0,0.65)]">
                <CalendarPlus className="h-4 w-4 mr-2" /> {t("dashboard.qaNewEvent")}
              </Button>
            </Link>
          ) : null}
        </>
      }
    >
      {isOrganizerDemoMode() && (
        <VendorPanel className="!p-4 border-[#DCDCB0]/25 bg-gradient-to-r from-[#F6F6D6]/12 to-transparent">
          <p className="text-sm text-[#E8E8C4] flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-[#DCDCB0] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#F6F6D6]">{t("dashboard.demoStrong")}</strong> {t("dashboard.demoBody")}{" "}
              <code className="text-[#F6F6D6]">demo@tazaker.com</code> /{" "}
              <code className="text-[#F6F6D6]">demo123</code>.
            </span>
          </p>
        </VendorPanel>
      )}

      {/* Needs-attention strip — what actually requires action, right under the greeting */}
      {prefs.visible.attention &&
        (attentionChips.length > 0 ? (
          <div
            className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ WebkitMaskImage: "linear-gradient(90deg, #000 92%, transparent)" }}
            aria-label={t("dashboard.secAttention")}
          >
            {attentionChips.map((c) => (
              <Link
                key={c.key}
                to={c.to}
                className={cn(
                  "shrink-0 inline-flex items-center gap-2 rounded-full border px-4 min-h-[2.75rem] text-sm transition-colors",
                  c.urgent
                    ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC] hover:bg-[#4A120E]/50 active:bg-[#4A120E]/70"
                    : "border-[#E8E8C4]/12 bg-black/25 text-[#C9C9A4] hover:text-[#F6F6D6] hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5"
                )}
              >
                <c.icon className="h-4 w-4 shrink-0" />
                {t(c.label)}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none font-semibold",
                    c.urgent ? "bg-[#E5D4CC]/15 text-[#E5D4CC]" : "bg-[#F6F6D6]/10 text-[#C9C9A4]"
                  )}
                >
                  {c.count}
                </span>
                <ArrowUpRight className="h-3 w-3 shrink-0 opacity-60" />
              </Link>
            ))}
          </div>
        ) : attentionLoading ? (
          <div className="h-11 w-full max-w-md rounded-full bg-[#F6F6D6]/[0.04] animate-pulse" aria-hidden />
        ) : (
          <p className="flex items-center gap-2 text-sm text-[#9C9C78] font-light">
            <CheckCircle2 className="h-4 w-4 text-[#6E6E54]" /> {t("dashboard.allClear")}
          </p>
        ))}

      {/* Quick actions — the things an organizer reaches for most, one tap away */}
      {prefs.visible.quickActions && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {QUICK_ACTIONS.filter((a) => can(a.module, a.needsEdit ? "edit" : "view")).map((a) => (
            <Link
              key={a.href}
              to={a.href}
              className="group flex min-h-[3.25rem] sm:min-h-[3.5rem] items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-[#F6F6D6]/10 bg-black/20 p-3 sm:p-3.5 transition-colors hover:border-[#DCDCB0]/35 active:bg-[#F6F6D6]/5"
            >
              <span className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl bg-[#F6F6D6]/10 text-[#E8E8C4] group-hover:bg-[#F6F6D6]/15">
                <a.icon className="h-[1.125rem] w-[1.125rem] sm:h-5 sm:w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-[#F6F6D6] truncate">{t(a.label)}</span>
                <span className="block text-[11px] text-[#9C9C78] truncate">{t(a.desc)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {fatalError ? (
        <VendorPanel>
          <ErrorState message={dash.error || undefined} onRetry={refreshAll} />
        </VendorPanel>
      ) : (
        <div className={cn("space-y-6 transition-opacity", dash.refreshing && "opacity-60")}>
          {/* KPIs — always visible, each a deep link into its module */}
          <StatStrip className="lg:grid-cols-5">
            <StatCard
              label={t("dashboard.grossRevenue")}
              value={fmtMoney(gross)}
              hint={t("dashboard.grossHint")}
              icon={DollarSign}
              loading={dash.loading}
              to={canFinance ? "/vendor/finance" : undefined}
            />
            <StatCard
              label={t("dashboard.netRevenue")}
              value={fmtMoney(net)}
              hint={t("dashboard.netHint")}
              icon={Wallet}
              loading={dash.loading}
              to={canFinance ? "/vendor/finance" : undefined}
            />
            <StatCard
              label={t("dashboard.ticketsSold")}
              value={fmtNumber(tickets)}
              icon={Ticket}
              loading={dash.loading}
              to={canOrders ? "/vendor/orders" : undefined}
            />
            <StatCard
              label={t("dashboard.salesToday")}
              value={fmtMoney(salesTodayAmount)}
              hint={t("dashboard.salesTodayHint", {
                n: fmtNumber(salesToday),
                delta: `${salesDelta >= 0 ? "+" : ""}${salesDelta}`,
              })}
              icon={salesDelta >= 0 ? TrendingUp : TrendingDown}
              loading={dash.loading}
              to={canOrders ? "/vendor/orders" : undefined}
            />
            <StatCard
              label={t("dashboard.checkins")}
              value={fmtNumber(checkins)}
              hint={tickets > 0 ? t("dashboard.ofTickets", { n: fmtNumber(tickets) }) : undefined}
              icon={ScanLine}
              loading={dash.loading}
              to={canCheckin ? "/vendor/checkin" : undefined}
            />
          </StatStrip>

          {/* 7-day sales trend + wallet balance (both soft — hidden when their data fails) */}
          {(showSparkPanel || showWalletPanel) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {showSparkPanel &&
                (analyticsState.loading ? (
                  <VendorPanel className="lg:col-span-2 animate-pulse">
                    <div className="h-4 w-40 rounded bg-[#F6F6D6]/10 mb-4" aria-hidden />
                    <div className="h-[120px] rounded-xl bg-[#F6F6D6]/[0.05]" aria-hidden />
                  </VendorPanel>
                ) : (
                  <VendorPanel className={cn(showWalletPanel ? "lg:col-span-2" : "lg:col-span-3")}>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h2
                        className="text-sm font-semibold uppercase tracking-[0.12em] text-[#C9C9A4]"
                        style={{ fontFamily: ORG_DISPLAY }}
                      >
                        {t("dashboard.salesTrend")}
                      </h2>
                      <p className="text-xs text-[#9C9C78] tabular-nums shrink-0">
                        <span className="text-[#F6F6D6] font-semibold">{fmtMoney(weekRevenue)}</span> ·{" "}
                        {t("dashboard.ticketsN", { n: fmtNumber(weekTickets) })}
                      </p>
                    </div>
                    <div className="h-[120px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                          <defs>
                            <linearGradient id="dashRevFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F6F6D6" stopOpacity={0.25} />
                              <stop offset="100%" stopColor="#F6F6D6" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="label" hide />
                          <Tooltip content={<SparkTooltip />} cursor={{ stroke: "#AA2C1F", strokeOpacity: 0.6 }} />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#F6F6D6"
                            strokeWidth={1.5}
                            fill="url(#dashRevFill)"
                            activeDot={{ r: 3.5, fill: "#AA2C1F", stroke: "#F6F6D6", strokeWidth: 1 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </VendorPanel>
                ))}

              {showWalletPanel &&
                (walletState.loading ? (
                  <VendorPanel className="animate-pulse">
                    <div className="h-4 w-32 rounded bg-[#F6F6D6]/10 mb-4" aria-hidden />
                    <div className="h-8 w-36 rounded-md bg-[#F6F6D6]/10" aria-hidden />
                  </VendorPanel>
                ) : wallet ? (
                  <VendorPanel className="flex flex-col">
                    <h2
                      className="text-sm font-semibold uppercase tracking-[0.12em] text-[#C9C9A4] mb-3"
                      style={{ fontFamily: ORG_DISPLAY }}
                    >
                      {t("dashboard.secWallet")}
                    </h2>
                    <p className="text-2xl sm:text-[1.65rem] font-semibold text-[#F6F6D6] tabular-nums">
                      {fmtMoney(wallet.balance)}
                    </p>
                    <p className="text-xs text-[#9C9C78] mt-1.5 font-light">
                      {t("dashboard.netRevAmount", { amount: fmtMoney(wallet.netRevenue) })}
                      {(wallet.prCommissionOwed ?? 0) > 0
                        ? ` · ${t("dashboard.prOwed", { amount: fmtMoney(wallet.prCommissionOwed) })}`
                        : ""}
                    </p>
                    <div className="mt-auto pt-4">
                      <Link to="/vendor/finance">
                        <Button
                          variant="outline"
                          className="w-full h-11 sm:h-10 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
                        >
                          {t("dashboard.openFinance")} <ArrowUpRight className="h-3.5 w-3.5 ml-1.5" />
                        </Button>
                      </Link>
                    </div>
                  </VendorPanel>
                ) : null)}
            </div>
          )}

          {(prefs.visible.upcoming || prefs.visible.recentOrders) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {prefs.visible.upcoming && (
                <VendorPanel>
                  <PanelHeading title={t("dashboard.secUpcoming")} linkTo={canEvents ? "/vendor/events" : undefined} />
                  {dash.loading ? (
                    <SkeletonRows />
                  ) : dash.data?.upcomingEvents?.length ? (
                    <div className="space-y-3">
                      {dash.data.upcomingEvents.map((event) => (
                        <Link
                          key={event.id}
                          to={`/vendor/events/${event.id}`}
                          className="block p-4 rounded-xl bg-black/20 border border-[#F6F6D6]/10 hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5 transition-all group"
                        >
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <h3 className="font-medium text-[#F6F6D6] text-sm truncate min-w-0">{event.title}</h3>
                            <span className="text-xs text-[#9C9C78] flex items-center gap-1 shrink-0">
                              <Clock className="h-3 w-3" />
                              {fmtDate(event.date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <Bar value={event.ticketsSold} max={event.capacity} className="flex-1" />
                            <span className="text-xs text-[#9C9C78] tabular-nums shrink-0">
                              {fmtNumber(event.ticketsSold)}/{event.capacity > 0 ? fmtNumber(event.capacity) : "∞"}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={CalendarPlus}
                      title={t("dashboard.noUpcoming")}
                      hint={t("dashboard.noUpcomingHint")}
                      action={
                        can("events", "edit") ? (
                          <Link to="/vendor/events/create">
                            <Button className="h-11 sm:h-10 bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] font-semibold border-0 hover:opacity-90">
                              <CalendarPlus className="h-4 w-4 mr-2" /> {t("layout.createEvent")}
                            </Button>
                          </Link>
                        ) : undefined
                      }
                    />
                  )}
                </VendorPanel>
              )}

              {prefs.visible.recentOrders && (
                <VendorPanel>
                  <PanelHeading title={t("dashboard.secRecentOrders")} linkTo={canOrders ? "/vendor/orders" : undefined} />
                  {dash.loading ? (
                    <SkeletonRows />
                  ) : dash.data?.recentOrders?.length ? (
                    <div className="space-y-2">
                      {dash.data.recentOrders.map((order) => (
                        <RowCard
                          key={order.id}
                          onClick={canOrders ? () => navigate("/vendor/orders") : undefined}
                          chevron={canOrders}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F6F6D6] truncate">{order.buyer}</p>
                              <p className="text-xs text-[#9C9C78] truncate">{order.event}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold text-[#E8E8C4] tabular-nums">{fmtMoney(order.amount)}</p>
                              <p className="text-xs text-[#6E6E54]">{fmtTimeAgo(order.date) || "—"}</p>
                            </div>
                          </div>
                        </RowCard>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={Ticket}
                      title={t("dashboard.noOrders")}
                      hint={t("dashboard.noOrdersHint")}
                      action={
                        canOrders ? (
                          <Link to="/vendor/orders">
                            <Button variant="outline" className="h-11 sm:h-10">
                              {t("dashboard.goToOrders")}
                            </Button>
                          </Link>
                        ) : undefined
                      }
                    />
                  )}
                </VendorPanel>
              )}
            </div>
          )}

          {/* Top events — opt-in via Customize, from the same 7-day analytics fetch */}
          {showTopEvents && (
            <VendorPanel>
              <PanelHeading title={t("dashboard.topEvents7d")} linkTo={canEvents ? "/vendor/events" : undefined} />
              {analyticsState.loading ? (
                <SkeletonRows rowClassName="h-14" />
              ) : (
                <div className="space-y-2">
                  {topEvents.map((event, i) => (
                    <RowCard
                      key={event.id}
                      onClick={canEvents ? () => navigate(`/vendor/events/${event.id}`) : undefined}
                      chevron={canEvents}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F6F6D6]/10 text-xs font-semibold text-[#E8E8C4] tabular-nums">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3 mb-1.5">
                            <p className="text-sm font-medium text-[#F6F6D6] truncate">{event.name}</p>
                            <p className="text-sm font-semibold text-[#E8E8C4] tabular-nums shrink-0">
                              {fmtMoney(event.revenue)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <Bar value={event.revenue} max={topEventsMax} className="flex-1" />
                            <span className="text-xs text-[#9C9C78] tabular-nums shrink-0">
                              {t("dashboard.ticketsN", { n: fmtNumber(event.tickets) })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </RowCard>
                  ))}
                </div>
              )}
            </VendorPanel>
          )}

          {/* Recent check-ins — opt-in via Customize; soft fetch, hidden when unavailable */}
          {showRecentCheckins && (
            <VendorPanel>
              <PanelHeading title={t("dashboard.secRecentCheckins")} linkTo="/vendor/checkin" linkLabel={t("dashboard.qaScan")} />
              {checkinsState.loading ? (
                <SkeletonRows rowClassName="h-14" />
              ) : checkinsState.data?.length ? (
                <div className="space-y-2">
                  {checkinsState.data.slice(0, 8).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-black/20 border border-[#F6F6D6]/10"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F6F6D6] truncate">
                          {entry.buyerName}
                          {entry.qty > 1 ? <span className="text-[#9C9C78] font-normal"> × {entry.qty}</span> : null}
                        </p>
                        <p className="text-xs text-[#9C9C78] truncate">{entry.eventTitle}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-block rounded-full bg-[#F6F6D6]/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#C9C9A4]">
                          {entry.source}
                        </span>
                        <p className="text-xs text-[#6E6E54] mt-1">{fmtTimeAgo(entry.time) || "—"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title={t("dashboard.noCheckins")}
                  hint={t("dashboard.noCheckinsHint")}
                />
              )}
            </VendorPanel>
          )}
        </div>
      )}
    </VendorPage>
  );
}
