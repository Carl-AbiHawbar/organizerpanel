import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Copy, Loader2, MessageSquare, Ticket } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOrganizerData } from "@/hooks/useOrganizerData";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { buildPrEventUrl } from "@/lib/prUrl";
import {
  fetchPrPortalDashboard,
  claimPrSale,
  type PrAllocation,
  type PrSale,
} from "@/services/organizerApi";
import { Bar, EmptyState, ErrorState, RefreshControl, StatusBadge } from "@/components/vendor/VendorKit";
import { ResponsiveModal } from "@/components/vendor/ResponsiveModal";

export default function VendorPrPortal() {
  const { toast } = useToast();
  const { t } = useLanguage();
  const state = useOrganizerData(() => fetchPrPortalDashboard(), []);
  const [claimTarget, setClaimTarget] = useState<PrAllocation | null>(null);
  const [claimQty, setClaimQty] = useState("1");
  const [claimNote, setClaimNote] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);

  const data = state.data;
  const allocations = useMemo(() => data?.allocations ?? [], [data]);
  const sales = useMemo(() => data?.sales ?? [], [data]);

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast({ title: t("kit.copied") }),
      () => toast({ title: t("kit.copyFailed"), variant: "destructive" })
    );
  };

  const openClaim = (a: PrAllocation) => {
    setClaimTarget(a);
    setClaimQty("1");
    setClaimNote("");
  };

  const submitClaim = async () => {
    if (!claimTarget) return;
    const qty = Math.floor(Number(claimQty));
    if (!Number.isFinite(qty) || qty < 1) {
      toast({ title: t("prPortal.enterValidQty"), variant: "destructive" });
      return;
    }
    setClaimBusy(true);
    try {
      await claimPrSale({
        allocationId: claimTarget.id,
        qty,
        note: claimNote.trim() || undefined,
      });
      toast({ title: t("prPortal.saleSubmitted"), description: t("prPortal.waitingConfirmation") });
      setClaimTarget(null);
      await state.refresh();
    } catch (e) {
      toast({
        title: t("prPortal.recordSaleFailed"),
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
    } finally {
      setClaimBusy(false);
    }
  };

  const refresh = useCallback(() => void state.refresh(), [state.refresh]);

  if (state.error) {
    return <ErrorState message={state.error} onRetry={refresh} />;
  }

  if (state.loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-tzc-9c9c78" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{data?.account.name ?? t("prPortal.yourAllocations")}</h1>
        <p className="text-sm text-tzc-9c9c78 mt-1">
          {t("prPortal.subtitle")}
        </p>
        <div className="mt-2 flex justify-end">
          <RefreshControl refreshing={state.refreshing} onRefresh={refresh} lastUpdated={state.lastUpdated} />
        </div>
      </div>

      {allocations.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={t("prPortal.emptyTitle")}
          hint={t("prPortal.emptyHint")}
        />
      ) : (
        <div className="space-y-3">
          {allocations.map((a) => {
            const shareUrl =
              a.shareUrl ?? buildPrEventUrl(a.eventId, a.accountId, a.accountName, a.linkCode);
            return (
              <div
                key={a.id}
                className="rounded-xl border border-tzc-f6f6d6/10 bg-tzc-f6f6d6/5 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{a.eventTitle}</p>
                    <p className="text-sm text-tzc-9c9c78">
                      {t("prPortal.priceCommLine", { type: a.ticketTypeName, price: fmtMoney(a.unitPrice), commission: a.commission })}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="flex items-center gap-2">
                  <Bar value={a.sold} max={a.qty} className="flex-1" />
                  <span className="text-xs tabular-nums text-tzc-9c9c78">
                    {t("prPortal.soldLeftLine", { sold: a.sold, qty: a.qty, remaining: a.remaining })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9"
                    onClick={() => copy(shareUrl)}
                  >
                    <Copy className="h-3.5 w-3.5 mr-1.5" /> {t("prPortal.copyEventLink")}
                  </Button>
                  {a.status === "active" && a.remaining > 0 && (
                    <Button size="sm" className="h-9 bg-primary" onClick={() => openClaim(a)}>
                      <MessageSquare className="h-3.5 w-3.5 mr-1.5" /> {t("prPortal.recordSale")}
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-tzc-6e6e54 break-all" title={shareUrl}>{shareUrl}</p>
              </div>
            );
          })}
        </div>
      )}

      {sales.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-tzc-c9c9a4">{t("prPortal.yourSales")}</h2>
          <div className="space-y-2">
            {sales.slice(0, 20).map((s: PrSale) => (
              <div
                key={s.id}
                className="rounded-lg border border-tzc-f6f6d6/10 bg-black/25 px-3 py-2 text-sm flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="break-words">{s.eventTitle} · {s.ticketTypeName}</p>
                  <p className="text-xs text-tzc-9c9c78">
                    {t(s.qty === 1 ? "prPortal.ticketCountOne" : "prPortal.ticketCountOther", { n: fmtNumber(s.qty) })}
                    {s.note ? ` · ${s.note}` : ""}
                    {s.source === "link" ? t("prPortal.onlineSuffix") : ""}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0 text-[10px] capitalize">{s.status}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      <ResponsiveModal
        open={!!claimTarget}
        onOpenChange={(o) => !o && !claimBusy && setClaimTarget(null)}
        dismissible={!claimBusy}
        title={t("prPortal.recordSaleTitle")}
        description={claimTarget ? `${claimTarget.eventTitle} · ${claimTarget.ticketTypeName}` : ""}
        footer={
          <>
            <Button variant="outline" disabled={claimBusy} onClick={() => setClaimTarget(null)}>{t("kit.cancel")}</Button>
            <Button className="bg-primary" disabled={claimBusy} onClick={() => void submitClaim()}>
              {claimBusy ? t("prPortal.submitting") : t("prPortal.submitForConfirmation")}
            </Button>
          </>
        }
      >
        {claimTarget && (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>{t("prPortal.ticketsSoldLabel")}</Label>
              <Input
                inputMode="numeric"
                value={claimQty}
                onChange={(e) => setClaimQty(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">{t("prPortal.upToRemaining", { n: claimTarget.remaining })}</p>
            </div>
            <div className="space-y-2">
              <Label>{t("prPortal.noteOptionalLabel")}</Label>
              <Textarea
                placeholder={t("prPortal.notePlaceholder")}
                value={claimNote}
                onChange={(e) => setClaimNote(e.target.value)}
                rows={3}
              />
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
