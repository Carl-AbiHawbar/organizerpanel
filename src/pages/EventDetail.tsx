import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Share2, Clock } from "lucide-react";
import { useParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { getEventImage } from "@/config/media";
import { TicketPurchaseWizard } from "@/components/TicketPurchaseWizard";

interface TicketType {
  id: string;
  name: string;
  price: number;
  available: number;
  capacity: number;
}

interface EventDetail {
  id: string;
  title: string;
  description: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  organizer: string;
  category: string;
  ticketTypes: TicketType[];
}

interface OrganizerRef {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
}

export default function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [organizerMatch, setOrganizerMatch] = useState<OrganizerRef | null>(null);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPreselectedTicketId, setWizardPreselectedTicketId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (id) {
      fetchEventDetail(id);
    }
  }, [id]);

  const fetchEventDetail = async (eventId: string) => {
    try {
      setLoading(true);
      const data = await apiRequest<EventDetail>(`/events/${eventId}`);
      setEvent(data);
      setOrganizerMatch(null);
      if (data?.organizer) {
        try {
          const organizers = await apiRequest<OrganizerRef[]>("/organizers");
          const match = organizers.find(
            (o) => o.name.toLowerCase().trim() === data.organizer.toLowerCase().trim()
          );
          if (match) setOrganizerMatch(match);
        } catch {
          // keep organizerMatch null
        }
      }
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyNow = (ticketId: string) => {
    setWizardPreselectedTicketId(ticketId);
    setWizardOpen(true);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: event?.title,
        text: `Check out this event: ${event?.title}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied!",
        description: "Event link copied to clipboard",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <div className="pt-24 pb-12">
          <div className="container mx-auto px-4">
            <div className="glass-card rounded-xl h-96 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen">
        <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <div className="pt-24 pb-12">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-3xl font-heading font-bold mb-4">Event not found</h1>
            <Link to="/events">
              <Button>Browse Events</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = format(new Date(event.date), "EEEE, MMMM dd, yyyy");
  const formattedTime = format(new Date(event.date), "hh:mm a");

  return (
    <div className="min-h-screen">
      <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="pt-24 pb-12">
        <div className="container mx-auto px-4">
          {/* Hero Image */}
          <div className="relative h-96 rounded-2xl overflow-hidden mb-4">
            <img
              src={getEventImage(event.image)}
              alt={event.title}
              className="w-full h-full object-cover"
            />
          </div>
          {/* Title block directly below the image */}
          <div className="text-center md:text-left">
            <Badge className="mb-3 bg-primary/20 text-primary border-primary/30">
              {event.category}
            </Badge>
            <h1 className="text-4xl md:text-5xl font-heading font-bold mb-2">
              {event.title}
            </h1>
          </div>

          {/* Presented by — centered in the gap between title and Event Details; desktop: minimal gap above */}
          <div className="py-8 md:pt-0 md:pb-6 flex items-center justify-center md:justify-start">
            <div className="flex items-center gap-2 flex-wrap justify-center md:justify-start">
              <span className="text-lg text-muted-foreground">Presented by</span>
              <span
                className="inline-block rounded-full overflow-hidden flex-shrink-0 bg-muted border border-border w-[2cm] h-[2cm] md:w-[1cm] md:h-[1cm]"
              >
                {organizerMatch ? (
                  <Link
                    to={`/organizers/${organizerMatch.id}`}
                    className="block w-full h-full focus:outline-none focus:ring-2 focus:ring-primary rounded-full"
                    aria-label={`View ${organizerMatch.name} profile`}
                  >
                    <img
                      src={organizerMatch.logoUrl || "/images/events/placeholder.svg"}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </Link>
                ) : (
                  <img
                    src="/images/events/placeholder.svg"
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </span>
              {organizerMatch && (
                <Link
                  to={`/organizers/${organizerMatch.id}`}
                  className="text-lg text-muted-foreground hover:text-foreground hover:underline"
                >
                  {event.organizer}
                </Link>
              )}
              {!organizerMatch && (
                <span className="text-lg text-muted-foreground">{event.organizer}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Event Info */}
              <div className="glass-card p-6 rounded-xl space-y-4">
                <h2 className="text-2xl font-heading font-semibold mb-4">Event Details</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-5 w-5 text-accent mt-0.5" />
                    <div>
                      <p className="font-medium">Date</p>
                      <p className="text-sm text-muted-foreground">{formattedDate}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="h-5 w-5 text-accent mt-0.5" />
                    <div>
                      <p className="font-medium">Time</p>
                      <p className="text-sm text-muted-foreground">{formattedTime}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-accent mt-0.5" />
                    <div>
                      <p className="font-medium">Location</p>
                      <p className="text-sm text-muted-foreground">
                        {event.venue}, {event.city}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-accent mt-0.5" />
                    <div>
                      <p className="font-medium">Organizer</p>
                      <p className="text-sm text-muted-foreground">{event.organizer}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="glass-card p-6 rounded-xl">
                <h2 className="text-2xl font-heading font-semibold mb-4">About This Event</h2>
                <p className="text-muted-foreground leading-relaxed">{event.description}</p>
              </div>

              {/* Share */}
              <Button
                variant="outline"
                onClick={handleShare}
                className="w-full md:w-auto"
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share Event
              </Button>
            </div>

            {/* Ticket selection — type boxes with title, description, Buy now */}
            <div className="lg:col-span-1">
              <div className="glass-card p-6 rounded-xl sticky top-24">
                <h2 className="text-2xl font-heading font-semibold mb-6">Ticket selection</h2>

                <div className="space-y-4">
                  {event.ticketTypes.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="p-4 rounded-xl border border-border bg-background/50 space-y-3"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-semibold text-lg">{ticket.name}</h3>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            ${ticket.price} per ticket · {ticket.available > 0
                              ? `${ticket.available} available`
                              : "Sold out"}
                          </p>
                        </div>
                        <Badge variant={ticket.available > 0 ? "secondary" : "destructive"}>
                          {ticket.available > 0 ? `${ticket.available} left` : "Sold Out"}
                        </Badge>
                      </div>
                      <Button
                        size="sm"
                        className="w-full bg-primary hover:bg-primary/90"
                        disabled={ticket.available <= 0}
                        onClick={() => handleBuyNow(ticket.id)}
                      >
                        Buy now
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <TicketPurchaseWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        eventTitle={event.title}
        eventId={event.id}
        ticketTypes={event.ticketTypes}
        preselectedTicketId={wizardPreselectedTicketId}
      />

      <Footer />
    </div>
  );
}
