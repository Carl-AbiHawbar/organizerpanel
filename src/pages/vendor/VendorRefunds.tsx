import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Search, Download, RefreshCw, Undo2, CheckCircle2, XCircle, Hourglass, Percent } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { VendorPage, VendorStatCard } from "@/components/vendor/VendorUi";
import {
  fetchRefundRequests,
  decideRefund,
  fetchOrganizerEvents,
  type RefundRequest,
} from "@/services/organizerApi";

const refundStatusColors: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-500",
  approved: "bg-success/10 text-success",
  denied: "bg-destructive/10 text-destructive",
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

/** Compact "when was it last refreshed" label. Buckets so it never ticks like a clock. */
const fmtTimeAgo = (date: Date | null): string => {
  if (!date) return "";
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString();
};

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString() : "—");

type ViewFilter = "pending" | "history" | "all";

export default function VendorRefunds() {
  const { toast } = useToast();
  const { me, can } = useOrganizer();
  const canEdit = can("orders", "edit");

  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  // Bumps once a minute purely so the "Updated Xm ago" label stays fresh. Not a countdown.
  const [, setLabelTick] = useState(0);

  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [view, setView] = useState<ViewFilter>("pending");

  const [detail, setDetail] = useState<RefundRequest | null>(null);
  const [refundDecision, setRefundDecision] = useState<{
    id: string;
    action: "approve" | "deny";
    buyer: string;
    amount: number;
    reason?: string;
  } | null>(null);
  const [deciding, setDeciding] = useState(false);

  const loadRefunds = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const r = await fetchRefundRequests();
        setRefunds(r);
        setLastRefreshed(new Date());
      } catch (e) {
        toast({
          title: "Could not load refund requests",
          description: e instanceof Error ? e.message : undefined,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadRefunds(true);
    fetchOrganizerEvents()
      .then((ev) => setEvents(ev.map((e) => ({ id: e.id, title: e.title }))))
      .catch(() => {
        /* event filter is optional — the list still works without it */
      });
  }, [loadRefunds]);

  // Keep the "Updated Xm ago" label current without ticking like a clock.
  useEffect(() => {
    const id = window.setInterval(() => setLabelTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Stats always reflect the full dataset, never the active filters.
  const stats = useMemo(() => {
    const pending = refunds.filter((r) => r.status === "pending");
    const approved = refunds.filter((r) => r.status === "approved");
    const denied = refunds.filter((r) => r.status === "denied");
    const sum = (rows: RefundRequest[]) => rows.reduce((s, r) => s + r.amount, 0);
    const decided = approved.length + denied.length;
    return {
      pendingCount: pending.length,
      pendingAmount: sum(pending),
      approvedCount: approved.length,
      approvedAmount: sum(approved),
      deniedCount: denied.length,
      deniedAmount: sum(denied),
      approvalRate: decided ? Math.round((approved.length / decided) * 100) : null,
      decidedCount: decided,
    };
  }, [refunds]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refunds.filter((r) => {
      if (view === "pending" && r.status !== "pending") return false;
      if (view === "history" && r.status === "pending") return false;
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
  }, [refunds, view, eventFilter, searchQuery]);

  const exportCsv = () => {
    if (filtered.length === 0) {
      toast({ title: "Nothing to export", variant: "destructive" });
      return;
    }
    const header = [
      "id", "orderId", "event", "buyer", "email", "amount", "currency",
      "quantity", "ticketType", "reason", "status", "requestedAt", "decidedAt", "decidedBy",
    ];
    const rows = filtered.map((r) =>
      [
        r.id, r.orderId, r.eventTitle, r.buyerName, r.buyerEmail || "", r.amount, r.currency || "USD",
        r.quantity ?? "", r.ticketType || "", r.reason, r.status, r.createdAt, r.decidedAt || "", r.decidedBy || "",
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `refunds-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Export ready", description: `${filtered.length} refund requests exported` });
  };

  const confirmRefundDecision = async () => {
    if (!refundDecision) return;
    setDeciding(true);
    try {
      const res = await decideRefund(refundDecision.id, refundDecision.action);
      // Apply the decision locally right away — no full-page reload for one row.
      setRefunds((prev) =>
        prev.map((r) =>
          r.id === refundDecision.id
            ? {
                ...r,
                status: res.status,
                decidedAt: new Date().toISOString(),
                decidedBy: me?.user.displayName || me?.user.email || "You",
                orderStatus: refundDecision.action === "approve" ? "refunded" : "confirmed",
              }
            : r
        )
      );
      toast({
        title: refundDecision.action === "approve" ? "Refund approved" : "Refund denied",
        description:
          refundDecision.action === "approve"
            ? `$${refundDecision.amount.toLocaleString()} goes back to ${refundDecision.buyer}. They've been notified.`
            : `${refundDecision.buyer}'s request was declined. They've been notified.`,
      });
      setRefundDecision(null);
      setDetail(null);
    } catch (e) {
      toast({
        title: "Could not process refund decision",
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
      // The request may have been decided elsewhere — resync quietly.
      void loadRefunds();
    } finally {
      setDeciding(false);
    }
  };

  const decisionButtons = (r: RefundRequest, size: "sm" | "lg" = "sm") => (
    <>
      <Button
        size="sm"
        variant="outline"
        className={`${size === "lg" ? "h-10 flex-1" : ""} text-success border-success/30 hover:bg-success/10`}
        onClick={(e) => {
          e.stopPropagation();
          setRefundDecision({ id: r.id, action: "approve", buyer: r.buyerName, amount: r.amount, reason: r.reason });
        }}
      >
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        className={`${size === "lg" ? "h-10 flex-1" : ""} text-destructive border-destructive/30 hover:bg-destructive/10`}
        onClick={(e) => {
          e.stopPropagation();
          setRefundDecision({ id: r.id, action: "deny", buyer: r.buyerName, amount: r.amount, reason: r.reason });
        }}
      >
        Deny
      </Button>
    </>
  );

  const emptyMessage =
    view === "pending"
      ? "You're all caught up — no refund requests waiting on you."
      : view === "history"
        ? "No decided refund requests yet."
        : "No refund requests — buyers haven't asked for their money back.";

  return (
    <VendorPage
      className="p-4 sm:p-6 max-w-[1400px] mx-auto"
      title="Refunds"
      subtitle="Review buyer refund requests, approve or deny them, and keep a trail of every decision."
      actions={
        <>
          {lastRefreshed && (
            <span className="hidden sm:inline text-xs text-zinc-500 tabular-nums whitespace-nowrap">
              Updated {fmtTimeAgo(lastRefreshed)}
            </span>
          )}
          {/* Refresh — fires immediately, spinner only while the fetch is in flight */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadRefunds(true)}
            disabled={loading}
            className="bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-zinc-300 hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-zinc-300 hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
          >
            <Download className="h-4 w-4 mr-1" /> Export CSV
          </Button>
        </>
      }
    >
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <VendorStatCard
          label="Awaiting review"
          value={String(stats.pendingCount)}
          hint={stats.pendingCount ? `$${stats.pendingAmount.toLocaleString()} on hold` : "Nothing waiting"}
          icon={Hourglass}
          accent="rust"
        />
        <VendorStatCard
          label="Approved"
          value={String(stats.approvedCount)}
          hint={`$${stats.approvedAmount.toLocaleString()} returned`}
          icon={CheckCircle2}
          accent="green"
        />
        <VendorStatCard
          label="Denied"
          value={String(stats.deniedCount)}
          hint={`$${stats.deniedAmount.toLocaleString()} kept`}
          icon={XCircle}
          accent="cream"
        />
        <VendorStatCard
          label="Approval rate"
          value={stats.approvalRate == null ? "—" : `${stats.approvalRate}%`}
          hint={stats.decidedCount ? `of ${stats.decidedCount} decided` : "No decisions yet"}
          icon={Percent}
          accent="gold"
        />
      </div>

      {/* Filters */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => {
              if (value) setView(value as ViewFilter);
            }}
            className="bg-muted/50 rounded-lg p-1 self-start"
          >
            <ToggleGroupItem value="pending" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
              Needs review{stats.pendingCount ? ` (${stats.pendingCount})` : ""}
            </ToggleGroupItem>
            <ToggleGroupItem value="history" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
              History
            </ToggleGroupItem>
            <ToggleGroupItem value="all" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-[#13130D] data-[state=on]:shadow-sm">
              All
            </ToggleGroupItem>
          </ToggleGroup>

          <Select value={eventFilter} onValueChange={setEventFilter}>
            <SelectTrigger className="w-full sm:w-[220px]">
              <SelectValue placeholder="All events" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All events</SelectItem>
              {events.map((e) => (
                <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by buyer, email, order ID, event, or reason…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {/* Requests */}
      <div className="glass-card rounded-xl overflow-hidden">
        {/* Mobile cards */}
        <div className="md:hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading refund requests…</p>
          ) : filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
          ) : (
            <div className="divide-y divide-border/60">
              {filtered.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="w-full text-left p-4 space-y-2 active:bg-muted/30 transition-colors"
                  onClick={() => setDetail(r)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{r.buyerName}</p>
                      <p className="text-xs text-muted-foreground truncate">{r.eventTitle}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold tabular-nums">${r.amount.toLocaleString()}</p>
                      <Badge variant="secondary" className={refundStatusColors[r.status] || "bg-muted text-muted-foreground"}>
                        {statusLabel(r.status)}
                      </Badge>
                    </div>
                  </div>
                  {r.reason && <p className="text-xs text-muted-foreground line-clamp-2">“{r.reason}”</p>}
                  <p className="text-[11px] text-muted-foreground">
                    Requested {fmtDate(r.createdAt)}
                    {r.status !== "pending" && r.decidedAt ? ` · Decided ${fmtDate(r.decidedAt)}${r.decidedBy ? ` by ${r.decidedBy}` : ""}` : ""}
                  </p>
                  {canEdit && r.status === "pending" && (
                    <div className="flex gap-2 pt-1">{decisionButtons(r, "lg")}</div>
                  )}
                </button>
              ))}
            </div>
          )}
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
                <TableHead className="hidden sm:table-cell">Requested</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow className="border-border">
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Loading refund requests…
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow className="border-border">
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => (
                  <TableRow
                    key={r.id}
                    className="border-border cursor-pointer"
                    onClick={() => setDetail(r)}
                  >
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{r.buyerName}</p>
                        <p className="text-xs text-muted-foreground">{r.buyerEmail || ""}</p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">{r.eventTitle}</TableCell>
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
                    <TableCell className="font-semibold tabular-nums">${r.amount.toLocaleString()}</TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground max-w-[240px] truncate">
                      {r.reason || "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                      {fmtDate(r.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={refundStatusColors[r.status] || "bg-muted text-muted-foreground"}>
                        {statusLabel(r.status)}
                      </Badge>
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
                          <p className="text-xs text-muted-foreground">{fmtDate(r.decidedAt)}</p>
                          {r.decidedBy && <p className="text-[11px] text-muted-foreground/70">by {r.decidedBy}</p>}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Request detail */}
      <Dialog open={!!detail} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Undo2 className="h-4 w-4" /> Refund request
            </DialogTitle>
            <DialogDescription>
              {detail ? `${detail.buyerName} · ${detail.eventTitle}` : ""}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="font-semibold tabular-nums">${detail.amount.toLocaleString()} {detail.currency && detail.currency !== "USD" ? detail.currency : ""}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge variant="secondary" className={refundStatusColors[detail.status] || "bg-muted text-muted-foreground"}>
                    {statusLabel(detail.status)}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Order</p>
                  <p className="font-mono text-xs">{detail.orderId}</p>
                  {detail.quantity ? (
                    <p className="text-xs text-muted-foreground">{detail.quantity} × {detail.ticketType || "ticket"}</p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Buyer</p>
                  <p>{detail.buyerName}</p>
                  {detail.buyerEmail && <p className="text-xs text-muted-foreground">{detail.buyerEmail}</p>}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ordered</p>
                  <p>{fmtDate(detail.orderDate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Refund requested</p>
                  <p>{fmtDate(detail.createdAt)}</p>
                </div>
                {detail.status !== "pending" && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Decided</p>
                    <p>
                      {fmtDate(detail.decidedAt)}
                      {detail.decidedBy ? ` · by ${detail.decidedBy}` : ""}
                    </p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Buyer's reason</p>
                <p className="rounded-lg bg-muted/40 border border-border/60 p-3 text-sm whitespace-pre-wrap">
                  {detail.reason || "No reason given."}
                </p>
              </div>
            </div>
          )}
          {detail && canEdit && detail.status === "pending" && (
            <DialogFooter className="gap-2 sm:gap-2">
              {decisionButtons(detail, "lg")}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Refund decision confirmation */}
      <AlertDialog
        open={!!refundDecision}
        onOpenChange={(open) => {
          if (!open && !deciding) setRefundDecision(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {refundDecision?.action === "approve" ? "Approve this refund?" : "Deny this refund?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {refundDecision?.action === "approve"
                ? `$${refundDecision?.amount.toLocaleString()} will be refunded to ${refundDecision?.buyer} and their tickets cancelled. The buyer is notified. This cannot be undone.`
                : `The refund request from ${refundDecision?.buyer} for $${refundDecision?.amount.toLocaleString()} will be denied and their order stays confirmed. The buyer is notified.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {refundDecision?.reason && (
            <p className="text-xs text-muted-foreground border border-border/60 bg-muted/40 rounded-lg p-3 -mt-2 line-clamp-4">
              “{refundDecision.reason}”
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deciding}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deciding}
              onClick={(e) => {
                e.preventDefault();
                void confirmRefundDecision();
              }}
              className={refundDecision?.action === "deny" ? "bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]" : undefined}
            >
              {deciding ? "Processing…" : refundDecision?.action === "approve" ? "Approve refund" : "Deny request"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </VendorPage>
  );
}
