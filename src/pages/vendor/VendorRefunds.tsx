import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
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
import {
  Download,
  Undo2,
  CheckCircle2,
  XCircle,
  Hourglass,
  Banknote,
  ArrowRight,
  Search,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData } from "@/hooks/useOrganizerData";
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
  StatusBadge,
  DetailSheet,
  DetailRow,
  CopyButton,
} from "@/components/vendor/VendorKit";
import { ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { fmtMoney, fmtNumber, fmtDateTime, fmtTimeAgo } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import { fetchRefundRequests, decideRefund, type RefundRequest } from "@/services/organizerApi";

type ViewFilter = "pending" | "approved" | "denied" | "history" | "all";
type SortKey = "newest" | "oldest-pending" | "amount-desc" | "amount-asc";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest-pending", label: "Oldest pending first" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "amount-asc", label: "Lowest amount" },
];

/** Shared StatusBadge with a destructive override for "denied" (not in the global map). */
function RefundStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <StatusBadge
      status={status}
      className={cn(status === "denied" && "bg-destructive/10 text-destructive", className)}
    />
  );
}

function SkeletonRows({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-2 p-4", className)} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-16 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
      ))}
    </div>
  );
}

const ts = (iso?: string | null): number => {
  const t = new Date(iso ?? "").getTime();
  return Number.isNaN(t) ? 0 : t;
};

