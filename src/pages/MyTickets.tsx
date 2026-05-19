import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { OptimizedImg } from "@/components/OptimizedImg";
import { getEventImage } from "@/config/media";
import { Calendar, MapPin, ScanLine, Download, Ticket, Eye } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  getBuyerToken,
  isBuyerSessionExpired,
} from "@/services/api";

type TicketStatus = "confirmed" | "pending" | "cancelled" | "attended" | "refunded";

interface BuyerTicket {
  id: string;
  orderId: string;
  eventId: string;
  eventTitle: string;
  eventImage: string;
  date: string;
  venue: string;
  city: string;
  ticketType: string;
  holderName: string;
  status: TicketStatus;
}

const MOCK_TICKETS: BuyerTicket[] = [
  {
    id: "T-1001",
    orderId: "ORD1001",
    eventId: "1",
    eventTitle: "Summer Music Festival 2025",
    eventImage: "/media/hero-banners/hero-banner-1.png",
    date: "2025-07-15 20:00:00",
    venue: "Central Park",
    city: "New York",
    ticketType: "General Admission",
    holderName: "Elio Merhej",
    status: "confirmed",
  },
  {
    id: "T-1002",
    orderId: "ORD1002",
    eventId: "4",
    eventTitle: "Anyma Live",
    eventImage: "/media/hero-banners/hero-banner-4.png",
    date: "2025-08-12 22:00:00",
    venue: "Warehouse 22",
    city: "Brooklyn",
    ticketType: "General",
    holderName: "Elio Merhej",
    status: "confirmed",
  },
  {
    id: "T-0901",
    orderId: "ORD0901",
    eventId: "3",
    eventTitle: "Jazz & Blues Evening",
    eventImage: "/media/hero-banners/hero-banner-3.png",
    date: "2025-01-10 19:00:00",
    venue: "Zaitunay Bay",
    city: "Beirut, Lebanon",
    ticketType: "Standard",
    holderName: "Elio Merhej",
    status: "attended",
  },
  {
    id: "T-0805",
    orderId: "ORD0805",
    eventId: "5",
    eventTitle: "Peggy Gou DJ Set",
    eventImage: "/media/hero-banners/hero-banner-5.png",
    date: "2024-11-28 21:00:00",
    venue: "The Loft",
    city: "Los Angeles",
    ticketType: "Entry",
    holderName: "Elio Merhej",
    status: "attended",
  },
  {
    id: "T-0712",
    orderId: "ORD0712",
    eventId: "2",
    eventTitle: "Tech Conference 2025",
    eventImage: "/media/hero-banners/hero-banner-2.png",
    date: "2024-09-20 09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
    ticketType: "Full Pass",
    holderName: "Elio Merhej",
    status: "cancelled",
  },
];

const statusStyles: Record<TicketStatus, string> = {
  confirmed: "bg-success/10 text-success",
  pending: "bg-amber-100 text-amber-700",
  cancelled: "bg-destructive/10 text-destructive",
  attended: "bg-muted text-muted-foreground",
  refunded: "bg-destructive/10 text-destructive",
};

const statusLabels: Record<TicketStatus, string> = {
  confirmed: "Confirmed",
  pending: "Pending",
  cancelled: "Cancelled",
  attended: "Attended",
  refunded: "Refunded",
};

function isPast(dateStr: string) {
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return false;
  return t < Date.now();
}

