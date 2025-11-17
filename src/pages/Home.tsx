import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { EventCard } from "@/components/EventCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Sparkles, Calendar, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";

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

const categories = [
  "All Events",
  "Concerts",
  "Nightlife",
  "Workshops",
  "Sports",
  "Theater",
  "Comedy",
];

export default function Home() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All Events");
  const { toast } = useToast();

  useEffect(() => {
    fetchFeaturedEvents();
  }, []);

  const fetchFeaturedEvents = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<Event[]>('/events?featured=true');
      setEvents(data);
    } catch (error) {
      toast({
        title: "Error loading events",
        description: "Using sample data for demonstration",
        variant: "destructive",
      });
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
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navigation />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-transparent" />
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm text-primary font-medium">Discover Amazing Events</span>
            </div>

            <h1 className="text-5xl md:text-7xl font-heading font-bold leading-tight">
              Discover & Book{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Events
              </span>{" "}
              Around You
            </h1>

            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              From concerts to workshops, find and book tickets for the best experiences in your city.
            </p>

            {/* Search Bar */}
            <div className="max-w-2xl mx-auto glass-card p-2 rounded-2xl flex flex-col md:flex-row gap-2">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Search events, artists, venues..."
                  className="pl-12 bg-background/50 border-0 h-12"
                />
              </div>
              <Button size="lg" className="bg-primary hover:bg-primary/90 h-12 px-8">
                Search
              </Button>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link to="/events">
                <Button size="lg" className="bg-primary hover:bg-primary/90 px-8">
                  <Calendar className="mr-2 h-5 w-5" />
                  Browse Events
                </Button>
              </Link>
              <Link to="/organizers">
                <Button size="lg" variant="outline" className="px-8">
                  <Users className="mr-2 h-5 w-5" />
                  Create an Event
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container mx-auto px-4 py-8">
        <div className="flex flex-wrap gap-3 justify-center">
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              onClick={() => setSelectedCategory(category)}
              className={
                selectedCategory === category
                  ? "bg-primary hover:bg-primary/90"
                  : ""
              }
            >
              {category}
            </Button>
          ))}
        </div>
      </section>

      {/* Featured Events */}
      <section className="container mx-auto px-4 py-12">
        <div className="mb-8">
          <h2 className="text-3xl font-heading font-bold mb-2">Featured Events</h2>
          <p className="text-muted-foreground">Don't miss out on these amazing experiences</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card rounded-xl h-96 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <EventCard key={event.id} {...event} />
            ))}
          </div>
        )}

        <div className="text-center mt-12">
          <Link to="/events">
            <Button size="lg" variant="outline">
              View All Events
            </Button>
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
