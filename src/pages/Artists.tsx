import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "@/services/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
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

const INITIAL_DISPLAY = 15;

export default function Artists() {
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
      const params = new URLSearchParams({ category: "artists" });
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
      <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />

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
              {t("artists.pageTitle")}
            </h1>
            <p className="text-white/70">
              {t("artists.subtitle")} — {events.length} {t("artists.countLabel")}
            </p>
          </div>

          {/* Filters */}
          <div className="glass-card p-4 rounded-xl mb-8 border border-white/10">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/50" aria-hidden />
                <Input
                  placeholder={t("artists.searchPlaceholder")}
                  aria-label={t("artists.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/40"
                />
              </div>

              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white">
                  <SelectValue placeholder={t("artists.city")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("artists.allCities")}</SelectItem>
                  <SelectItem value="new-york">New York</SelectItem>
                  <SelectItem value="los-angeles">Los Angeles</SelectItem>
                  <SelectItem value="san-francisco">San Francisco</SelectItem>
                  <SelectItem value="chicago">Chicago</SelectItem>
                  <SelectItem value="miami">Miami</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Results — same card style as main page Featured Artists: portrait 2/3, max-w-[200px] */}
          {error ? (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">{error}</p>
              <p className="text-white/50 text-sm mt-2">Ensure the API server is running and MySQL is connected.</p>
              <Button onClick={() => fetchEvents()} className="mt-4" variant="outline">
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5 lg:gap-6 max-w-6xl mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-full aspect-[2/3] max-w-[200px] mx-auto rounded-xl sm:rounded-2xl bg-white/10 animate-pulse" />
                  <div className="mt-2 h-4 w-20 bg-white/10 rounded animate-pulse" />
                  <div className="mt-1 h-3 w-16 bg-white/5 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : filteredEvents.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5 lg:gap-6 max-w-6xl mx-auto">
                {displayedEvents.map((event) => (
                  <Link
                    key={event.id}
                    to={`/artists/${event.id}`}
                    state={{ name: event.title, image: getEventImage(event.image) }}
                    className="group block min-w-0"
                  >
                    <div className="relative w-full aspect-[2/3] max-w-[200px] mx-auto rounded-xl sm:rounded-2xl overflow-hidden transition-all duration-500">
                      <div className="absolute inset-0 rounded-2xl border border-white/10 group-hover:border-primary z-10 pointer-events-none transition-colors duration-300" />
                      <img
                        src={getEventImage(event.image)}
                        alt={event.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end p-3 sm:p-4 pb-1.5 sm:pb-2 z-10">
                        <p className="text-white font-semibold text-[14px] sm:text-[15px] text-center line-clamp-2">
                          {event.title}
                        </p>
                        <p className="text-zinc-400 text-[12px] sm:text-[13px] font-light text-center mt-1 truncate w-full">
                          {event.venue} • {event.city}
                        </p>
                      </div>
                    </div>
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
                {t("artists.noResults")}
              </p>
              <Button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCity("all");
                }}
                className="mt-4"
                variant="outline"
              >
                {t("artists.clearFilters")}
              </Button>
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
