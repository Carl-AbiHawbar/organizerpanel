import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Percent, Trash2, Ticket, Tag, ListOrdered, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerEventsList } from "@/contexts/EventsContext";
import { useVendorScope } from "@/contexts/VendorScopeContext";
import {
  PageHeader, StatCard, StatStrip, SearchInput, EmptyState, ErrorState, RefreshControl,
  StatusBadge, CopyButton, EventFilterSelect,
} from "@/components/vendor/VendorKit";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { fmtMoney, fmtNumber, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  fetchOrganizerCoupons,
  createOrganizerCoupon,
  patchOrganizerCoupon,
  deleteOrganizerCoupon,
  fetchOrganizerEvent,
  fetchOrganizerCouponRedemptions,
  type OrganizerCoupon,
  type EventTicketTypeStat,
  type OrganizerCouponRedemption,
} from "@/services/organizerApi";

function discountLabel(c: OrganizerCoupon) {
  return c.discountType === "fixed" ? fmtMoney(c.discountValue) : `${c.discountValue}%`;
}

function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2 p-4" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-[4.5rem] rounded-xl bg-tzc-f6f6d6/5 tz-shimmer" />
      ))}
    </div>
  );
}

export default function VendorCoupons() {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { can } = useOrganizer();
  const canEdit = can("events", "edit");

  const couponsState = useOrganizerData(() => fetchOrganizerCoupons(), []);
  const eventsState = useOrganizerEventsList();
  const coupons = couponsState.data ?? [];
  const events = useMemo(
    () => (eventsState.data ?? []).filter((e) => e.status === "live" || e.status === "pending"),
    [eventsState.data],
  );

  const { eventId: scopedEventId, setEventId: setScopedEventId } = useVendorScope();

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<OrganizerCoupon | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrganizerCoupon | null>(null);
  const [busy, setBusy] = useState(false);
  const [eventTypes, setEventTypes] = useState<EventTicketTypeStat[]>([]);
  // Q54: min-purchase (and the rest of the rarely-touched knobs) lives behind an advanced-settings
  // disclosure — most organizers never need it, so keep the default form short.
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Q533: a toggle opens the start/end date pickers instead of always showing them.
  const [scheduleActivation, setScheduleActivation] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(false);

  // Q536 (2026-07-19): "for each promo code, a full list of every redemption: buyer, amount, date."
  const [redemptionsTarget, setRedemptionsTarget] = useState<OrganizerCoupon | null>(null);
  const [redemptions, setRedemptions] = useState<OrganizerCouponRedemption[]>([]);
  const [loadingRedemptions, setLoadingRedemptions] = useState(false);

  const openRedemptions = useCallback(async (c: OrganizerCoupon) => {
    setRedemptionsTarget(c);
    setLoadingRedemptions(true);
    try {
      const res = await fetchOrganizerCouponRedemptions(c.id);
      setRedemptions(res.redemptions);
    } catch {
      setRedemptions([]);
      toast({ title: t("coupons.redemptionsLoadFailed"), variant: "destructive" });
    } finally {
      setLoadingRedemptions(false);
    }
  }, [t, toast]);

  const [form, setForm] = useState({
    eventId: "",
    eventIds: [] as string[],
    code: "",
    name: "",
    discountType: "percent" as "percent" | "fixed",
    discountValue: "10",
    minPurchase: "",
    maxDiscount: "",
    maxUses: "",
    perUserLimit: "",
    ticketTypeIds: [] as string[],
    seats: "",
    startsAt: "",
    expiresAt: "",
    neverExpires: true,
    active: true,
    usageMode: "per_order" as "per_order" | "per_ticket",
  });

  const resetForm = useCallback(() => {
    setForm({
      eventId: "",
      eventIds: [],
      code: "",
      name: "",
      discountType: "percent",
      discountValue: "10",
      minPurchase: "",
      maxDiscount: "",
      maxUses: "",
      perUserLimit: "",
      ticketTypeIds: [],
      seats: "",
      startsAt: "",
      expiresAt: "",
      neverExpires: true,
      active: true,
      usageMode: "per_order",
    });
    setEventTypes([]);
  }, []);

  const loadEventTypes = useCallback(async (eventId: string) => {
    if (!eventId) { setEventTypes([]); return; }
    setLoadingTypes(true);
    try {
      const ev = await fetchOrganizerEvent(eventId);
      setEventTypes(ev.ticketTypes || []);
    } catch {
      setEventTypes([]);
    } finally {
      setLoadingTypes(false);
    }
  }, []);

  const filtered = useMemo(() => {
    let rows = coupons;
    if (scopedEventId !== "all") rows = rows.filter((c) => c.eventId === scopedEventId);
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.eventTitle || "").toLowerCase().includes(q),
      );
    }
    return rows;
  }, [coupons, scopedEventId, search]);

  const stats = useMemo(() => {
    const active = coupons.filter((c) => c.active && !c.disabledByAdmin);
    const redeemed = coupons.reduce((s, c) => s + c.usedCount, 0);
    return { total: coupons.length, active: active.length, redeemed };
  }, [coupons]);

  const openCreate = () => {
    resetForm();
    setEditTarget(null);
    setScheduleActivation(false);
    setShowAdvanced(false);
    setCreateOpen(true);
  };

  const openEdit = (c: OrganizerCoupon) => {
    setEditTarget(c);
    setForm({
      eventId: c.eventId,
      eventIds: c.eventIds && c.eventIds.length ? c.eventIds : [c.eventId],
      code: c.code,
      name: c.name,
      discountType: c.discountType,
      discountValue: String(c.discountValue),
      minPurchase: c.minPurchase != null ? String(c.minPurchase) : "",
      maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : "",
      maxUses: c.maxUses != null ? String(c.maxUses) : "",
      perUserLimit: c.perUserLimit != null ? String(c.perUserLimit) : "",
      ticketTypeIds: c.ticketTypeIds || [],
      seats: (c.seats || []).join(", "),
      startsAt: c.startsAt ? c.startsAt.slice(0, 16) : "",
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 16) : "",
      neverExpires: !c.expiresAt,
      active: c.active,
      usageMode: c.usageMode === "per_ticket" ? "per_ticket" : "per_order",
    });
    setScheduleActivation(Boolean(c.startsAt || c.expiresAt));
    setShowAdvanced(Boolean(c.minPurchase || c.usageMode === "per_ticket"));
    void loadEventTypes(c.eventId);
    setCreateOpen(true);
  };

  const handleSave = async () => {
    if (!form.eventIds.length || !form.code.trim() || !form.name.trim()) {
      toast({ title: t("coupons.missingFieldsTitle"), description: t("coupons.missingFieldsDesc"), variant: "destructive" });
      return;
    }
    const discountValue = Number(form.discountValue) || 0;
    if (discountValue <= 0) {
      toast({ title: t("coupons.invalidDiscountTitle"), description: t("coupons.invalidDiscountZeroDesc"), variant: "destructive" });
      return;
    }
    if (form.discountType === "percent" && discountValue > 100) {
      toast({ title: t("coupons.invalidDiscountTitle"), description: t("coupons.invalidDiscountPercentDesc"), variant: "destructive" });
      return;
    }
    if (form.startsAt && !form.neverExpires && form.expiresAt && new Date(form.startsAt) >= new Date(form.expiresAt)) {
      toast({ title: t("coupons.invalidDatesTitle"), description: t("coupons.invalidDatesDesc"), variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const body = {
        eventId: form.eventIds[0],
        eventIds: form.eventIds,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        discountType: form.discountType,
        discountValue,
        minPurchase: form.minPurchase ? Number(form.minPurchase) : null,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        perUserLimit: form.perUserLimit ? Number(form.perUserLimit) : null,
        ticketTypeIds: form.ticketTypeIds.length ? form.ticketTypeIds : undefined,
        seats: form.seats
          ? form.seats.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)
          : undefined,
        startsAt: form.startsAt || null,
        expiresAt: form.neverExpires ? null : (form.expiresAt || null),
        active: form.active,
        usageMode: form.usageMode,
      };
      if (editTarget) {
        await patchOrganizerCoupon(editTarget.id, {
          code: body.code,
          name: body.name,
          discountType: body.discountType,
          discountValue: body.discountValue,
          minPurchase: body.minPurchase,
          maxDiscount: body.maxDiscount,
          maxUses: body.maxUses,
          perUserLimit: body.perUserLimit,
          eventIds: body.eventIds,
          ticketTypeIds: body.ticketTypeIds || [],
          seats: body.seats || [],
          startsAt: body.startsAt,
          expiresAt: body.expiresAt,
          active: body.active,
          usageMode: body.usageMode,
        });
        toast({ title: t("coupons.updatedToast") });
      } else {
        await createOrganizerCoupon(body);
        toast({ title: t("coupons.createdToastTitle"), description: t("coupons.createdToastDesc", { code: body.code }) });
      }
      setCreateOpen(false);
      resetForm();
      setEditTarget(null);
      await couponsState.refresh();
    } catch (e) {
      toast({
        title: editTarget ? t("coupons.updateFailedTitle") : t("coupons.createFailedTitle"),
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (c: OrganizerCoupon) => {
    try {
      await patchOrganizerCoupon(c.id, { active: !c.active });
      await couponsState.refresh();
    } catch (e) {
      toast({ title: t("coupons.couldNotUpdateTitle"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteOrganizerCoupon(deleteTarget.id);
      toast({ title: t("coupons.deletedToast") });
      setDeleteTarget(null);
      await couponsState.refresh();
    } catch (e) {
      toast({ title: t("coupons.deleteFailedTitle"), description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const filtersActive = search.trim().length > 0 || scopedEventId !== "all";
  const trueEmpty = !couponsState.loading && coupons.length === 0;

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title={t("layout.navCoupons")}
        subtitle={t("coupons.subtitle")}
        actions={
          <>
            <RefreshControl
              refreshing={couponsState.refreshing}
              onRefresh={() => void couponsState.refresh()}
              lastUpdated={couponsState.lastUpdated}
            />
            {canEdit && (
              <Button onClick={openCreate} className="gap-2 h-9 shrink-0">
                <Plus className="h-4 w-4" /> {t("coupons.newPromoCode")}
              </Button>
            )}
          </>
        }
      />

      <EventFilterSelect value={scopedEventId} onChange={setScopedEventId} events={events} />

      {couponsState.error && !couponsState.data ? (
        <div className="glass-card rounded-xl">
          <ErrorState message={couponsState.error} onRetry={() => void couponsState.refresh()} />
        </div>
      ) : (
        <>
          <div className={cn("transition-opacity", couponsState.refreshing && "opacity-60")}>
            <StatStrip>
              <StatCard label={t("coupons.statTotal")} value={fmtNumber(stats.total)} icon={Tag} loading={couponsState.loading} />
              <StatCard label={t("kit.status.active")} value={fmtNumber(stats.active)} icon={Percent} loading={couponsState.loading} />
              <StatCard label={t("coupons.statRedemptions")} value={fmtNumber(stats.redeemed)} icon={Ticket} loading={couponsState.loading} />
            </StatStrip>
          </div>

          {(coupons.length > 0 || filtersActive) && (
            <div className="glass-card rounded-xl p-4">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={t("coupons.searchPlaceholder")}
                className="min-w-0"
              />
            </div>
          )}

          {couponsState.loading ? (
            <div className="glass-card rounded-xl overflow-hidden">
              <SkeletonRows />
            </div>
          ) : trueEmpty ? (
            <EmptyState
              icon={Tag}
              title={t("coupons.emptyTitle")}
              hint={canEdit ? t("coupons.emptyHintEdit") : t("coupons.emptyHintView")}
              action={canEdit ? <Button onClick={openCreate} className="h-11 sm:h-10"><Plus className="h-4 w-4 mr-2" />{t("coupons.newPromoCode")}</Button> : undefined}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Tag}
              title={t("coupons.emptyMatchTitle")}
              hint={t("coupons.emptyMatchHint")}
              action={
                filtersActive ? (
                  <Button
                    variant="outline"
                    className="h-11 sm:h-10"
                    onClick={() => { setSearch(""); setScopedEventId("all"); }}
                  >
                    {t("coupons.clearFilters")}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={cn("glass-card rounded-xl overflow-hidden divide-y divide-tzc-e8e8c4/[0.06]", couponsState.refreshing && "opacity-60")}>
              {filtered.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 p-4 sm:p-5 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold tracking-wide text-tzc-f6f6d6">{c.code}</span>
                      <CopyButton value={c.code} label={t("coupons.copyCodeAria")} />
                      <StatusBadge status={c.disabledByAdmin ? "disabled" : c.active ? "active" : "inactive"} />
                      {c.approvalStatus === "pending" && (
                        <StatusBadge status="pending" className="bg-amber-500/15 text-amber-400" />
                      )}
                      {c.approvalStatus === "rejected" && (
                        <StatusBadge status="rejected" className="bg-destructive/15 text-destructive" />
                      )}
                      {c.disabledByAdmin && (
                        <span className="text-[11px] text-amber-400/90">{t("coupons.disabledByPlatform")}</span>
                      )}
                    </div>
                    <p className="text-sm text-tzc-c8c8a0 break-words">{c.name}</p>
                    <p className="text-xs text-tzc-9c9c78 break-words">
                      {c.eventTitle || t("coupons.eventFallback")} · {t("coupons.discountOff", { amount: discountLabel(c) })}
                      {c.ticketTypeIds?.length ? ` · ${t("coupons.ticketTypesCount", { n: c.ticketTypeIds.length })}` : ""}
                      {c.seats?.length ? ` · ${t("coupons.seatsCount", { n: c.seats.length })}` : ""}
                    </p>
                    {c.approvalStatus === "pending" && (
                      <p className="text-[11px] text-amber-400/90">{t("coupons.pendingApprovalHint")}</p>
                    )}
                    {c.approvalStatus === "rejected" && (
                      <p className="text-[11px] text-destructive">{c.approvalNotes || t("coupons.rejectedHint")}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-6 shrink-0">
                    <div className="text-left sm:text-right text-sm tabular-nums">
                      <p className="text-tzc-f6f6d6 font-medium">
                        {c.maxUses != null
                          ? t("coupons.usedOfMax", { count: fmtNumber(c.usedCount), max: c.maxUses })
                          : t("coupons.usedCount", { count: fmtNumber(c.usedCount) })}
                      </p>
                      {c.expiresAt && (
                        <p className="text-[11px] text-tzc-9c9c78 mt-0.5">{t("coupons.expiresOn", { date: fmtDate(c.expiresAt) })}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => void openRedemptions(c)} aria-label={t("coupons.viewRedemptions")} title={t("coupons.viewRedemptions")}>
                        <ListOrdered className="h-4 w-4" />
                      </Button>
                      {canEdit && (
                        <>
                          <Switch checked={c.active} disabled={c.disabledByAdmin} onCheckedChange={() => void handleToggle(c)} />
                          <Button variant="outline" size="sm" className="h-9" onClick={() => openEdit(c)}>{t("coupons.editLabel")}</Button>
                          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setDeleteTarget(c)} aria-label={t("coupons.deletePromoCodeAria")}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <ResponsiveModal
        open={createOpen}
        onOpenChange={(o) => { if (!o) { setCreateOpen(false); setEditTarget(null); resetForm(); } }}
        title={editTarget ? t("coupons.editPromoCodeTitle") : t("coupons.newPromoCode")}
        description={t("coupons.modalDesc")}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{t("kit.cancel")}</Button>
            <Button onClick={handleSave} disabled={busy}>{busy ? t("coupons.saving") : editTarget ? t("kit.saveChanges") : t("coupons.createPromoCode")}</Button>
          </>
        }
      >
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <Label>{t("coupons.eventLabel")}</Label>
            {/* Q50: multi-event scope — pick one, several, or every event this code applies to.
                Editable when re-scoping an existing coupon too (org-panel PATCH already supports it). */}
            <div className="mt-1 space-y-1.5 max-h-40 overflow-y-auto rounded-lg border border-tzc-e8e8c4/10 p-2">
              {events.map((e) => (
                <label key={e.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={form.eventIds.includes(e.id)}
                    onCheckedChange={(checked) => {
                      setForm((f) => {
                        const eventIds = checked ? [...f.eventIds, e.id] : f.eventIds.filter((id) => id !== e.id);
                        return { ...f, eventIds, eventId: eventIds[0] || "", ticketTypeIds: [] };
                      });
                      void loadEventTypes(e.id);
                    }}
                  />
                  <span>{e.title}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label>{t("coupons.codeLabel")}</Label>
            {/* Q533: code word is renameable later too, not just at creation. */}
            <Input
              className="mt-1 font-mono uppercase"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") }))}
              placeholder={t("coupons.codePlaceholder")}
              maxLength={32}
            />
          </div>
          <div>
            <Label>{t("coupons.internalNameLabel")}</Label>
            <Input className="mt-1" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder={t("coupons.namePlaceholder")} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>{t("coupons.discountTypeLabel")}</Label>
              <Select value={form.discountType} onValueChange={(v) => setForm((f) => ({ ...f, discountType: v as "percent" | "fixed" }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">{t("coupons.percentOption")}</SelectItem>
                  <SelectItem value="fixed">{t("coupons.fixedAmountOption")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("coupons.valueLabel")}</Label>
              <Input
                type="number"
                min={0}
                max={form.discountType === "percent" ? 100 : undefined}
                className="mt-1"
                value={form.discountValue}
                onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {form.discountType === "percent" ? (
              <div>
                <Label>{t("coupons.maxDiscountLabel")}</Label>
                <Input
                  type="number"
                  min={0}
                  className="mt-1"
                  value={form.maxDiscount}
                  onChange={(e) => setForm((f) => ({ ...f, maxDiscount: e.target.value }))}
                  placeholder={t("coupons.optionalCapPlaceholder")}
                />
              </div>
            ) : (
              <div>
                <Label>{t("coupons.maxUsesLabel")}</Label>
                <Input
                  type="number"
                  min={1}
                  className="mt-1"
                  value={form.maxUses}
                  onChange={(e) => setForm((f) => ({ ...f, maxUses: e.target.value }))}
                  placeholder={t("coupons.unlimitedIfEmptyPlaceholder")}
                />
              </div>
            )}
          </div>
          {form.discountType === "percent" && (
            <div>
              <Label>{t("coupons.maxUsesLabel")}</Label>
              <Input type="number" min={1} className="mt-1" value={form.maxUses} onChange={(e) => setForm((f) => ({ ...f, maxUses: e.target.value }))} placeholder={t("coupons.unlimitedIfEmptyPlaceholder")} />
            </div>
          )}
          <div>
            <Label>{t("coupons.maxUsesPerCustomerLabel")}</Label>
            <Input
              type="number"
              min={1}
              className="mt-1"
              value={form.perUserLimit}
              onChange={(e) => setForm((f) => ({ ...f, perUserLimit: e.target.value }))}
              placeholder={t("coupons.unlimitedIfEmptyPlaceholder")}
            />
          </div>
          {/* Q54: minimum-purchase amount tucked behind "Advanced settings" — most organizers never touch it. */}
          <div className="rounded-lg border border-tzc-e8e8c4/10">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-sm text-tzc-e5d4cc"
            >
              <span>{t("coupons.advancedSettingsLabel")}</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
            </button>
            {showAdvanced && (
              <div className="px-3 pb-3 space-y-3">
                <div>
                  <Label>{t("coupons.minPurchaseLabel")}</Label>
                  <Input type="number" min={0} className="mt-1" value={form.minPurchase} onChange={(e) => setForm((f) => ({ ...f, minPurchase: e.target.value }))} placeholder={t("coupons.optionalPlaceholder")} />
                </div>
                {form.discountType === "fixed" && (
                  <div>
                    {/* Q525/Q526: fixed-amount coupons can apply once per order or once per eligible ticket — organizer's full control. */}
                    <Label>{t("coupons.usageModeLabel")}</Label>
                    <Select value={form.usageMode} onValueChange={(v) => setForm((f) => ({ ...f, usageMode: v as "per_order" | "per_ticket" }))}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="per_order">{t("coupons.usageModePerOrder")}</SelectItem>
                        <SelectItem value="per_ticket">{t("coupons.usageModePerTicket")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}
          </div>
          {form.eventIds.length > 0 && (
            <div>
              <Label>{t("coupons.ticketTypesLabel")}</Label>
              {loadingTypes ? (
                <p className="text-xs text-muted-foreground mt-2">{t("coupons.loadingTicketTypes")}</p>
              ) : eventTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground mt-2">{t("coupons.noTicketTypes")}</p>
              ) : (
                <div className="mt-2 space-y-2 max-h-32 overflow-y-auto rounded-lg border border-tzc-e8e8c4/10 p-2">
                  {eventTypes.map((tt) => (
                    <label key={tt.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={form.ticketTypeIds.includes(tt.id)}
                        onCheckedChange={(checked) => {
                          setForm((f) => ({
                            ...f,
                            ticketTypeIds: checked
                              ? [...f.ticketTypeIds, tt.id]
                              : f.ticketTypeIds.filter((id) => id !== tt.id),
                          }));
                        }}
                      />
                      <span>{tt.name}</span>
                      <span className="text-muted-foreground font-mono text-xs">${tt.price}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          <div>
            <Label>{t("coupons.specificSeatsLabel")}</Label>
            <Input
              className="mt-1"
              value={form.seats}
              onChange={(e) => setForm((f) => ({ ...f, seats: e.target.value }))}
              placeholder={t("coupons.seatsPlaceholder")}
            />
            <p className="text-[11px] text-muted-foreground mt-1">{t("coupons.seatsHint")}</p>
          </div>
          {/* Q533: activation window is opt-in — toggle it on to reveal the start/end date pickers. */}
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={scheduleActivation} onCheckedChange={setScheduleActivation} />
            {t("coupons.scheduleActivationLabel")}
          </label>
          {scheduleActivation && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{t("coupons.startsLabel")}</Label>
                  <Input type="datetime-local" className="mt-1" value={form.startsAt} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} />
                </div>
                <div>
                  <Label>{t("coupons.expiresLabel")}</Label>
                  <Input
                    type="datetime-local"
                    className="mt-1"
                    value={form.expiresAt}
                    disabled={form.neverExpires}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.neverExpires} onCheckedChange={(v) => setForm((f) => ({ ...f, neverExpires: v }))} />
                {t("coupons.neverExpiresLabel")}
              </label>
            </>
          )}
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))} />
            {t("coupons.activeToggleLabel")}
          </label>
        </div>
      </ResponsiveModal>

      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={t("coupons.deleteConfirmTitle")}
        description={deleteTarget ? t("coupons.deleteConfirmDesc", { code: deleteTarget.code }) : ""}
        confirmLabel={t("coupons.deleteLabel")}
        destructive
        loading={busy}
        onConfirm={handleDelete}
      />

      {/* Q536 (2026-07-19): per-code redemption log — buyer, discount amount, date. */}
      <ResponsiveModal
        open={!!redemptionsTarget}
        onOpenChange={(o) => { if (!o) { setRedemptionsTarget(null); setRedemptions([]); } }}
        title={redemptionsTarget ? t("coupons.redemptionsTitle", { code: redemptionsTarget.code }) : ""}
      >
        {loadingRedemptions ? (
          <SkeletonRows count={3} />
        ) : redemptions.length === 0 ? (
          <p className="text-sm text-tzc-9c9c78 py-6 text-center">{t("coupons.redemptionsEmpty")}</p>
        ) : (
          <div className="divide-y divide-tzc-e8e8c4/[0.08]">
            <div className="grid grid-cols-3 gap-2 text-[11px] uppercase tracking-wider text-tzc-9c9c78 pb-2">
              <span>{t("coupons.redemptionsBuyerCol")}</span>
              <span className="text-right">{t("coupons.redemptionsAmountCol")}</span>
              <span className="text-right">{t("coupons.redemptionsDateCol")}</span>
            </div>
            {redemptions.map((r) => (
              <div key={r.id} className="grid grid-cols-3 gap-2 py-2.5 text-sm">
                <span className="min-w-0 truncate text-tzc-f6f6d6">{r.buyerName || r.buyerEmail || r.orderId}</span>
                <span className="text-right tabular-nums text-tzc-c8c8a0">{fmtMoney(r.discountAmount)}</span>
                <span className="text-right text-xs text-tzc-9c9c78">{fmtDate(r.redeemedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
