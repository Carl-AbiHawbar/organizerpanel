import { useMemo, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Wallet, Download, Plus, CheckCircle, XCircle, AlertCircle, Pencil, Trash2, Ban,
  Landmark, Smartphone, ArrowLeftRight, CreditCard, TrendingUp, Banknote, Clock, Megaphone, History,
  Loader2, Coins, HandCoins,
} from "lucide-react";
import { groupActions, RowActionsButton, LongPressMenu } from "@/components/vendor/RowActions";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import {
  PageHeader, StatCard, StatStrip, FilterChips, SearchInput, SortMenu,
  EmptyState, ErrorState, RefreshControl, StatusBadge, CollapsibleSection,
} from "@/components/vendor/VendorKit";
import { InstallmentsPanel } from "@/components/vendor/InstallmentsPanel";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { fmtMoney, fmtDate } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import {
  fetchOrganizerWallet,
  fetchWithdrawals,
  requestWithdrawal,
  updateWithdrawalStatus,
  fetchPayoutDestinations,
  createPayoutDestination,
  updatePayoutDestination,
  deletePayoutDestination,
  fetchInstallmentPlans,
  type Withdrawal,
  type PayoutDestination,
  type InstallmentPlan,
} from "@/services/organizerApi";

type DestKind = "bank" | "mobile" | "crypto" | "other";

interface DestTypeDef {
  value: string;
  icon: ComponentType<{ className?: string }>;
  kind: DestKind;
  detailsLabel: string;
  detailsPlaceholder: string;
  /** Always-on helper text under the details field. */
  hint?: string;
}

// USDT lives on many chains and they are NOT interchangeable — picking the wrong
// one loses the funds. Keep the most common networks the platform can pay out to.
const USDT_NETWORKS = [
  "TRC20 (Tron)",
  "ERC20 (Ethereum)",
  "BEP20 (BNB Chain)",
  "Solana (SPL)",
  "Polygon",
  "TON",
];

// How a crypto destination's network + address are joined into the single `details` string.
const CRYPTO_SEP = " · ";

const DESTINATION_TYPES: DestTypeDef[] = [
  {
    value: "Bank Transfer", icon: Landmark, kind: "bank",
    detailsLabel: "Account details",
    detailsPlaceholder: "IBAN / account no · Beneficiary · Bank",
    hint: "Include the IBAN or account number, the beneficiary name, and the bank.",
  },
  {
    value: "Wish Money", icon: Smartphone, kind: "mobile",
    detailsLabel: "Phone & name",
    detailsPlaceholder: "+961 71 123 456 · Full name",
  },
  {
    value: "OMT", icon: HandCoins, kind: "mobile",
    detailsLabel: "Receiver details",
    detailsPlaceholder: "Full name · +961 71 123 456",
  },
  {
    value: "Neo-to-Neo", icon: ArrowLeftRight, kind: "mobile",
    detailsLabel: "Neo account",
    detailsPlaceholder: "Neo phone / account · Full name",
  },
  {
    value: "USDT (Crypto)", icon: Coins, kind: "crypto",
    detailsLabel: "Wallet address",
    detailsPlaceholder: "Paste your USDT wallet address",
  },
  {
    value: "Other", icon: CreditCard, kind: "other",
    detailsLabel: "Details",
    detailsPlaceholder: "Account or wallet details",
  },
];

// Unknown/legacy types fall back to the last entry ("Other") so the UI never breaks.
const getDestDef = (type: string): DestTypeDef =>
  DESTINATION_TYPES.find((d) => d.value === type) ?? DESTINATION_TYPES[DESTINATION_TYPES.length - 1];

// Split a stored crypto `details` back into network + address for editing.
function parseCrypto(details: string): { network: string; address: string } {
  const idx = details.indexOf(CRYPTO_SEP);
  if (idx > -1) {
    const network = details.slice(0, idx);
    if (USDT_NETWORKS.includes(network)) {
      return { network, address: details.slice(idx + CRYPTO_SEP.length) };
    }
  }
  return { network: USDT_NETWORKS[0], address: details };
}

const HISTORY_STATUS_ORDER = ["pending", "approved", "paid", "rejected", "cancelled"];

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "amount-desc", label: "Highest amount" },
  { value: "amount-asc", label: "Lowest amount" },
];

function SkeletonRows({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-14 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
      ))}
    </div>
  );
}

/** Type-aware fields for the add/edit destination dialogs. Crypto gets a network
 *  picker + address with a hard "wrong network = lost funds" warning. */
