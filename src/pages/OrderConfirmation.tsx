import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OptimizedImg } from "@/components/OptimizedImg";
import { getEventImage } from "@/config/media";
import { useToast } from "@/hooks/use-toast";
import {
  Calendar,
  CheckCircle,
  Download,
  CalendarPlus,
  MapPin,
  ScanLine,
  Ticket,
} from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/services/api";

interface OrderTicketLine {
  ticketTypeId: string;
  ticketTypeName: string;
  price: number;
  qty: number;
}

interface OrderTotals {
  subtotal: number;
  serviceFee: number;
  total: number;
}

interface OrderBuyer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
}

interface StoredOrder {
  orderId: string;
  eventId: string;
  eventTitle: string;
  createdAt: string;
  buyer: OrderBuyer;
  tickets: OrderTicketLine[];
  totals: OrderTotals;
  promoCode?: string | null;
}

interface EventDetailLite {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  organizer: string;
  category: string;
}

export default function OrderConfirmation() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [order, setOrder] = useState<StoredOrder | null>(null);
  const [event, setEvent] = useState<EventDetailLite | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!orderId) {
      setMissing(true);
      return;
    }
    try {
      const raw = localStorage.getItem(`tazaker_order_${orderId}`);
      if (!raw) {
        setMissing(true);
        return;
      }
      const parsed = JSON.parse(raw) as StoredOrder;
      setOrder(parsed);
    } catch {
      setMissing(true);
    }
  }, [orderId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!order?.eventId) return;
      try {
        const data = await apiRequest<EventDetailLite>(`/events/${order.eventId}`);
        if (!cancelled) setEvent(data);
      } catch {
        if (!cancelled) setEvent(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [order?.eventId]);

  const totalQty = useMemo(
    () => order?.tickets.reduce((sum, t) => sum + t.qty, 0) || 0,
    [order]
  );

  const formattedEventDate = useMemo(() => {
    if (!event?.date) return null;
    try {
      return format(new Date(event.date), "EEE d MMM yyyy · HH:mm");
    } catch {
      return event.date;
    }
  }, [event?.date]);

  if (missing) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="pt-24 pb-12">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl text-center">
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-10 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)]">
                <Ticket className="mx-auto mb-4 h-10 w-10 text-zinc-400" strokeWidth={1.5} />
                <h1 className="font-heading text-2xl font-bold text-zinc-900">Order not found</h1>
                <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-zinc-600">
                  We couldn't find this order on this device. If you completed the purchase recently, check My Tickets.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/my-tickets")}
                    className="rounded-full border-zinc-300 font-medium"
                  >
                    View My Tickets
                  </Button>
                  <Button
                    type="button"
                    onClick={() => navigate("/events")}
                    className="rounded-full border-0 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Browse events
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="pt-24 pb-12">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl">
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-10 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)]">
                <p className="text-center text-sm text-zinc-500">Loading your order…</p>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navigation />

      <div className="pt-24 pb-12">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Hero confirmation card */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-8 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)]">
              <div className="flex flex-col items-center gap-3 text-center">
                <CheckCircle className="h-14 w-14 text-primary" strokeWidth={1.5} />
                <h1 className="font-heading text-2xl font-bold text-zinc-900 sm:text-3xl">Order confirmed</h1>
                <p className="max-w-lg text-[15px] leading-relaxed text-zinc-600">
                  Thanks{order.buyer.firstName ? `, ${order.buyer.firstName}` : ""}. Your tickets are ready and a copy
                  has been sent to{" "}
                  <span className="font-medium text-zinc-900">{order.buyer.email}</span>.
                </p>
                <Badge
                  variant="secondary"
                  className="bg-success/10 text-success font-mono text-[11px] uppercase tracking-[0.18em]"
                >
                  Order {order.orderId}
                </Badge>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toast({ title: "Download started", description: "Your tickets PDF will be ready shortly." })}
                  className="rounded-full border-zinc-300 font-medium"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Tickets
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toast({ title: "Calendar invite ready", description: "We'll add this event to your calendar." })}
                  className="rounded-full border-zinc-300 font-medium"
                >
                  <CalendarPlus className="mr-2 h-4 w-4" />
                  Add to Calendar
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate("/my-tickets")}
                  className="rounded-full border-0 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  View My Tickets
                </Button>
              </div>
            </div>

            {/* Event summary */}
            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)]">
              <div className="flex flex-col sm:flex-row">
                <Link
                  to={`/events/${order.eventId}`}
                  className="block shrink-0 overflow-hidden bg-zinc-100 sm:w-56"
                  aria-label={order.eventTitle}
                >
                  <div className="aspect-[16/9] sm:aspect-square sm:h-full">
                    <OptimizedImg
                      src={getEventImage(event?.image)}
                      alt={event?.title || order.eventTitle}
                      sizes="(max-width: 640px) 100vw, 224px"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <Link
                    to={`/events/${order.eventId}`}
                    className="block font-heading text-xl font-bold text-zinc-900 hover:text-primary"
                  >
                    {event?.title || order.eventTitle}
                  </Link>
                  <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-zinc-700 sm:grid-cols-2">
                    {formattedEventDate && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                        <span className="truncate">{formattedEventDate}</span>
                      </div>
                    )}
                    {event && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                        <span className="truncate">
                          {event.venue}, {event.city}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                      <span className="truncate">
                        {totalQty} ticket{totalQty !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tickets list with QR placeholders */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)] sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-heading text-lg font-bold text-zinc-900">Your tickets</h2>
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                  {totalQty} total
                </span>
              </div>

              <div className="space-y-3">
                {order.tickets.flatMap((line) =>
                  Array.from({ length: line.qty }).map((_, idx) => {
                    const ticketUid = `${order.orderId}-${line.ticketTypeId}-${idx + 1}`;
                    return (
                      <div
                        key={ticketUid}
                        className="flex flex-col gap-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex aspect-square w-24 items-center justify-center rounded-xl border border-zinc-200/90 bg-white sm:w-28">
                          <ScanLine className="h-10 w-10 text-zinc-400" strokeWidth={1.5} aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-heading text-base font-bold text-zinc-900">
                            {line.ticketTypeName}
                          </p>
                          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                            {ticketUid}
                          </p>
                          <p className="mt-2 text-sm text-zinc-600">
                            <span className="font-medium text-zinc-900">
                              {order.buyer.firstName} {order.buyer.lastName}
                            </span>
                            <span className="text-zinc-400"> · </span>
                            <span className="font-mono tabular-nums">${line.price.toFixed(2)}</span>
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-5 space-y-1.5 border-t border-zinc-200 pt-4 text-sm">
                <div className="flex justify-between gap-3 text-zinc-700">
                  <span>Subtotal</span>
                  <span className="font-mono font-medium tabular-nums text-zinc-900">
                    ${order.totals.subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-zinc-700">
                  <span>Service fee</span>
                  <span className="font-mono font-medium tabular-nums text-zinc-900">
                    ${order.totals.serviceFee.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 border-t border-zinc-200 pt-2 font-heading text-base font-bold text-zinc-900">
                  <span>Total paid</span>
                  <span className="font-mono tabular-nums">${order.totals.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
