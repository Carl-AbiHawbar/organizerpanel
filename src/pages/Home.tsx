import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { EventCard } from "@/components/EventCard";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { HeroSection } from "@/components/HeroSection";
import { Button } from "@/components/ui/button";
import { Shield, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";
import { useLanguage } from "@/contexts/LanguageContext";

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
  const { t } = useLanguage();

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
    <div className="min-h-screen">
      <Navigation />

      {/* DARK SECTION - Hero + Popular Events */}
      <div className="bg-[#0a0a0a]">
        {/* Hero Section */}
        <HeroSection />

        {/* Popular Events Section - exactly like shotgun */}
        <section className="py-20">
          <div className="container mx-auto px-4 lg:px-8">
            {/* Section heading - exactly like shotgun */}
            <div className="flex items-center gap-3 mb-16">
              <h2 className="font-heading text-[20px] md:text-[24px] text-white tracking-[0.02em]">
                POPULAR EVENTS IN
              </h2>
              <button className="flex items-center gap-2 font-heading text-[20px] md:text-[24px] text-white tracking-[0.02em] hover:opacity-80 transition-opacity">
                <img 
                  src="https://flagcdn.com/w40/lb.png" 
                  alt="Lebanon" 
                  className="w-6 h-6 rounded-full object-cover"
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
              <div className="text-center py-24">
                <p className="text-zinc-500 text-[15px]">
                  No upcoming events in{" "}
                  <span className="inline-flex items-center gap-1.5">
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

            {/* View All Cities button - exactly like shotgun */}
            <div className="text-center mt-20">
              <Link to="/events">
                <Button 
                  variant="outline"
                  className="rounded-full h-11 border-zinc-700 text-white bg-transparent hover:bg-zinc-800 hover:text-white px-8 text-[13px] tracking-wide"
                >
                  VIEW ALL CITIES
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* WHITE SECTION - Featured carousel and below */}
      <div className="bg-white">
        {/* Featured Carousel */}
        <section className="py-16">
          <div className="container mx-auto px-4 lg:px-8">
            <FeaturedCarousel />
          </div>
        </section>

        {/* Security Banner - light theme */}
        <section className="py-8">
          <div className="container mx-auto px-4 lg:px-8">
            <div className="bg-zinc-100 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-500/10 rounded-full">
                  <Shield className="h-8 w-8 text-emerald-500" />
                </div>
                <div>
                  <h3 className="font-heading text-[14px] text-zinc-900">{t("security.title")}</h3>
                  <p className="text-zinc-500 text-[13px]">{t("security.description")}</p>
                </div>
              </div>
              <Link to="/authenticity">
                <Button variant="outline" size="sm" className="rounded-full border-zinc-300 text-zinc-900 bg-transparent hover:bg-zinc-200">
                  {t("security.learnMore")}
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16">
          <div className="container mx-auto px-4 lg:px-8">
            <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 md:p-12 text-center">
              <h2 className="font-heading text-[22px] md:text-[26px] mb-4 text-white">
                READY TO HOST YOUR OWN EVENT?
              </h2>
              <p className="text-white/70 mb-6 max-w-2xl mx-auto text-[14px]">
                {t("cta.description")}
              </p>
              <Link to="/vendor/auth">
                <Button size="lg" className="bg-white text-zinc-900 hover:bg-zinc-100 rounded-full px-8 h-12 text-[13px] font-medium">
                  {t("cta.button")}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}