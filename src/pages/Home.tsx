import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { EventCard } from "@/components/EventCard";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { HeroSection } from "@/components/HeroSection";
import { TicketShowcase } from "@/components/TicketShowcase";
import { Button } from "@/components/ui/button";
import { Calendar, Shield } from "lucide-react";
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
      // Sample data for demonstration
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
    <div className="min-h-screen bg-background">
      <Navigation />

      {/* Hero Section with Gradient Background */}
      <HeroSection />

      {/* 3D Ticket Showcase Section */}
      <TicketShowcase />

      {/* Featured Carousel Section */}
      <section className="py-8">
        <div className="container mx-auto px-4">
          <FeaturedCarousel />
        </div>
      </section>

      {/* Categories */}
      <section className="container mx-auto px-4 py-6">
        <div className="flex flex-wrap gap-3 justify-center">
          {categories.map((category) => (
            <Button
              key={category.key}
              variant={selectedCategory === category.key ? "default" : "outline"}
              onClick={() => setSelectedCategory(category.key)}
              className={
                selectedCategory === category.key
                  ? "bg-primary hover:bg-primary/90 text-white"
                  : "border-border hover:border-primary hover:text-primary"
              }
            >
              {category.label}
            </Button>
          ))}
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="container mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-heading mb-2">{t("section.upcomingEvents")}</h2>
            <p className="text-muted-foreground">{t("section.upcomingEventsDesc")}</p>
          </div>
          <Link to="/events">
            <Button variant="outline" className="hidden md:flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {t("section.viewAll")}
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="glass-card rounded-xl h-80 animate-pulse bg-muted" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <EventCard key={event.id} {...event} />
            ))}
          </div>
        )}

        <div className="text-center mt-12 md:hidden">
          <Link to="/events">
            <Button size="lg" variant="outline">
              {t("section.viewAll")}
            </Button>
          </Link>
        </div>
      </section>

      {/* Security Banner */}
      <section className="py-8">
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
              <Button variant="outline" size="sm">
                {t("security.learnMore")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-accent rounded-3xl p-8 md:p-12 text-center text-white">
            <h2 className="text-3xl md:text-4xl font-heading mb-4">
              {t("cta.title")}
            </h2>
            <p className="text-white/80 mb-6 max-w-2xl mx-auto">
              {t("cta.description")}
            </p>
            <Link to="/vendor/auth">
              <Button size="lg" className="bg-white text-primary hover:bg-white/90">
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