import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { apiRequest } from "@/services/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { OptimizedImg } from "@/components/OptimizedImg";
import { getEventImage } from "@/config/media";

interface Event {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer: string;
  category: string;
}

const INITIAL_DISPLAY = 20;

export default function Organizers() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_DISPLAY);
  const navigate = useNavigate();
  const { t, dir } = useLanguage();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [selectedCity]);

  useEffect(() => {
    setVisibleCount(INITIAL_DISPLAY);
  }, [searchQuery, selectedCity]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ category: "organizers" });
      if (selectedCity !== "all") params.append("city", selectedCity);

      const data = await apiRequest<Event[]>(`/events?${params.toString()}`);
      setEvents(data);
    } catch (err) {
      setEvents([]);
      setError(err instanceof Error ? err.message : "Failed to load from database");
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = events.filter(
    (event) =>
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.venue.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displayedEvents = filteredEvents.slice(0, visibleCount);
  const hasMore = visibleCount < filteredEvents.length;

  return (
    <div className="min-h-screen bg-black">
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="pt-24 pb-12 relative z-0">
        <button
          type="button"
          onClick={() => navigate("/")}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/10 hover:text-white transition-colors",
            dir === "rtl" ? "right-4" : "left-4"
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
        <div className="container mx-auto px-4 pt-6">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-heading font-bold mb-2 text-white">
              {t("organizers.pageTitle")}
            </h1>
            <p className="text-white/70">
              {t("organizers.subtitle")} — {events.length} {t("organizers.countLabel")}
            </p>
          </div>

          {/* Filters */}
          <div className="glass-card p-4 rounded-xl mb-8 border border-white/10">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/50" aria-hidden />
                <Input
                  placeholder={t("organizers.searchPlaceholder")}
                  aria-label={t("organizers.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/40"
                />
              </div>

              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white">
                  <SelectValue placeholder={t("organizers.city")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("organizers.allCities")}</SelectItem>
                  <SelectItem value="new-york">New York</SelectItem>
                  <SelectItem value="los-angeles">Los Angeles</SelectItem>
                  <SelectItem value="san-francisco">San Francisco</SelectItem>
                  <SelectItem value="chicago">Chicago</SelectItem>
                  <SelectItem value="miami">Miami</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Results — 4 per line, show 20 then "See more" */}
          {error ? (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">{error}</p>
              <p className="text-white/50 text-sm mt-2">Ensure the API server is running and MySQL is connected.</p>
              <Button onClick={() => fetchEvents()} className="mt-4" variant="outline">
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/10 animate-pulse" />
                  <div className="mt-2 h-3 w-16 bg-white/10 rounded animate-pulse" />
                  <div className="mt-1 h-2 w-12 bg-white/5 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : filteredEvents.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
                {displayedEvents.map((event) => (
                  <Link
                    key={event.id}
                    to={`/organizers/${event.id}`}
                    state={{ name: event.organizer, image: getEventImage(event.image) }}
                    className="block group text-center"
                  >
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full overflow-hidden ring-2 ring-white/10 group-hover:ring-primary transition-all duration-300 group-hover:scale-105">
                      <OptimizedImg
                        src={getEventImage(event.image)}
                        alt={event.organizer}
                        sizes="96px"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                    <h3 className="font-heading text-[10px] sm:text-[11px] text-white leading-tight line-clamp-2 mt-2">
                      {event.organizer.toUpperCase()}
                    </h3>
                    <p className="text-[9px] sm:text-[10px] text-zinc-500 font-light truncate mt-0.5">
                      {event.venue} • {event.city}
                    </p>
                  </Link>
                ))}
              </div>
              {hasMore && (
                <div className="flex justify-center mt-10">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => Math.min(c + INITIAL_DISPLAY, filteredEvents.length))}
                    className="px-6 py-3 rounded-full text-sm font-medium text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300"
                    style={{
                      background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
                    }}
                  >
                    {t("common.showMore")}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">
                {t("organizers.noResults")}
              </p>
              <Button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCity("all");
                }}
                className="mt-4"
                variant="outline"
              >
                {t("organizers.clearFilters")}
              </Button>
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
