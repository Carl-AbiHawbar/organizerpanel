import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { EventCard } from "@/components/EventCard";
import { HeroSection } from "@/components/HeroSection";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";

interface Event {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer: string;
}

export default function Home() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeaturedEvents();
  }, []);

  const fetchFeaturedEvents = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<Event[]>('/events?featured=true');
      setEvents(data);
    } catch (error) {
      setEvents([
        {
          id: "1",
          title: "Summer Music Festival 2025",
          image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800",
          date: "2025-07-15T20:00:00",
          venue: "Central Park",
          city: "New York",
          startingPrice: 75,
          organizer: "LiveNation",
        },
        {
          id: "2",
          title: "Tech Conference 2025",
          image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800",
          date: "2025-06-20T09:00:00",
          venue: "Convention Center",
          city: "San Francisco",
          startingPrice: 299,
          organizer: "TechEvents Inc",
        },
        {
          id: "3",
          title: "Comedy Night Special",
          image: "https://images.unsplash.com/photo-1527224857830-43a7acc85260?w=800",
          date: "2025-05-28T19:30:00",
          venue: "Comedy Club",
          city: "Los Angeles",
          startingPrice: 35,
          organizer: "Laugh Factory",
        },
        {
          id: "4",
          title: "Art & Wine Evening",
          image: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=800",
          date: "2025-06-05T18:00:00",
          venue: "Modern Art Gallery",
          city: "Miami",
          startingPrice: 65,
          organizer: "Art Collective",
        },
        {
          id: "5",
          title: "Electronic Dance Night",
          image: "https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0?w=800",
          date: "2025-06-15T22:00:00",
          venue: "Club Pulse",
          city: "Las Vegas",
          startingPrice: 45,
          organizer: "NightLife Events",
        },
        {
          id: "6",
          title: "Startup Pitch Competition",
          image: "https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=800",
          date: "2025-07-01T10:00:00",
          venue: "Innovation Hub",
          city: "Austin",
          startingPrice: 0,
          organizer: "Startup Austin",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Navigation />

      {/* Hero Section */}
      <HeroSection />

      {/* Popular Events Section */}
      <section className="py-16 bg-[#0a0a0a]">
        <div className="container mx-auto px-4 lg:px-8">
          {/* Section heading */}
          <div className="flex items-center gap-3 mb-12">
            <h2 className="font-heading text-[20px] md:text-[22px] text-white tracking-[0.02em]">
              POPULAR EVENTS IN
            </h2>
            <button className="flex items-center gap-2 font-heading text-[20px] md:text-[22px] text-white tracking-[0.02em] hover:opacity-70 transition-opacity">
              <img 
                src="https://flagcdn.com/w40/lb.png" 
                alt="Lebanon" 
                className="w-5 h-5 rounded-full object-cover"
              />
              LEBANON
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Events grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-zinc-900 rounded-xl h-72 animate-pulse" />
              ))}
            </div>
          ) : events.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {events.map((event) => (
                <EventCard key={event.id} {...event} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20">
              <p className="text-zinc-500 text-[15px]">
                No upcoming events in{" "}
                <span className="inline-flex items-center gap-1">
                  <img 
                    src="https://flagcdn.com/w40/lb.png" 
                    alt="Lebanon" 
                    className="w-4 h-4 rounded-full object-cover"
                  />
                  Lebanon
                </span>
              </p>
            </div>
          )}

          {/* View All Cities button */}
          <div className="text-center mt-16">
            <Link to="/events">
              <Button 
                variant="outline"
                className="rounded-full h-10 border-zinc-700 text-white bg-transparent hover:bg-zinc-800 px-6 text-[13px] tracking-wide"
              >
                VIEW ALL CITIES
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Artists Section */}
      <FeaturedArtists />

      {/* App Promo Section */}
      <AppPromoSection />

      {/* Organizer Section */}
      <OrganizerSection />

      <Footer />
    </div>
  );
}