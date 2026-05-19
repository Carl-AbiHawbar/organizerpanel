import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { EventCard } from "@/components/EventCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "@/services/api";
import { mergeOrganizerAvatarsIntoEvents } from "@/lib/mergeOrganizerAvatars";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import {
  EXPLORE_FESTIVAL_CONCERT_CARD_FRAME,
  EXPLORE_FESTIVAL_CONCERT_CARD_STYLE,
} from "@/components/HomeEventsSection";

interface Event {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer: string;
  organizerAvatar?: string;
  category: string;
}

const INITIAL_DISPLAY = 9;

export default function Festivals() {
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
      const params = new URLSearchParams({ category: "festivals" });
      if (selectedCity !== "all") params.append("city", selectedCity);

      const [data, organizers] = await Promise.all([
        apiRequest<Event[]>(`/events?${params.toString()}`),
        apiRequest<{ name: string; logoUrl?: string | null }[]>("/organizers").catch(() => []),
      ]);
      setEvents(mergeOrganizerAvatarsIntoEvents(data, organizers));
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
      <div
        className="event-detail-nav-neon-sun event-detail-nav-neon-sun--explore event-detail-nav-neon-sun--pulse pointer-events-none fixed top-0 z-[49] hidden lg:block"
        aria-hidden
      />

      <div className="relative z-0 pb-12 pt-24 md:pt-20">
        <button
          type="button"
          onClick={() => navigate("/")}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4",
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
        <div className="container mx-auto px-4 pt-6 md:pt-1">
          <div className="max-md:contents md:mx-auto md:flex md:max-w-6xl md:flex-col md:space-y-7">
            <div className="mb-8 flex flex-col gap-2 md:mb-0 md:gap-3">
              <div
                className={cn(
                  "hidden w-full md:flex",
                  dir === "rtl" ? "justify-end" : "justify-start",
                )}
              >
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>
              <header className="space-y-2 md:space-y-2.5">
                <h1 className="text-4xl font-heading font-bold text-white text-balance">
                  {t("festivals.pageTitle")}
                </h1>
                <p className="text-white/70">
                  {t("festivals.subtitle")} — {events.length} {t("festivals.countLabel")}
                </p>
              </header>
            </div>

          {/* Filters */}
          <div className="glass-card explore-filters-shell mb-8 rounded-xl border border-white/10 p-4 md:mb-0">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="explore-search-field-wrap md:col-span-2 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/50" aria-hidden />
                <Input
                  placeholder={t("festivals.searchPlaceholder")}
                  aria-label={t("festivals.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/40"
                />
              </div>

              <div className="explore-search-field-wrap relative">
                <Select value={selectedCity} onValueChange={setSelectedCity}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white">
                    <SelectValue placeholder={t("festivals.city")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("festivals.allCities")}</SelectItem>
                    <SelectItem value="new-york">New York</SelectItem>
                    <SelectItem value="los-angeles">Los Angeles</SelectItem>
                    <SelectItem value="san-francisco">San Francisco</SelectItem>
                    <SelectItem value="chicago">Chicago</SelectItem>
                    <SelectItem value="miami">Miami</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Results — big cards (default EventCard), 4 per line, show 20 then "See more" */}
          {error ? (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">{error}</p>
              <p className="text-white/50 text-sm mt-2">Ensure the API server is running and MySQL is connected.</p>
              <Button onClick={() => fetchEvents()} className="mt-4" variant="outline">
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="rounded-xl overflow-hidden">
                  <div className="aspect-[4/3] bg-white/10 animate-pulse rounded-t-xl" />
                  <div className="p-3 space-y-2">
                    <div className="h-4 w-3/4 bg-white/10 rounded animate-pulse" />
                    <div className="h-3 w-1/2 bg-white/5 rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredEvents.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-6">
                {displayedEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    {...event}
                    cardClassName={EXPLORE_FESTIVAL_CONCERT_CARD_FRAME}
                    cardStyle={EXPLORE_FESTIVAL_CONCERT_CARD_STYLE}
                    showExpiredWhenPast
                  />
                ))}
              </div>
              {hasMore && (
                <div className="mt-10 flex justify-center md:mt-0">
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
                {t("festivals.noResults")}
              </p>
              <Button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCity("all");
                }}
                className="mt-4"
                variant="outline"
              >
                {t("festivals.clearFilters")}
              </Button>
            </div>
          )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
