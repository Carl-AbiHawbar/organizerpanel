import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerEventsList } from "@/contexts/EventsContext";
import { useOrganizerData } from "@/hooks/useOrganizerData";
import {
  FilterChips,
  SearchInput,
  EmptyState,
  EventFilterSelect,
} from "@/components/vendor/VendorKit";
import { ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Banknote, Send, Users, Ticket, MapPin, Calendar, ShoppingCart } from "lucide-react";
import {
  fetchOrganizerOrders,
  previewOrganizerRefunds,
  issueOrganizerRefunds,
  type RefundIssueScope,
  type RefundPreviewOrder,
} from "@/services/organizerApi";

const SCOPE_OPTIONS: { value: RefundIssueScope; label: string; icon: typeof ShoppingCart }[] = [
  { value: "order", label: "Single order", icon: ShoppingCart },
  { value: "buyer", label: "Buyer", icon: Users },
  { value: "event", label: "Whole event", icon: Calendar },
  { value: "ticketType", label: "Ticket type", icon: Ticket },
  { value: "zone", label: "Zone", icon: MapPin },
];

type Props = {
  onIssued?: () => void;
};

export function IssueRefundPanel({ onIssued }: Props) {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("orders", "edit");

  const [scope, setScope] = useState<RefundIssueScope>("order");
  const [eventId, setEventId] = useState("all");
  const [orderId, setOrderId] = useState("");
  const [buyerQuery, setBuyerQuery] = useState("");
  const [ticketType, setTicketType] = useState("");
  const [zone, setZone] = useState("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<{ count: number; totalAmount: number; orders: RefundPreviewOrder[] } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);

  const eventsData = useOrganizerEventsList();
  const events = useMemo(
    () => eventsData.data.map((e) => ({ id: e.id, title: e.title })),
    [eventsData.data]
  );

  const ordersData = useOrganizerData(
    () => fetchOrganizerOrders(eventId === "all" ? undefined : eventId),
    [eventId]
  );

  const refundableOrders = useMemo(
    () => (ordersData.data ?? []).filter((o) => o.status === "confirmed" || o.status === "refund_requested"),
    [ordersData.data]
  );

  const tiers = useMemo(
    () => Array.from(new Set(refundableOrders.map((o) => o.ticketType).filter(Boolean))).sort(),
    [refundableOrders]
  );
  const zones = useMemo(
    () => Array.from(new Set(refundableOrders.map((o) => o.zone).filter((z) => z && z !== "—"))).sort(),
    [refundableOrders]
  );

  useEffect(() => {
    setPreview(null);
  }, [scope, eventId, orderId, buyerQuery, ticketType, zone]);

  const body = useMemo(() => {
    const b: {
      scope: RefundIssueScope;
      eventId?: string;
      orderId?: string;
      buyerQuery?: string;
      ticketType?: string;
      zone?: string;
    } = { scope };
    if (eventId !== "all") b.eventId = eventId;
    if (scope === "order" && orderId.trim()) b.orderId = orderId.trim();
    if (scope === "buyer" && buyerQuery.trim()) b.buyerQuery = buyerQuery.trim();
    if (scope === "ticketType" && ticketType) b.ticketType = ticketType;
    if (scope === "zone" && zone) b.zone = zone;
    return b;
  }, [scope, eventId, orderId, buyerQuery, ticketType, zone]);

  const canPreview = (() => {
    if (scope === "order") return Boolean(orderId.trim());
    if (scope === "buyer") return Boolean(buyerQuery.trim());
    if (scope === "event") return eventId !== "all";
    if (scope === "ticketType") return eventId !== "all" && Boolean(ticketType);
    if (scope === "zone") return eventId !== "all" && Boolean(zone);
    return false;
  })();

  const runPreview = async () => {
    if (!canPreview) return;
    setPreviewing(true);
    try {
      const res = await previewOrganizerRefunds(body);
      setPreview(res);
      if (res.count === 0) {
        toast({ title: "No matching orders", description: "Nothing refundable for this scope.", variant: "destructive" });
      }
    } catch (e) {
      toast({
        title: "Preview failed",
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
    } finally {
      setPreviewing(false);
    }
  };

  const confirmIssue = async () => {
    setIssuing(true);
    try {
      const res = await issueOrganizerRefunds({ ...body, reason: reason.trim() || undefined });
      toast({
        title: "Refunds issued",
        description: `${fmtNumber(res.refunded)} order${res.refunded === 1 ? "" : "s"} · ${fmtMoney(res.totalAmount)} returned to buyers.`,
      });
      setPreview(null);
      setConfirmOpen(false);
      setOrderId("");
      setBuyerQuery("");
      setReason("");
      void ordersData.refresh();
      onIssued?.();
    } catch (e) {
      toast({
        title: "Could not issue refunds",
        description: e instanceof Error ? e.message : undefined,
        variant: "destructive",
      });
    } finally {
      setIssuing(false);
    }
  };

  if (!canEdit) {
    return (
      <EmptyState
        icon={Banknote}
        title="View only"
        hint="You need orders edit access to issue refunds from here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-xl p-4 space-y-4">
        <div>
          <p className="text-sm font-medium mb-2">Refund scope</p>
          <FilterChips
            value={scope}
            onChange={(v) => setScope(v as RefundIssueScope)}
            options={SCOPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            aria-label="Choose refund scope"
          />
        </div>

        <EventFilterSelect value={eventId} onChange={setEventId} events={events} />

        {scope === "order" && (
          <div className="space-y-1.5">
            <Label>Order ID</Label>
            <SearchInput
              value={orderId}
              onChange={setOrderId}
              placeholder="Paste or type order ID…"
            />
            {eventId !== "all" && refundableOrders.length > 0 && !orderId && (
              <p className="text-xs text-muted-foreground">
                Tip: pick from recent refundable orders below after preview, or copy from Orders.
              </p>
            )}
          </div>
        )}

        {scope === "buyer" && (
          <div className="space-y-1.5">
            <Label>Buyer name or email</Label>
            <SearchInput
              value={buyerQuery}
              onChange={setBuyerQuery}
              placeholder="Search buyer…"
            />
          </div>
        )}

        {scope === "ticketType" && (
          <div className="space-y-1.5">
            <Label>Ticket type / tier</Label>
            <Select value={ticketType || undefined} onValueChange={setTicketType}>
              <SelectTrigger className="h-10 bg-tzc-f6f6d6/5 border-tzc-f6f6d6/10">
                <SelectValue placeholder={tiers.length ? "Select tier…" : "No tiers in this event"} />
              </SelectTrigger>
              <SelectContent>
                {tiers.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {scope === "zone" && (
          <div className="space-y-1.5">
            <Label>Zone</Label>
            <Select value={zone || undefined} onValueChange={setZone}>
              <SelectTrigger className="h-10 bg-tzc-f6f6d6/5 border-tzc-f6f6d6/10">
                <SelectValue placeholder={zones.length ? "Select zone…" : "No seated zones in this event"} />
              </SelectTrigger>
              <SelectContent>
                {zones.map((z) => (
                  <SelectItem key={z} value={z}>
                    {z}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {scope === "event" && eventId === "all" && (
          <p className="text-xs text-amber-600/90">Select an event to refund all confirmed orders for that event.</p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="issue-reason">Reason (optional, shown in audit trail)</Label>
          <Textarea
            id="issue-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Event cancelled, duplicate purchase, weather…"
            className="min-h-[72px] bg-tzc-f6f6d6/5 border-tzc-f6f6d6/10 resize-none"
            maxLength={500}
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            className="h-11 sm:h-10 flex-1"
            variant="outline"
            disabled={!canPreview || previewing}
            onClick={() => void runPreview()}
          >
            {previewing ? "Loading…" : "Preview matches"}
          </Button>
          <Button
            className="h-11 sm:h-10 flex-1"
            disabled={!preview || preview.count === 0 || issuing}
            onClick={() => setConfirmOpen(true)}
          >
            <Send className="h-4 w-4 mr-1.5" />
            Issue refund{preview && preview.count > 1 ? "s" : ""}
          </Button>
        </div>
      </div>

      {preview && preview.count > 0 && (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border/60 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {fmtNumber(preview.count)} order{preview.count === 1 ? "" : "s"} · {fmtMoney(preview.totalAmount)} total
            </p>
            {preview.count > preview.orders.length && (
              <p className="text-xs text-muted-foreground">Showing first {preview.orders.length}</p>
            )}
          </div>
          <div className={cn("transition-opacity", previewing && "opacity-60")}>
            <div className="md:hidden divide-y divide-border/60">
              {preview.orders.map((o) => (
                <div key={o.id} className="p-4 space-y-1">
                  <div className="flex justify-between gap-2">
                    <p className="font-medium text-sm">{o.buyerName}</p>
                    <p className="text-sm font-semibold tabular-nums">{fmtMoney(o.amount, o.currency)}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">{o.eventTitle}</p>
                  <p className="text-xs text-muted-foreground font-mono">{o.id}</p>
                  {scope === "order" && (
                    <Button size="sm" variant="ghost" className="h-8 px-0 text-xs" onClick={() => setOrderId(o.id)}>
                      Use this order
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead>Buyer</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Type / zone</TableHead>
                    <TableHead>Order</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.orders.map((o) => (
                    <TableRow key={o.id} className="border-border">
                      <TableCell>
                        <p className="text-sm font-medium">{o.buyerName}</p>
                        <p className="text-xs text-muted-foreground">{o.email || ""}</p>
                      </TableCell>
                      <TableCell className="max-w-[160px] break-words text-sm">{o.eventTitle}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {o.ticketType}
                        {o.zone && o.zone !== "—" ? ` · ${o.zone}` : ""}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{o.id}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{fmtMoney(o.amount, o.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {preview && preview.count === 0 && (
        <EmptyState icon={Banknote} title="No refundable orders" hint="Adjust scope or filters and preview again." />
      )}

      <ResponsiveConfirm
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !issuing) setConfirmOpen(false);
        }}
        title={`Issue ${preview?.count === 1 ? "this refund" : `${preview?.count ?? 0} refunds`}?`}
        description={
          preview
            ? `${fmtMoney(preview.totalAmount)} will be returned across ${fmtNumber(preview.count)} order${preview.count === 1 ? "" : "s"}. Tickets are cancelled and buyers are notified. This cannot be undone.`
            : undefined
        }
        confirmLabel="Issue refunds"
        busyLabel="Issuing…"
        destructive
        busy={issuing}
        onConfirm={confirmIssue}
      />
    </div>
  );
}