export default function VendorRefunds() {
  const { toast } = useToast();
  const { me, can } = useOrganizer();
  const canEdit = can("orders", "edit");

  // Primary fetch: skeleton on first load only, previous data kept + dimmed on refresh.
  const refundsData = useOrganizerData(() => fetchRefundRequests(), []);

  // Decisions apply locally right away — no full-page reload for one row. An override
  // only masks a row while the server still reports it pending; once a resync returns
  // the decided row, the server's decidedAt/decidedBy win.
  const [overrides, setOverrides] = useState<Record<string, Partial<RefundRequest>>>({});
  const refunds = useMemo(() => {
    const rows = refundsData.data ?? [];
    return rows.map((r) => (overrides[r.id] && r.status === "pending" ? { ...r, ...overrides[r.id] } : r));
  }, [refundsData.data, overrides]);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [view, setView] = useState<ViewFilter>("pending");
  const [sort, setSort] = useState<SortKey>("newest");

  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = useMemo(() => refunds.find((r) => r.id === detailId) ?? null, [refunds, detailId]);

  const [decision, setDecision] = useState<{ request: RefundRequest; action: "approve" | "deny" } | null>(null);
  const [deciding, setDeciding] = useState(false);

  /* ───────── Stats — always the full dataset, never the active filters ───────── */

  const stats = useMemo(() => {
    const pending = refunds.filter((r) => r.status === "pending");
    const approved = refunds.filter((r) => r.status === "approved");
    const denied = refunds.filter((r) => r.status === "denied");
    const sum = (rows: RefundRequest[]) => rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const decided = approved.length + denied.length;
    const oldestPending = pending.reduce<string | null>(
      (oldest, r) => (!oldest || ts(r.createdAt) < ts(oldest) ? r.createdAt : oldest),
      null
    );
    return {
      pendingCount: pending.length,
      pendingAmount: sum(pending),
      approvedCount: approved.length,
      approvedAmount: sum(approved),
      deniedCount: denied.length,
      deniedAmount: sum(denied),
      approvalRate: decided ? Math.round((approved.length / decided) * 100) : null,
      decidedCount: decided,
      oldestPending,
    };
  }, [refunds]);

  /* ───────── Filtering / sorting ───────── */

  // Event options come from the rows themselves (client-side on eventId/eventTitle).
  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of refunds) {
      if (r.eventId && !map.has(r.eventId)) map.set(r.eventId, r.eventTitle || r.eventId);
    }
    return Array.from(map, ([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
  }, [refunds]);

  // Event + search first, so the status chips can show counts of what you'd actually see.
  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return refunds.filter((r) => {
      if (eventFilter !== "all" && r.eventId !== eventFilter) return false;
      if (!q) return true;
      return (
        r.buyerName.toLowerCase().includes(q) ||
        (r.buyerEmail || "").toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.eventTitle.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [refunds, eventFilter, search]);

  const chipCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let denied = 0;
    for (const r of baseFiltered) {
      if (r.status === "pending") pending += 1;
      else if (r.status === "approved") approved += 1;
      else if (r.status === "denied") denied += 1;
    }
    return {
      pending,
      approved,
      denied,
      decided: baseFiltered.length - pending,
      all: baseFiltered.length,
    };
  }, [baseFiltered]);

  const viewChips = [
    { value: "pending", label: "Needs review", count: chipCounts.pending },
    { value: "approved", label: "Approved", count: chipCounts.approved },
    { value: "denied", label: "Denied", count: chipCounts.denied },
    { value: "history", label: "Decided", count: chipCounts.decided },
    { value: "all", label: "All", count: chipCounts.all },
  ];

  const filtered = useMemo(() => {
    const rows = baseFiltered.filter((r) => {
      if (view === "pending") return r.status === "pending";
      if (view === "approved") return r.status === "approved";
      if (view === "denied") return r.status === "denied";
      if (view === "history") return r.status !== "pending";
      return true;
    });
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sort) {
        case "oldest-pending": {
          const ap = a.status === "pending" ? 0 : 1;
          const bp = b.status === "pending" ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return ts(a.createdAt) - ts(b.createdAt);
        }
        case "amount-desc":
          return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        case "amount-asc":
          return (Number(a.amount) || 0) - (Number(b.amount) || 0);
        default:
          return ts(b.createdAt) - ts(a.createdAt);
      }
    });
    return sorted;
  }, [baseFiltered, view, sort]);

  const filtersActive = search.trim() !== "" || eventFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setEventFilter("all");
  };

  /* ───────── Export ───────── */

  const exportCsv = () => {
    if (filtered.length === 0) {
      toast({ title: "Nothing to export", variant: "destructive" });
      return;
    }
    const rows: unknown[][] = [
      [
        "id", "orderId", "event", "buyer", "email", "amount", "currency",
        "quantity", "ticketType", "reason", "status", "requestedAt", "decidedAt", "decidedBy",
      ],
      ...filtered.map((r) => [
        r.id, r.orderId, r.eventTitle, r.buyerName, r.buyerEmail || "", r.amount, r.currency || "USD",
        r.quantity ?? "", r.ticketType || "", r.reason, r.status, r.createdAt, r.decidedAt || "", r.decidedBy || "",
      ]),
    ];
    downloadXlsx(`refunds-${new Date().toISOString().slice(0, 10)}`, rows, "Refunds");
    toast({
      title: "Export ready",
      description: `${filtered.length} refund request${filtered.length === 1 ? "" : "s"} exported`,
    });
  };

  /* ───────── Decision flow (exact decideRefund semantics) ───────── */

  const confirmRefundDecision = async () => {
    if (!decision) return;
    const { request, action } = decision;
    setDeciding(true);
    try {
      const res = await decideRefund(request.id, action);
      // Apply the decision locally right away — no full-page reload for one row.
      setOverrides((prev) => ({
        ...prev,
        [request.id]: {
          status: res.status,
          decidedAt: new Date().toISOString(),
          decidedBy: me?.user.displayName || me?.user.email || "You",
          orderStatus: action === "approve" ? "refunded" : "confirmed",
        },
      }));
      toast({
        title: action === "approve" ? "Refund approved" : "Refund denied",
        description:
          action === "approve"
            ? `${fmtMoney(request.amount, request.currency)} goes back to ${request.buyerName}. They've been notified.`
            : `${request.buyerName}'s request was declined. They've been notified.`,
      });
      setDecision(null);
      setDetailId(null);
      // Resync with the server in the background (data dims, never blanks) so
      // decidedAt/decidedBy and any other reviewers' decisions become authoritative.
      void refundsData.refresh();
    } catch (e) {
      toast({
        title: "Could not process refund decision",
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
      // The request may have been decided elsewhere — resync quietly (data dims, never blanks).
      void refundsData.refresh();
    } finally {
      setDeciding(false);
    }
  };

  const decisionButtons = (r: RefundRequest, size: "row" | "full" = "row") => (
    <>
      <Button
        size="sm"
        variant="outline"
        className={cn(
          size === "full" ? "h-11 sm:h-10 flex-1" : "h-9",
          "text-success border-success/30 hover:bg-success/10"
        )}
        disabled={deciding}
        onClick={(e) => {
          e.stopPropagation();
          setDecision({ request: r, action: "approve" });
        }}
      >
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        className={cn(
          size === "full" ? "h-11 sm:h-10 flex-1" : "h-9",
          "text-destructive border-destructive/30 hover:bg-destructive/10"
        )}
        disabled={deciding}
        onClick={(e) => {
          e.stopPropagation();
          setDecision({ request: r, action: "deny" });
        }}
      >
        Deny
      </Button>
    </>
  );

  /* ───────── Empty states ───────── */

  const trueEmpty = !refundsData.loading && refunds.length === 0;

  const viewEmpty = (() => {
    if (filtersActive) {
      return (
        <EmptyState
          icon={Search}
          title="No requests match"
          hint="Try a different search, status, or event filter."
          action={
            <Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      );
    }
    if (view === "pending") {
      return (
        <EmptyState
          icon={CheckCircle2}
          title="You're all caught up"
          hint="No refund requests waiting on you."
          action={
            stats.decidedCount > 0 ? (
              <Button variant="outline" className="h-11 sm:h-10" onClick={() => setView("history")}>
                View decided requests
              </Button>
            ) : undefined
          }
        />
      );
    }
    return (
      <EmptyState
        icon={Undo2}
        title={
          view === "approved"
            ? "No approved refunds yet"
            : view === "denied"
              ? "No denied requests yet"
              : "No decided refund requests yet"
        }
        hint="Decisions you make will show up here with who decided and when."
      />
    );
  })();

  /* ───────── Render ───────── */

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Refunds"
        subtitle="Review buyer refund requests, approve or deny them, and keep a trail of every decision."
        actions={
          <>
            <RefreshControl
              refreshing={refundsData.refreshing}
              onRefresh={() => void refundsData.refresh()}
              lastUpdated={refundsData.lastUpdated}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              aria-label={`Export ${filtered.length} refund requests`}
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
            >
              <Download className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Export ({filtered.length})</span>
              <span className="sm:hidden ml-1 tabular-nums">({filtered.length})</span>
            </Button>
          </>
        }
      />

      {refundsData.error && !refundsData.data ? (
        <div className="glass-card rounded-xl">
          <ErrorState message={refundsData.error} onRetry={() => void refundsData.refresh()} />
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className={cn("transition-opacity", refundsData.refreshing && "opacity-60")}>
            <StatStrip>
              <StatCard
                label="Awaiting review"
                value={fmtNumber(stats.pendingCount)}
                hint={
                  stats.pendingCount && stats.oldestPending
                    ? `Oldest ${fmtTimeAgo(stats.oldestPending)}`
                    : "Nothing waiting"
                }
                icon={Hourglass}
                loading={refundsData.loading}
              />
              <StatCard
                label="Pending amount"
                value={fmtMoney(stats.pendingAmount)}
                hint="On hold until you decide"
                icon={Banknote}
                loading={refundsData.loading}
              />
              <StatCard
                label="Approved total"
                value={fmtMoney(stats.approvedAmount)}
                hint={
                  stats.decidedCount
                    ? `${fmtNumber(stats.approvedCount)} approved · ${stats.approvalRate}% of decided`
                    : "No decisions yet"
                }
                icon={CheckCircle2}
                loading={refundsData.loading}
              />
              <StatCard
                label="Denied"
                value={fmtNumber(stats.deniedCount)}
                hint={`${fmtMoney(stats.deniedAmount)} kept`}
                icon={XCircle}
                loading={refundsData.loading}
              />
            </StatStrip>
          </div>

          {/* Filters */}
          {(refunds.length > 0 || filtersActive) && (
            <div className="glass-card rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search buyer, email, order ID, event, or reason…"
                  className="flex-1"
                />
                <Select value={eventFilter} onValueChange={setEventFilter}>
                  <SelectTrigger className="w-full sm:w-[220px] h-11 sm:h-10" aria-label="Filter by event">
                    <SelectValue placeholder="All events" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All events</SelectItem>
                    {eventOptions.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SortMenu
                  value={sort}
                  onChange={(v) => setSort(v as SortKey)}
                  options={SORT_OPTIONS}
                  className="w-full sm:w-auto"
                />
              </div>
              <FilterChips
                value={view}
                onChange={(v) => setView(v as ViewFilter)}
                options={viewChips}
                aria-label="Filter refund requests by status"
              />
              {filtersActive && (
                <p className="text-xs text-muted-foreground">
                  Showing {filtered.length} of {refunds.length} request{refunds.length === 1 ? "" : "s"}
                </p>
              )}
            </div>
          )}

          {/* Requests */}
          <div className="glass-card rounded-xl overflow-hidden">
            {refundsData.loading ? (
              <SkeletonRows count={4} />
            ) : trueEmpty ? (
              <EmptyState
                icon={Undo2}
                title="No refund requests — all clear"
                hint="When buyers ask for their money back, their requests show up here for review."
              />
            ) : filtered.length === 0 ? (
              viewEmpty
            ) : (
              <div className={cn("transition-opacity", refundsData.refreshing && "opacity-60")}>
                {/* Mobile cards */}
                <div className="md:hidden divide-y divide-border/60">
                  {filtered.map((r) => (
                    <div
                      key={r.id}
                      role="button"
                      tabIndex={0}
                      className="w-full text-left p-4 space-y-2 cursor-pointer active:bg-muted/30 transition-colors"
                      onClick={() => setDetailId(r.id)}
                      onKeyDown={(e) => {
                        // Only handle keys on the card itself — Enter/Space on the inner
                        // Approve/Deny buttons bubbles here and would also open the sheet.
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setDetailId(r.id);
                        }
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm">{r.buyerName}</p>
                          <p className="text-xs text-muted-foreground truncate">{r.eventTitle}</p>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <p className="text-sm font-semibold tabular-nums">{fmtMoney(r.amount, r.currency)}</p>
                          <RefundStatusBadge status={r.status} />
                        </div>
                      </div>
                      {r.reason && <p className="text-xs text-muted-foreground line-clamp-2">“{r.reason}”</p>}
                      <p className="text-[11px] text-muted-foreground">
                        Requested {fmtTimeAgo(r.createdAt)}
                        {r.status !== "pending" && r.decidedAt
                          ? ` · Decided ${fmtTimeAgo(r.decidedAt)}${r.decidedBy ? ` by ${r.decidedBy}` : ""}`
                          : ""}
                      </p>
                      {canEdit && r.status === "pending" && (
                        <div className="flex gap-2 pt-1">{decisionButtons(r, "full")}</div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border hover:bg-transparent">
                        <TableHead>Buyer</TableHead>
                        <TableHead className="hidden lg:table-cell">Event</TableHead>
                        <TableHead className="hidden xl:table-cell">Order</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead className="hidden lg:table-cell">Reason</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Decision</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((r) => (
                        <TableRow key={r.id} className="border-border cursor-pointer" onClick={() => setDetailId(r.id)}>
                          <TableCell>
                            <div>
                              <p className="font-medium text-sm">{r.buyerName}</p>
                              <p className="text-xs text-muted-foreground">{r.buyerEmail || ""}</p>
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell max-w-[200px] truncate">{r.eventTitle}</TableCell>
                          <TableCell className="hidden xl:table-cell">
                            <div>
                              <p className="font-mono text-xs">{r.orderId}</p>
                              {r.quantity ? (
                                <p className="text-xs text-muted-foreground">
                                  {r.quantity} × {r.ticketType || "ticket"}
                                </p>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold tabular-nums">{fmtMoney(r.amount, r.currency)}</TableCell>
                          <TableCell className="hidden lg:table-cell text-sm text-muted-foreground max-w-[240px] truncate">
                            {r.reason || "—"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                            <span title={fmtDateTime(r.createdAt)}>{fmtTimeAgo(r.createdAt)}</span>
                          </TableCell>
                          <TableCell>
                            <RefundStatusBadge status={r.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            {r.status === "pending" ? (
                              canEdit ? (
                                <div className="flex justify-end gap-2">{decisionButtons(r)}</div>
                              ) : (
                                <span className="text-xs text-muted-foreground">Awaiting review</span>
                              )
                            ) : (
                              <div className="text-right">
                                <p className="text-xs text-muted-foreground" title={fmtDateTime(r.decidedAt)}>
                                  {r.decidedAt ? fmtTimeAgo(r.decidedAt) : "—"}
                                </p>
                                {r.decidedBy && <p className="text-[11px] text-muted-foreground/70">by {r.decidedBy}</p>}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Request detail — bottom sheet on phones, side panel on desktop */}
      <DetailSheet
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title="Refund request"
        description={detail ? `${detail.buyerName} · ${detail.eventTitle}` : undefined}
        footer={
          detail && canEdit && detail.status === "pending" ? (
            <div className="flex gap-2">{decisionButtons(detail, "full")}</div>
          ) : undefined
        }
      >
        {detail ? (
          <div className="space-y-3">
            <div>
              <DetailRow label="Status">
                <RefundStatusBadge status={detail.status} />
              </DetailRow>
              <DetailRow label="Amount">
                <span className="font-semibold tabular-nums">{fmtMoney(detail.amount, detail.currency)}</span>
              </DetailRow>
              <DetailRow label="Buyer">{detail.buyerName}</DetailRow>
              {detail.buyerEmail ? (
                <DetailRow label="Email">
                  <span className="inline-flex items-center gap-0.5 min-w-0">
                    <a
                      href={`mailto:${detail.buyerEmail}`}
                      className="underline underline-offset-2 hover:text-[#F6F6D6] truncate"
                    >
                      {detail.buyerEmail}
                    </a>
                    <CopyButton text={detail.buyerEmail} label="Copy buyer email" className="h-7 w-7 shrink-0" />
                  </span>
                </DetailRow>
              ) : null}
              <DetailRow label="Event">
                <span className="inline-flex flex-col items-end gap-1 min-w-0">
                  <span className="truncate max-w-full">{detail.eventTitle}</span>
                  <Link
                    to={`/vendor/orders?eventId=${encodeURIComponent(detail.eventId)}`}
                    onClick={() => setDetailId(null)}
                    className="inline-flex items-center gap-1 text-xs text-[#C9C9A4] underline underline-offset-2 hover:text-[#F6F6D6]"
                  >
                    View event orders <ArrowRight className="h-3 w-3" />
                  </Link>
                </span>
              </DetailRow>
              <DetailRow label="Order ID">
                <span className="inline-flex items-center gap-0.5">
                  <span className="font-mono text-xs">{detail.orderId}</span>
                  <CopyButton text={detail.orderId} label="Copy order ID" className="h-7 w-7 shrink-0" />
                </span>
              </DetailRow>
              {detail.quantity ? (
                <DetailRow label="Tickets">
                  {detail.quantity} × {detail.ticketType || "ticket"}
                </DetailRow>
              ) : null}
              {detail.ticketCode ? (
                <DetailRow label="Ticket code">
                  <span className="inline-flex items-center gap-0.5">
                    <span className="font-mono text-xs">{detail.ticketCode}</span>
                    <CopyButton text={detail.ticketCode} label="Copy ticket code" className="h-7 w-7 shrink-0" />
                  </span>
                </DetailRow>
              ) : null}
              {detail.orderStatus ? (
                <DetailRow label="Order status">
                  <StatusBadge status={detail.orderStatus} />
                </DetailRow>
              ) : null}
              {detail.orderDate ? <DetailRow label="Ordered">{fmtDateTime(detail.orderDate)}</DetailRow> : null}
              <DetailRow label="Requested">
                {fmtDateTime(detail.createdAt)} · {fmtTimeAgo(detail.createdAt)}
              </DetailRow>
              {detail.status !== "pending" && (
                <DetailRow label="Decided">
                  {detail.decidedAt ? fmtDateTime(detail.decidedAt) : "—"}
                  {detail.decidedBy ? ` · by ${detail.decidedBy}` : ""}
                </DetailRow>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#6E6E54] mb-1.5">Buyer's reason</p>
              <p className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-3 text-sm whitespace-pre-wrap">
                {detail.reason || "No reason given."}
              </p>
            </div>
            {!canEdit && detail.status === "pending" && (
              <p className="text-xs text-muted-foreground">
                You need orders edit access to approve or deny refund requests.
              </p>
            )}
          </div>
        ) : null}
      </DetailSheet>

      {/* Refund decision confirmation */}
      <ResponsiveConfirm
        open={Boolean(decision)}
        onOpenChange={(open) => {
          if (!open && !deciding) setDecision(null);
        }}
        title={decision?.action === "approve" ? "Approve this refund?" : "Deny this refund?"}
        description={
          decision
            ? decision.action === "approve"
              ? `${fmtMoney(decision.request.amount, decision.request.currency)} will be refunded to ${decision.request.buyerName} and their tickets cancelled. The buyer is notified. This cannot be undone.`
              : `The refund request from ${decision.request.buyerName} for ${fmtMoney(decision.request.amount, decision.request.currency)} will be denied and their order stays confirmed. The buyer is notified.`
            : undefined
        }
        confirmLabel={decision?.action === "approve" ? "Approve refund" : "Deny request"}
        busyLabel="Processing…"
        destructive={decision?.action === "deny"}
        busy={deciding}
        onConfirm={confirmRefundDecision}
      >
        {decision?.request.reason ? (
          <p className="text-xs text-muted-foreground border border-[#F6F6D6]/10 bg-black/20 rounded-lg p-3 max-h-[120px] overflow-y-auto overscroll-contain">
            “{decision.request.reason}”
          </p>
        ) : null}
      </ResponsiveConfirm>
    </div>
  );
}