function DestinationFields({
  typeValue, onType, network, onNetwork, details, onDetails, idPrefix,
}: {
  typeValue: string;
  onType: (v: string) => void;
  network: string;
  onNetwork: (v: string) => void;
  details: string;
  onDetails: (v: string) => void;
  idPrefix: string;
}) {
  const def = getDestDef(typeValue);
  const isCrypto = def.kind === "crypto";
  return (
    <div className="space-y-4 py-1">
      <div>
        <Label>Type</Label>
        <Select value={typeValue} onValueChange={onType}>
          <SelectTrigger className="mt-1 h-11 sm:h-10 w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DESTINATION_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                <span className="flex items-center gap-2">
                  <t.icon className="h-4 w-4 text-[#E8E8C4]/80" /> {t.value}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isCrypto && (
        <div>
          <Label>Network</Label>
          <Select value={network} onValueChange={onNetwork}>
            <SelectTrigger className="mt-1 h-11 sm:h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {USDT_NETWORKS.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <div>
        <Label htmlFor={`${idPrefix}-details`}>{def.detailsLabel}</Label>
        <Input
          id={`${idPrefix}-details`}
          placeholder={def.detailsPlaceholder}
          value={details}
          onChange={(e) => onDetails(e.target.value)}
          className={cn("mt-1 h-11 sm:h-10", isCrypto && "font-mono text-sm")}
        />
        {def.hint ? (
          <p className="text-xs text-muted-foreground mt-1.5">{def.hint}</p>
        ) : !details.trim() ? (
          <p className="text-xs text-muted-foreground mt-1.5">Enter the account or wallet details.</p>
        ) : null}
      </div>

      {isCrypto && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-300/90">
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          Double-check the network matches your wallet. USDT sent on the wrong network can’t be recovered.
        </p>
      )}
    </div>
  );
}

