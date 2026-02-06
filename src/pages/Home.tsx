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
  const [selectedCategory, setSelectedCategory] = useState("all");
  const { t } = useLanguage();

  const categories = [
    { key: "all", label: t("category.all") },
    { key: "concerts", label: t("category.concerts") },
    { key: "nightlife", label: t("category.nightlife") },
    { key: "workshops", label: t("category.workshops") },
    { key: "sports", label: t("category.sports") },
    { key: "theater", label: t("category.theater") },
    { key: "comedy", label: t("category.comedy") },
  ];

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
    <div className="min-h-screen bg-black">
      <Navigation />

      {/* Hero Section - Shotgun style */}
      <HeroSection />

      {/* Popular Events Section - Dark background continuing from hero */}
      <section className="bg-black py-16">
        <div className="container mx-auto px-4">
          {/* Section heading - Shotgun style */}
          <div className="flex items-center gap-3 mb-10">
            <h2 className="font-heading text-2xl md:text-3xl text-white tracking-wide">
              POPULAR EVENTS IN
            </h2>
            <button className="flex items-center gap-2 font-heading text-2xl md:text-3xl text-white tracking-wide hover:text-white/80 transition-colors">
              <span className="text-2xl">🇱🇧</span>
              LEBANON
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* Categories */}
          <div className="flex flex-wrap gap-3 mb-10">
            {categories.map((category) => (
              <Button
                key={category.key}
                variant="outline"
                onClick={() => setSelectedCategory(category.key)}
                className={`rounded-full border-white/20 ${
                  selectedCategory === category.key
                    ? "bg-white text-black hover:bg-white/90"
                    : "bg-transparent text-white hover:bg-white/10"
                }`}
              >
                {category.label}
              </Button>
            ))}
          </div>

          {/* Events grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-zinc-800 rounded-xl h-80 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((event) => (
                <EventCard key={event.id} {...event} />
              ))}
            </div>
          )}

          {/* View All Cities button - Shotgun style */}
          <div className="text-center mt-12">
            <Link to="/events">
              <Button 
                variant="outline"
                className="rounded-full border-white/30 text-white hover:bg-white/10 px-8"
              >
                VIEW ALL CITIES
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Transition to light section */}
      <div className="h-24 bg-gradient-to-b from-black to-background" />

      {/* Featured Carousel Section - Light background */}
      <section className="bg-background py-12">
        <div className="container mx-auto px-4">
          <FeaturedCarousel />
        </div>
      </section>

      {/* Security Banner */}
      <section className="bg-background py-8">
        <div className="container mx-auto px-4">
          <div className="bg-muted/50 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-success/10 rounded-full">
                <Shield className="h-8 w-8 text-success" />
              </div>
              <div>
                <h3 className="font-heading text-lg">{t("security.title")}</h3>
                <p className="text-muted-foreground text-sm">{t("security.description")}</p>
              </div>
            </div>
            <Link to="/authenticity">
              <Button variant="outline" size="sm" className="rounded-full">
                {t("security.learnMore")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-background py-16">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-accent rounded-3xl p-8 md:p-12 text-center text-white">
            <h2 className="font-heading text-3xl md:text-4xl mb-4">
              {t("cta.title").toUpperCase()}
            </h2>
            <p className="text-white/80 mb-6 max-w-2xl mx-auto">
              {t("cta.description")}
            </p>
            <Link to="/vendor/auth">
              <Button size="lg" className="bg-white text-primary hover:bg-white/90 rounded-full px-8">
                {t("cta.button")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}