function TicketRow({
  ticket,
  onView,
  onRefund,
  showRefund,
}: {
  ticket: BuyerTicket;
  onView: () => void;
  onRefund: () => void;
  showRefund: boolean;
}) {
  const formattedDate = useMemo(() => {
    try {
      return format(new Date(ticket.date), "EEE d MMM yyyy · HH:mm");
    } catch {
      return ticket.date;
    }
  }, [ticket.date]);

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)]">
      <div className="flex flex-col sm:flex-row">
        <Link
          to={`/events/${ticket.eventId}`}
          className="block shrink-0 overflow-hidden bg-zinc-100 sm:w-48"
          aria-label={ticket.eventTitle}
        >
          <div className="aspect-[16/9] sm:aspect-square sm:h-full">
            <OptimizedImg
              src={getEventImage(ticket.eventImage)}
              alt={ticket.eventTitle}
              sizes="(max-width: 640px) 100vw, 192px"
              className="h-full w-full object-cover"
            />
          </div>
        </Link>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                to={`/events/${ticket.eventId}`}
                className="block truncate font-heading text-lg font-bold text-zinc-900 hover:text-primary"
              >
                {ticket.eventTitle}
              </Link>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                Order {ticket.orderId} · {ticket.id}
              </p>
            </div>
            <Badge variant="secondary" className={cn("shrink-0", statusStyles[ticket.status])}>
              {statusLabels[ticket.status]}
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-zinc-700 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
              <span className="truncate">{formattedDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
              <span className="truncate">
                {ticket.venue}, {ticket.city}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
              <span className="truncate">{ticket.ticketType}</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onView}
              className="rounded-full border-zinc-300 font-medium"
            >
              <Eye className="mr-2 h-4 w-4" />
              View Ticket
            </Button>
            {showRefund && ticket.status === "attended" && (
              <Button
                type="button"
                variant="outline"
                onClick={onRefund}
                className="rounded-full border-zinc-300 font-medium text-zinc-700 hover:border-destructive/35 hover:bg-destructive/[0.04] hover:text-destructive"
              >
                Request Refund
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MyTickets() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [tickets] = useState<BuyerTicket[]>(MOCK_TICKETS);
  const [viewing, setViewing] = useState<BuyerTicket | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<BuyerTicket | null>(null);

  useEffect(() => {
    const token = getBuyerToken();
    if (!token || isBuyerSessionExpired()) {
      navigate("/user/auth", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const upcoming = tickets.filter((t) => t.status === "confirmed" || t.status === "pending");
  const past = tickets.filter((t) => t.status === "attended" || (t.status !== "cancelled" && isPast(t.date)));
  const cancelled = tickets.filter((t) => t.status === "cancelled" || t.status === "refunded");

  const handleRefundConfirm = () => {
    if (refundTarget) {
      toast({
        title: "Refund requested",
        description: `Your request for ${refundTarget.eventTitle} has been submitted.`,
      });
    }
    setRefundOpen(false);
    setRefundTarget(null);
  };

  return (
    <div className="min-h-screen">
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="pt-24 pb-12">
        <div className="container mx-auto px-4">
          <div className="max-md:contents md:mx-auto md:flex md:max-w-6xl md:flex-col md:space-y-7">
            <div className="mb-8 md:mb-0">
              <h1 className="text-4xl font-heading font-bold mb-2">My Tickets</h1>
              <p className="text-muted-foreground">
                Your confirmed, past and cancelled bookings
              </p>
            </div>

            <Tabs defaultValue="upcoming" className="w-full">
              <TabsList className="bg-muted">
                <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
                <TabsTrigger value="past">Past</TabsTrigger>
                <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
              </TabsList>

              <TabsContent value="upcoming" className="mt-6 space-y-4">
                {upcoming.length === 0 ? (
                  <EmptyState message="No upcoming tickets yet. Discover something to go to." />
                ) : (
                  upcoming.map((t) => (
                    <TicketRow
                      key={t.id}
                      ticket={t}
                      onView={() => setViewing(t)}
                      onRefund={() => {
                        setRefundTarget(t);
                        setRefundOpen(true);
                      }}
                      showRefund={false}
                    />
                  ))
                )}
              </TabsContent>

              <TabsContent value="past" className="mt-6 space-y-4">
                {past.length === 0 ? (
                  <EmptyState message="No past tickets." />
                ) : (
                  past.map((t) => (
                    <TicketRow
                      key={t.id}
                      ticket={t}
                      onView={() => setViewing(t)}
                      onRefund={() => {
                        setRefundTarget(t);
                        setRefundOpen(true);
                      }}
                      showRefund
                    />
                  ))
                )}
              </TabsContent>

              <TabsContent value="cancelled" className="mt-6 space-y-4">
                {cancelled.length === 0 ? (
                  <EmptyState message="No cancelled or refunded tickets." />
                ) : (
                  cancelled.map((t) => (
                    <TicketRow
                      key={t.id}
                      ticket={t}
                      onView={() => setViewing(t)}
                      onRefund={() => {
                        setRefundTarget(t);
                        setRefundOpen(true);
                      }}
                      showRefund={false}
                    />
                  ))
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* View ticket modal */}
      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="gap-0 border-zinc-200/90 bg-white p-6 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.28)] sm:max-w-md sm:rounded-2xl sm:p-7">
          {viewing && (
            <>
              <DialogHeader className="space-y-1 pb-2 text-left">
                <DialogTitle className="font-heading text-xl font-bold leading-tight text-zinc-900 sm:text-2xl">
                  {viewing.eventTitle}
                </DialogTitle>
              </DialogHeader>

              <div className="mt-4 space-y-4">
                <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-2xl border border-zinc-200/90 bg-zinc-50">
                  <ScanLine className="h-20 w-20 text-zinc-400" strokeWidth={1.5} aria-hidden />
                </div>
                <p className="text-center font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                  {viewing.id} · {viewing.orderId}
                </p>

                <div className="space-y-2 rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-4">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-zinc-500">Holder</span>
                    <span className="font-medium text-zinc-900">{viewing.holderName}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-zinc-500">Type</span>
                    <span className="font-medium text-zinc-900">{viewing.ticketType}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-zinc-500">Date</span>
                    <span className="font-medium text-zinc-900">
                      {(() => {
                        try {
                          return format(new Date(viewing.date), "EEE d MMM yyyy · HH:mm");
                        } catch {
                          return viewing.date;
                        }
                      })()}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-zinc-500">Venue</span>
                    <span className="text-right font-medium text-zinc-900">
                      {viewing.venue}, {viewing.city}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toast({ title: "Download started", description: "Your PDF will be ready shortly." })}
                  className="w-full rounded-full border-zinc-300 font-medium"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download PDF
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Refund alert dialog */}
      <AlertDialog open={refundOpen} onOpenChange={setRefundOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request a refund?</AlertDialogTitle>
            <AlertDialogDescription>
              {refundTarget
                ? `We'll forward your request for "${refundTarget.eventTitle}" to the organizer for review.`
                : "We'll forward your request to the organizer for review."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setRefundTarget(null);
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleRefundConfirm}>Request refund</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Footer />
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 p-10 text-center">
      <Ticket className="mx-auto mb-3 h-8 w-8 text-zinc-400" strokeWidth={1.5} />
      <p className="text-sm text-zinc-500">{message}</p>
      <Link
        to="/events"
        className="mt-4 inline-flex items-center justify-center rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:border-primary/35 hover:bg-primary/[0.04] hover:text-zinc-900"
      >
        Browse events
      </Link>
    </div>
  );
}