export default function VendorFinance() {
  const { toast } = useToast();
  const { can, me } = useOrganizer();
  const canEdit = can("finance", "edit");
  const isRoot = Boolean(me?.user.isRoot);

  // Wallet has a demo branch — primary fetch. Withdrawals/destinations are finance
  // subroutes with no demo branch — soft-fail so the page never breaks because of them.
  const wallet = useOrganizerData(() => fetchOrganizerWallet(), []);
  const withdrawals = useSoftData(() => fetchWithdrawals(), []);
  const destinations = useSoftData(() => fetchPayoutDestinations(), []);
  // Installment receivables — org-wide, gated by the orders module (soft-fail otherwise).
  // Keyed on the permission so it refetches once `me` (and thus `can`) loads after mount,
  // instead of being stuck on the empty placeholder it resolves to before permissions arrive.
  const canViewOrders = can("orders", "view");
  const installmentsQ = useSoftData(() => (canViewOrders ? fetchInstallmentPlans() : Promise.resolve([] as InstallmentPlan[])), [canViewOrders]);

  // Withdrawal form
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [selectedDest, setSelectedDest] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);

  // History controls
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historySearch, setHistorySearch] = useState("");
  const [historySort, setHistorySort] = useState("date-desc");

  // Per-row in-flight withdrawal action + cancel confirm
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Withdrawal | null>(null);
  // Root-only status change (approve / mark paid / reject) — confirmed before applying.
  const [statusTarget, setStatusTarget] = useState<{ w: Withdrawal; status: "approved" | "paid" | "rejected" } | null>(null);

  // Add destination dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addType, setAddType] = useState("Bank Transfer");
  const [addDetails, setAddDetails] = useState(""); // for crypto this holds the wallet address
  const [addNetwork, setAddNetwork] = useState(USDT_NETWORKS[0]);
  const [addSaving, setAddSaving] = useState(false);

  // Edit destination dialog
  const [editDest, setEditDest] = useState<PayoutDestination | null>(null);
  const [editType, setEditType] = useState("Bank Transfer");
  const [editDetails, setEditDetails] = useState("");
  const [editNetwork, setEditNetwork] = useState(USDT_NETWORKS[0]);
  const [editSaving, setEditSaving] = useState(false);

  // Delete destination confirm
  const [deleteDest, setDeleteDest] = useState<PayoutDestination | null>(null);
  const [deleting, setDeleting] = useState(false);

  const errToast = (e: unknown, fallback: string) => {
    toast({ title: e instanceof Error ? e.message : fallback, variant: "destructive" });
  };

  const availableBalance = wallet.data?.balance ?? 0;
  const destList = destinations.data ?? [];
  const allWithdrawals = withdrawals.data ?? [];

  const anyRefreshing = wallet.refreshing || withdrawals.refreshing || destinations.refreshing;
  const lastUpdated = useMemo(() => {
    const dates = [wallet.lastUpdated, withdrawals.lastUpdated, destinations.lastUpdated].filter(
      (d): d is Date => d != null
    );
    if (dates.length === 0) return null;
    return dates.sort((a, b) => b.getTime() - a.getTime())[0];
  }, [wallet.lastUpdated, withdrawals.lastUpdated, destinations.lastUpdated]);

  const refreshAll = () => {
    void wallet.refresh();
    void withdrawals.refresh();
    void destinations.refresh();
    void installmentsQ.refresh();
  };

  /* ───────── Stats ───────── */

  const pendingRows = useMemo(() => allWithdrawals.filter((w) => w.status === "pending"), [allWithdrawals]);
  const pendingSum = useMemo(() => pendingRows.reduce((s, w) => s + (Number(w.amount) || 0), 0), [pendingRows]);
  const prCommissionOwed = wallet.data?.prCommissionOwed ?? 0;

  // Installment receivables roll-up for the KPI strip + tracker section.
  const installmentStats = useMemo(() => {
    const rows = installmentsQ.data ?? [];
    let outstanding = 0, overdue = 0, active = 0;
    for (const p of rows) {
      if (p.status === "active") { active += 1; outstanding += p.remaining; }
      if (p.overdue) overdue += 1;
    }
    return { outstanding, overdue, active, count: rows.length };
  }, [installmentsQ.data]);
  const prSales = wallet.data?.prSales ?? 0;

  /* ───────── Withdrawal form validation (inline, no error toasts) ───────── */

  const amountNum = Number(withdrawAmount);
  const hasAmount = withdrawAmount.trim() !== "";
  const amountPositive = hasAmount && Number.isFinite(amountNum) && amountNum > 0;
  const amountWithinBalance = amountNum <= availableBalance;
  const selectedDestObj = destList.find((d) => d.id === selectedDest);
  const amountError = !hasAmount
    ? null
    : !amountPositive
      ? "Enter an amount above zero."
      : !amountWithinBalance
        ? `That's more than your available balance (${fmtMoney(availableBalance)}).`
        : null;
  const formValid = amountPositive && amountWithinBalance && Boolean(selectedDestObj);

  const handleWithdraw = async () => {
    const dest = selectedDestObj;
    if (!formValid || !dest) return;
    setSubmitting(true);
    try {
      await requestWithdrawal({
        amount: amountNum,
        destination: `${dest.type} — ${dest.details}`,
        destinationId: dest.id,
        phone: phone || undefined,
        note: note || undefined,
      });
      toast({ title: "Withdrawal requested", description: `${fmtMoney(amountNum)} to ${dest.type} — ${dest.details}` });
      setConfirmWithdrawOpen(false);
      setWithdrawAmount("");
      setSelectedDest("");
      setPhone("");
      setNote("");
      void withdrawals.refresh();
      void wallet.refresh();
    } catch (e) {
      errToast(e, "Could not request withdrawal");
    } finally {
      setSubmitting(false);
    }
  };

  /* ───────── Statement / exports ───────── */

  const handleDownloadStatement = () => {
    const rows: unknown[][] = [
      ["Finance Statement"],
      ["Generated", new Date().toISOString()],
      ["Available Balance", availableBalance],
      ["Gross Revenue (all time)", wallet.data?.grossRevenue ?? 0],
      ["Net Revenue (all time)", wallet.data?.netRevenue ?? 0],
      [],
      ["ID", "Amount", "Destination", "Phone", "Note", "Status", "Date"],
      ...allWithdrawals.map((w) => [w.id, w.amount, w.destination, w.phone, w.note, w.status, w.date]),
    ];
    downloadXlsx(`finance-statement-${new Date().toISOString().slice(0, 10)}`, rows, "Statement");
    toast({ title: "Statement downloaded" });
  };

  /* ───────── Destinations CRUD ───────── */

  // Crypto stores network + address inside the single `details` string.
  const composeDetails = (type: string, details: string, network: string) =>
    getDestDef(type).kind === "crypto" ? `${network}${CRYPTO_SEP}${details.trim()}` : details.trim();

  const handleAddDestination = async () => {
    if (!addDetails.trim()) return;
    setAddSaving(true);
    try {
      await createPayoutDestination({ type: addType, details: composeDetails(addType, addDetails, addNetwork) });
      toast({ title: "Destination added" });
      setAddOpen(false);
      setAddType("Bank Transfer");
      setAddDetails("");
      setAddNetwork(USDT_NETWORKS[0]);
      void destinations.refresh();
    } catch (e) {
      errToast(e, "Could not add destination");
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (d: PayoutDestination) => {
    const def = getDestDef(d.type);
    setEditDest(d);
    setEditType(def.value);
    if (def.kind === "crypto") {
      const { network, address } = parseCrypto(d.details);
      setEditNetwork(network);
      setEditDetails(address);
    } else {
      setEditNetwork(USDT_NETWORKS[0]);
      setEditDetails(d.details);
    }
  };

  const handleEditDestination = async () => {
    if (!editDest || !editDetails.trim()) return;
    setEditSaving(true);
    try {
      await updatePayoutDestination(editDest.id, {
        type: editType,
        details: composeDetails(editType, editDetails, editNetwork),
      });
      toast({ title: "Destination updated" });
      setEditDest(null);
      void destinations.refresh();
    } catch (e) {
      errToast(e, "Could not update destination");
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteDestination = async () => {
    if (!deleteDest) return;
    setDeleting(true);
    try {
      await deletePayoutDestination(deleteDest.id);
      toast({ title: "Destination deleted" });
      if (selectedDest === deleteDest.id) setSelectedDest("");
      setDeleteDest(null);
      void destinations.refresh();
    } catch (e) {
      errToast(e, "Could not delete destination");
    } finally {
      setDeleting(false);
    }
  };

  /* ───────── Withdrawal status changes ───────── */

  // Cancelling a pending request releases the reserved amount back into the balance;
  // the owner (root) can also approve / mark paid / reject from here.
  const handleWithdrawalStatus = async (w: Withdrawal, status: "cancelled" | "approved" | "paid" | "rejected") => {
    setRowBusyId(w.id);
    try {
      await updateWithdrawalStatus(w.id, status);
      toast({
        title:
          status === "cancelled" ? "Withdrawal cancelled — balance released"
          : status === "paid" ? "Withdrawal marked as paid"
          : status === "approved" ? "Withdrawal approved"
          : "Withdrawal rejected",
        description: `${w.id} · ${fmtMoney(w.amount)}`,
      });
      void withdrawals.refresh();
      void wallet.refresh();
    } catch (e) {
      errToast(e, "Could not update withdrawal");
    } finally {
      setRowBusyId(null);
    }
  };

  /* ───────── History filtering / sorting ───────── */

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const w of allWithdrawals) counts[w.status] = (counts[w.status] ?? 0) + 1;
    return counts;
  }, [allWithdrawals]);

  const historyChips = useMemo(
    () => [
      { value: "all", label: "All", count: allWithdrawals.length },
      ...HISTORY_STATUS_ORDER.filter((s) => (statusCounts[s] ?? 0) > 0).map((s) => ({
        value: s,
        label: s.charAt(0).toUpperCase() + s.slice(1),
        count: statusCounts[s],
      })),
    ],
    [allWithdrawals.length, statusCounts]
  );

  const filteredHistory = useMemo(() => {
    let rows = allWithdrawals;
    if (historyStatus !== "all") rows = rows.filter((w) => w.status === historyStatus);
    const q = historySearch.trim().toLowerCase();
    if (q) {
      rows = rows.filter((w) =>
        [w.id, w.destination, w.note, w.phone].some((v) => String(v ?? "").toLowerCase().includes(q))
      );
    }
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (historySort) {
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
  }, [allWithdrawals, historyStatus, historySearch, historySort]);

  const historyFiltered = historyStatus !== "all" || historySearch.trim() !== "";

  const handleExportHistory = () => {
    const rows: unknown[][] = [
      ["ID", "Amount", "Destination", "Phone", "Note", "Status", "Date"],
      ...filteredHistory.map((w) => [w.id, w.amount, w.destination, w.phone, w.note, w.status, w.date]),
    ];
    downloadXlsx(`withdrawals-${new Date().toISOString().slice(0, 10)}`, rows, "Withdrawals");
    toast({ title: `Exported ${filteredHistory.length} withdrawal${filteredHistory.length === 1 ? "" : "s"}` });
  };

  const clearHistoryFilters = () => {
    setHistoryStatus("all");
    setHistorySearch("");
  };

  /* ───────── Row actions ───────── */

  const destActions = (d: PayoutDestination) => groupActions([
    [ { key: "edit", label: "Edit", icon: Pencil, onSelect: () => openEdit(d) } ],
    [ { key: "delete", label: "Delete", icon: Trash2, destructive: true, onSelect: () => setDeleteDest(d) } ],
  ]);

  // Process-only set: mirrors the mobile ⋮ (shown only when canProcess).
  const withdrawalProcessActions = (w: Withdrawal) => groupActions([
    [
      w.status === "pending" && { key: "approve", label: "Approve", icon: AlertCircle, onSelect: () => setStatusTarget({ w, status: "approved" }) },
      { key: "paid", label: "Mark as paid", icon: CheckCircle, onSelect: () => setStatusTarget({ w, status: "paid" }) },
      { key: "reject", label: "Reject", icon: XCircle, onSelect: () => setStatusTarget({ w, status: "rejected" }) },
    ],
  ]);

  // Full set: mirrors the desktop ⋮ (process actions + Cancel request).
  const withdrawalActions = (w: Withdrawal) => {
    const canCancel = canEdit && w.status === "pending";
    const canProcess = isRoot && ["pending", "approved"].includes(w.status);
    return groupActions([
      [
        canProcess && w.status === "pending" && { key: "approve", label: "Approve", icon: AlertCircle, onSelect: () => setStatusTarget({ w, status: "approved" }) },
        canProcess && { key: "paid", label: "Mark as paid", icon: CheckCircle, onSelect: () => setStatusTarget({ w, status: "paid" }) },
        canProcess && { key: "reject", label: "Reject", icon: XCircle, onSelect: () => setStatusTarget({ w, status: "rejected" }) },
      ],
      [ canCancel && { key: "cancel", label: "Cancel request", icon: Ban, destructive: true, onSelect: () => setCancelTarget(w) } ],
    ]);
  };

  /* ───────── Render ───────── */

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Finance"
        subtitle="Wallet, withdrawals, and payout destinations"
        actions={
          <>
            <RefreshControl refreshing={anyRefreshing} onRefresh={refreshAll} lastUpdated={lastUpdated} />
            <Button variant="outline" onClick={handleDownloadStatement} className="h-9 shrink-0" aria-label="Download statement">
              <Download className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Download Statement</span>
            </Button>
          </>
        }
      />

      {/* KPI strip */}
      {wallet.error && !wallet.data ? (
        <div className="glass-card rounded-xl">
          <ErrorState message={wallet.error} onRetry={() => void wallet.refresh()} />
        </div>
      ) : (
        <div className={cn("space-y-2 transition-opacity", wallet.refreshing && "opacity-60")}>
          <StatStrip>
            <StatCard label="Available balance" value={fmtMoney(availableBalance)} hint="Withdrawable now" icon={Wallet} loading={wallet.loading} />
            <StatCard label="Gross (all time)" value={fmtMoney(wallet.data?.grossRevenue ?? 0)} hint="Before fees" icon={TrendingUp} loading={wallet.loading} />
            <StatCard label="Net (all time)" value={fmtMoney(wallet.data?.netRevenue ?? 0)} hint="After fees" icon={Banknote} loading={wallet.loading} />
            <StatCard
              label="Pending withdrawals"
              value={withdrawals.data ? fmtMoney(pendingSum) : "—"}
              hint={
                withdrawals.data
                  ? `${pendingRows.length} request${pendingRows.length === 1 ? "" : "s"} awaiting review`
                  : "Unavailable right now"
              }
              icon={Clock}
              loading={withdrawals.loading}
            />
            {prCommissionOwed > 0 && (
              <StatCard
                label="PR commission owed"
                value={fmtMoney(prCommissionOwed)}
                hint="Settle with promoters →"
                icon={Megaphone}
                loading={wallet.loading}
                to="/vendor/pr"
              />
            )}
            {installmentStats.count > 0 && (
              <StatCard
                label="Outstanding installments"
                value={fmtMoney(installmentStats.outstanding)}
                hint={`${installmentStats.active} active${installmentStats.overdue > 0 ? ` · ${installmentStats.overdue} overdue` : ""}`}
                icon={HandCoins}
                loading={installmentsQ.loading}
              />
            )}
          </StatStrip>
          {(prSales > 0 || prCommissionOwed > 0) && !wallet.loading && (
            <p className="text-[11px] text-muted-foreground px-1">
              PR sales (off-platform): <span className="tabular-nums text-[#C9C9A4]">{fmtMoney(prSales)}</span> — PR tickets
              are sold hand-to-hand, outside the public checkout. Settle commission with your promoters directly.
            </p>
          )}
        </div>
      )}

      {/* Installment receivables — collapsed unless something is overdue (don't overwhelm) */}
      {can("orders", "view") && installmentStats.count > 0 && (
        <CollapsibleSection
          title={<span className="flex items-center gap-2">Installments <span className="text-xs text-muted-foreground tabular-nums">{installmentStats.count}</span></span>}
          badge={installmentStats.overdue > 0 ? (
            <span className="rounded-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 px-2 py-0.5 text-[10px] font-medium">{installmentStats.overdue} overdue</span>
          ) : undefined}
          storageKey="finance-installments"
          defaultOpen={installmentStats.overdue > 0}
        >
          <InstallmentsPanel canEdit={can("orders", "edit")} heading={false} onMutated={() => void installmentsQ.refresh()} />
        </CollapsibleSection>
      )}

      {/* Withdraw */}
      <div className="glass-card rounded-xl p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold">Request Withdrawal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="withdraw-amount">Amount ($)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="withdraw-amount"
                type="number"
                min={0}
                max={availableBalance}
                placeholder="0.00"
                inputMode="decimal"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className={cn("h-11 sm:h-10", amountError && "border-[#AA2C1F]/60 focus-visible:ring-[#AA2C1F]/40")}
                aria-invalid={Boolean(amountError)}
              />
              <Button
                variant="outline"
                className="h-11 sm:h-10 shrink-0"
                onClick={() => setWithdrawAmount(availableBalance.toString())}
                disabled={wallet.loading}
              >
                Max
              </Button>
            </div>
            {amountError ? (
              <p className="text-xs text-[#AA2C1F] mt-1.5">{amountError}</p>
            ) : (
              <p className="text-xs text-muted-foreground mt-1.5">Up to {fmtMoney(availableBalance)}</p>
            )}
          </div>
          <div>
            <Label>Payout Destination</Label>
            <Select value={selectedDest} onValueChange={setSelectedDest}>
              <SelectTrigger className="mt-1 h-11 sm:h-10 w-full"><SelectValue placeholder="Select destination" /></SelectTrigger>
              <SelectContent>
                {destList.length === 0 && (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    {destinations.data ? "No payout destinations — add one below" : "Destinations unavailable right now"}
                  </div>
                )}
                {destList.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.type} — {d.details}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {destinations.data && destList.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1.5">Add a payout destination below first.</p>
            )}
          </div>
          <div>
            <Label htmlFor="withdraw-phone">Phone</Label>
            <Input id="withdraw-phone" placeholder="+1 555-0100" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
          <div>
            <Label htmlFor="withdraw-note">Note (optional)</Label>
            <Input id="withdraw-note" placeholder="Add a note..." value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 h-11 sm:h-10" />
          </div>
        </div>
        <div className="space-y-2">
          <Button
            className="h-11 sm:h-10 bg-primary hover:bg-primary/90 w-full sm:w-auto"
            onClick={() => setConfirmWithdrawOpen(true)}
            disabled={submitting || !canEdit || !formValid}
          >
            {submitting ? "Requesting…" : "Request Withdrawal"}
          </Button>
          {!canEdit ? (
            <p className="text-xs text-muted-foreground">You need finance edit access to request withdrawals.</p>
          ) : !formValid && !submitting ? (
            <p className="text-xs text-muted-foreground">Enter a valid amount and choose a destination to continue.</p>
          ) : null}
        </div>
      </div>

      {/* Payout Destinations */}
      <div className="glass-card rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Payout Destinations</h2>
          {canEdit && (
            <Button variant="outline" size="sm" className="h-9" onClick={() => setAddOpen(true)}>
              <Plus className="h-3 w-3 mr-1" /> Add Destination
            </Button>
          )}
        </div>
        {destinations.loading ? (
          <SkeletonRows count={2} />
        ) : !destinations.data ? (
          <EmptyState
            icon={CreditCard}
            title="Couldn't load payout destinations"
            hint="They may be temporarily unavailable. Try refreshing."
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={() => void destinations.refresh()}>
                Retry
              </Button>
            }
          />
        ) : destList.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payout destinations yet"
            hint="Add a bank account or wallet so withdrawals know where to go."
            action={
              canEdit ? (
                <Button variant="outline" className="h-11 sm:h-10" onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4 mr-1.5" /> Add Destination
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={cn("space-y-2 transition-opacity", destinations.refreshing && "opacity-60")}>
            {destList.map((d) => {
              const TypeIcon = getDestDef(d.type).icon;
              return (
                <LongPressMenu key={d.id} items={destActions(d)} enabled={canEdit}>
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-lg bg-accent/10 shrink-0">
                        <TypeIcon className="h-4 w-4 text-[#E8E8C4]/90" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{d.type}</p>
                        <p className="text-xs text-muted-foreground truncate">{d.details}</p>
                      </div>
                    </div>
                    {canEdit && (
                      <RowActionsButton items={destActions(d)} label={`Actions for ${d.type}`} />
                    )}
                  </div>
                </LongPressMenu>
              );
            })}
          </div>
        )}
      </div>

      {/* Withdrawal History */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Withdrawal History</h2>
            {allWithdrawals.length > 0 && (
              <Button variant="outline" size="sm" className="h-9 shrink-0" onClick={handleExportHistory} aria-label={`Export ${filteredHistory.length} withdrawals`}>
                <Download className="h-3.5 w-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Export ({filteredHistory.length})</span>
                <span className="sm:hidden ml-1">({filteredHistory.length})</span>
              </Button>
            )}
          </div>
          {(allWithdrawals.length > 0 || historyFiltered) && (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <SearchInput
                  value={historySearch}
                  onChange={setHistorySearch}
                  placeholder="Search ID, destination, note…"
                  className="flex-1"
                />
                <SortMenu value={historySort} onChange={setHistorySort} options={SORT_OPTIONS} className="w-full sm:w-auto" />
              </div>
              <FilterChips value={historyStatus} onChange={setHistoryStatus} options={historyChips} aria-label="Filter withdrawals by status" />
              {historyFiltered && (
                <p className="text-xs text-muted-foreground">
                  Showing {filteredHistory.length} of {allWithdrawals.length} withdrawals
                </p>
              )}
            </>
          )}
        </div>

        {withdrawals.loading ? (
          <SkeletonRows count={4} className="p-4" />
        ) : !withdrawals.data ? (
          <EmptyState
            icon={History}
            title="Couldn't load withdrawal history"
            hint="It may be temporarily unavailable. Try refreshing."
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={() => void withdrawals.refresh()}>
                Retry
              </Button>
            }
          />
        ) : allWithdrawals.length === 0 ? (
          <EmptyState
            icon={History}
            title="No withdrawals yet"
            hint="Requested withdrawals and their statuses will show up here."
          />
        ) : filteredHistory.length === 0 ? (
          <EmptyState
            icon={History}
            title="No withdrawals match"
            hint="Try a different status or clear your search."
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={clearHistoryFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className={cn("transition-opacity", withdrawals.refreshing && "opacity-60")}>
            {/* Mobile cards */}
            <div className="md:hidden">
              <div className="divide-y divide-border/60">
                {filteredHistory.map((w) => {
                  const canCancel = canEdit && w.status === "pending";
                  const canProcess = isRoot && ["pending", "approved"].includes(w.status);
                  const busy = rowBusyId === w.id;
                  return (
                    <LongPressMenu key={w.id} items={withdrawalActions(w)} enabled={canCancel || canProcess}>
                    <div className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold tabular-nums">{fmtMoney(w.amount)}</p>
                          <p className="text-xs text-muted-foreground truncate">{w.destination}</p>
                        </div>
                        <StatusBadge status={w.status} className="shrink-0" />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground min-w-0 truncate">
                          <span className="font-mono">{w.id}</span> · {fmtDate(w.date)}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          {canCancel && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-11 text-xs"
                              disabled={busy}
                              onClick={() => setCancelTarget(w)}
                            >
                              {busy ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Ban className="h-3.5 w-3.5 mr-1" />} Cancel
                            </Button>
                          )}
                          {canProcess && (
                            <RowActionsButton items={withdrawalProcessActions(w)} busy={busy} label={`Actions for ${w.id}`} />
                          )}
                        </div>
                      </div>
                      {w.note ? <p className="text-xs text-muted-foreground/80 italic truncate">{w.note}</p> : null}
                    </div>
                    </LongPressMenu>
                  );
                })}
              </div>
            </div>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead>ID</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Destination</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    {canEdit && <TableHead className="w-10 text-right"></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map((w) => {
                    const canCancel = w.status === "pending";
                    const canProcess = isRoot && ["pending", "approved"].includes(w.status);
                    const busy = rowBusyId === w.id;
                    return (
                      <TableRow key={w.id} className="border-border">
                        <TableCell className="font-mono text-xs">{w.id}</TableCell>
                        <TableCell className="font-semibold tabular-nums">{fmtMoney(w.amount)}</TableCell>
                        <TableCell className="text-sm">{w.destination}</TableCell>
                        <TableCell className="text-sm text-muted-foreground" title={w.date}>{fmtDate(w.date)}</TableCell>
                        <TableCell><StatusBadge status={w.status} /></TableCell>
                        {canEdit && (
                          <TableCell className="text-right">
                            {(canCancel || canProcess) ? (
                              <RowActionsButton items={withdrawalActions(w)} busy={busy} label={`Actions for ${w.id}`} />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Confirm withdrawal request */}
      <ResponsiveConfirm
        open={confirmWithdrawOpen}
        onOpenChange={(open) => { if (!submitting) setConfirmWithdrawOpen(open); }}
        title="Request this withdrawal?"
        description={
          selectedDestObj
            ? `${fmtMoney(amountNum)} to ${selectedDestObj.type} — ${selectedDestObj.details}`
            : undefined
        }
        confirmLabel="Request withdrawal"
        busyLabel="Requesting…"
        busy={submitting}
        onConfirm={handleWithdraw}
      >
        <div className="text-sm text-muted-foreground space-y-1 py-1">
          {phone ? <p>Contact phone: {phone}</p> : null}
          {note ? <p>Note: {note}</p> : null}
          <p>The amount is reserved from your available balance until it's processed.</p>
        </div>
      </ResponsiveConfirm>

      {/* Cancel withdrawal confirm */}
      <ResponsiveConfirm
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => { if (!open && rowBusyId !== cancelTarget?.id) setCancelTarget(null); }}
        title="Cancel this withdrawal request?"
        description={
          cancelTarget
            ? `${fmtMoney(cancelTarget.amount)} to ${cancelTarget.destination} — the reserved amount returns to your available balance.`
            : undefined
        }
        confirmLabel="Cancel withdrawal"
        busyLabel="Cancelling…"
        cancelLabel="Keep request"
        destructive
        busy={Boolean(cancelTarget) && rowBusyId === cancelTarget?.id}
        onConfirm={async () => {
          if (!cancelTarget) return;
          await handleWithdrawalStatus(cancelTarget, "cancelled");
          setCancelTarget(null);
        }}
      />

      {/* Approve / mark paid / reject confirm (root only) */}
      <ResponsiveConfirm
        open={Boolean(statusTarget)}
        onOpenChange={(open) => { if (!open && rowBusyId !== statusTarget?.w.id) setStatusTarget(null); }}
        title={
          statusTarget?.status === "approved" ? "Approve this withdrawal?"
          : statusTarget?.status === "paid" ? "Mark this withdrawal as paid?"
          : "Reject this withdrawal?"
        }
        description={
          statusTarget
            ? statusTarget.status === "paid"
              ? `${fmtMoney(statusTarget.w.amount)} to ${statusTarget.w.destination} will be marked as paid out.`
              : statusTarget.status === "rejected"
                ? `${fmtMoney(statusTarget.w.amount)} to ${statusTarget.w.destination} will be rejected and the reserved amount returned to the balance.`
                : `${fmtMoney(statusTarget.w.amount)} to ${statusTarget.w.destination} will be approved for payout.`
            : undefined
        }
        confirmLabel={
          statusTarget?.status === "approved" ? "Approve"
          : statusTarget?.status === "paid" ? "Mark as paid"
          : "Reject"
        }
        busyLabel="Updating…"
        destructive={statusTarget?.status === "rejected"}
        busy={Boolean(statusTarget) && rowBusyId === statusTarget?.w.id}
        onConfirm={async () => {
          if (!statusTarget) return;
          await handleWithdrawalStatus(statusTarget.w, statusTarget.status);
          setStatusTarget(null);
        }}
      />

      {/* Add destination dialog */}
      <ResponsiveModal
        open={addOpen}
        onOpenChange={(open) => { if (!addSaving) setAddOpen(open); }}
        title="Add Payout Destination"
        description="Where should we send your withdrawals?"
        dismissible={!addSaving}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setAddOpen(false)} disabled={addSaving}>Cancel</Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={() => void handleAddDestination()} disabled={addSaving || !addDetails.trim()}>
              {addSaving ? "Adding…" : "Add Destination"}
            </Button>
          </>
        }
      >
        <DestinationFields
          typeValue={addType}
          onType={setAddType}
          network={addNetwork}
          onNetwork={setAddNetwork}
          details={addDetails}
          onDetails={setAddDetails}
          idPrefix="add-dest"
        />
      </ResponsiveModal>

      {/* Edit destination dialog */}
      <ResponsiveModal
        open={Boolean(editDest)}
        onOpenChange={(open) => { if (!editSaving && !open) setEditDest(null); }}
        title="Edit Payout Destination"
        description="Update the type or details of this destination."
        dismissible={!editSaving}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setEditDest(null)} disabled={editSaving}>Cancel</Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={() => void handleEditDestination()} disabled={editSaving || !editDetails.trim()}>
              {editSaving ? "Saving…" : "Save Changes"}
            </Button>
          </>
        }
      >
        <DestinationFields
          typeValue={editType}
          onType={setEditType}
          network={editNetwork}
          onNetwork={setEditNetwork}
          details={editDetails}
          onDetails={setEditDetails}
          idPrefix="edit-dest"
        />
      </ResponsiveModal>

      {/* Delete destination confirm */}
      <ResponsiveConfirm
        open={Boolean(deleteDest)}
        onOpenChange={(open) => { if (!deleting && !open) setDeleteDest(null); }}
        title="Delete this payout destination?"
        description={`${deleteDest ? `${deleteDest.type} — ${deleteDest.details}` : ""} will be removed. This cannot be undone.`}
        confirmLabel="Delete"
        busyLabel="Deleting…"
        destructive
        busy={deleting}
        onConfirm={handleDeleteDestination}
      />
    </div>
  );
}
