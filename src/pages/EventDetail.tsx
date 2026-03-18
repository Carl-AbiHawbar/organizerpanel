import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Share2, Clock, DollarSign } from "lucide-react";
import { useParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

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

export default function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTickets, setSelectedTickets] = useState<Record<string, number>>({});
  const { toast } = useToast();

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
    } catch (error) {
      toast({
        title: "Error loading event",
        description: "Using sample data for demonstration",
        variant: "destructive",
      });
      // Sample data
      setEvent({
        id: eventId,
        title: "Summer Music Festival 2025",
        description: "Join us for an unforgettable evening of music, featuring top artists from around the world. Experience the magic of live performances under the stars with amazing sound and lighting. Food and beverages will be available. This is an outdoor event, so dress comfortably!",
        image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200",
        date: "2025-07-15T20:00:00",
        venue: "Central Park",
        city: "New York",
        organizer: "LiveNation",
        category: "Concerts",
        ticketTypes: [
          { id: "1", name: "General Admission", price: 75, available: 450, capacity: 500 },
          { id: "2", name: "VIP", price: 150, available: 25, capacity: 50 },
          { id: "3", name: "Early Bird", price: 60, available: 0, capacity: 100 },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQuantityChange = (ticketId: string, change: number) => {
    setSelectedTickets((prev) => {
      const current = prev[ticketId] || 0;
      const newValue = Math.max(0, current + change);
      return { ...prev, [ticketId]: newValue };
    });
  };

  const getTotalAmount = () => {
    if (!event) return 0;
    return Object.entries(selectedTickets).reduce((total, [ticketId, quantity]) => {
      const ticket = event.ticketTypes.find((t) => t.id === ticketId);
      return total + (ticket?.price || 0) * quantity;
    }, 0);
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
        <Navigation />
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
        <Navigation />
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

  const totalAmount = getTotalAmount();
  const formattedDate = format(new Date(event.date), "EEEE, MMMM dd, yyyy");
  const formattedTime = format(new Date(event.date), "hh:mm a");

  return (
    <div className="min-h-screen">
      <Navigation />

      <div className="pt-24 pb-12">
        <div className="container mx-auto px-4">
          {/* Hero Image */}
          <div className="relative h-96 rounded-2xl overflow-hidden mb-8">
            <img
              src={event.image}
              alt={event.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <Badge className="mb-4 bg-primary/20 text-primary border-primary/30">
                {event.category}
              </Badge>
              <h1 className="text-4xl md:text-5xl font-heading font-bold mb-2">
                {event.title}
              </h1>
              <p className="text-lg text-muted-foreground">by {event.organizer}</p>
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

            {/* Ticket Sidebar */}
            <div className="lg:col-span-1">
              <div className="glass-card p-6 rounded-xl sticky top-24">
                <h2 className="text-2xl font-heading font-semibold mb-6">Select Tickets</h2>

                <div className="space-y-4 mb-6">
                  {event.ticketTypes.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="p-4 rounded-lg bg-background/50 border border-border"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-medium">{ticket.name}</p>
                          <p className="text-sm text-success font-medium">
                            ${ticket.price}
                          </p>
                        </div>
                        <Badge variant={ticket.available > 0 ? "secondary" : "destructive"}>
                          {ticket.available > 0
                            ? `${ticket.available} left`
                            : "Sold Out"}
                        </Badge>
                      </div>

                      {ticket.available > 0 && (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleQuantityChange(ticket.id, -1)}
                            disabled={!selectedTickets[ticket.id]}
                          >
                            -
                          </Button>
                          <span className="w-12 text-center">
                            {selectedTickets[ticket.id] || 0}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleQuantityChange(ticket.id, 1)}
                            disabled={
                              (selectedTickets[ticket.id] || 0) >= ticket.available
                            }
                          >
                            +
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {totalAmount > 0 && (
                  <div className="mb-6 p-4 rounded-lg bg-primary/10 border border-primary/20">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-muted-foreground">Total Amount</span>
                      <span className="text-2xl font-heading font-bold text-primary">
                        ${totalAmount}
                      </span>
                    </div>
                  </div>
                )}

                <Link to={totalAmount > 0 ? "/vendor/auth" : "#"}>
                  <Button
                    size="lg"
                    className="w-full bg-primary hover:bg-primary/90"
                    disabled={totalAmount === 0}
                  >
                    <DollarSign className="mr-2 h-5 w-5" />
                    Get Tickets
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
