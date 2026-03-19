import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { EventCard } from "@/components/EventCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { apiRequest } from "@/services/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HomeEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer?: string;
}

const FALLBACK_EVENTS: HomeEvent[] = [
  {
    id: "1",
    title: "Summer Music Festival 2025",
    image: "/Hero-Banners-all/hero-banner-1.jpg",
    date: "2025-07-15T20:00:00",
    venue: "Central Park",
    city: "New York",
    startingPrice: 75,
    organizer: "Tazaker",
  },
  {
    id: "2",
    title: "Tech Innovation Summit",
    image: "/Hero-Banners-all/hero-banner-2.jpg",
    date: "2025-06-20T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
    startingPrice: 299,
    organizer: "Tazaker",
  },
  {
    id: "3",
    title: "Night Jazz Experience",
    image: "/Hero-Banners-all/hero-banner-3.jpg",
    date: "2025-05-28T21:00:00",
    venue: "Blue Note Club",
    city: "Los Angeles",
    startingPrice: 55,
    organizer: "Tazaker",
  },
  {
    id: "4",
    title: "World Food Festival",
    image: "/Hero-Banners-all/hero-banner-4.jpg",
    date: "2025-08-10T11:00:00",
    venue: "City Square",
    city: "Chicago",
    startingPrice: 25,
    organizer: "Tazaker",
  },
  {
    id: "5",
    title: "Featured Event",
    image: "/Hero-Banners-all/hero-banner-5.jpg",
    date: "2025-09-01T19:00:00",
    venue: "Main Stage",
    city: "Tazaker",
    startingPrice: 50,
    organizer: "Tazaker",
  },
  {
    id: "6",
    title: "Electronic Nights",
    image: "/Hero-Banners-all/hero-banner-2.jpg",
    date: "2025-10-12T22:00:00",
    venue: "Warehouse District",
    city: "Berlin",
    startingPrice: 45,
    organizer: "Tazaker",
  },
  {
    id: "7",
    title: "Indie Live Sessions",
    image: "/Hero-Banners-all/hero-banner-3.jpg",
    date: "2025-11-05T20:30:00",
    venue: "The Loft",
    city: "London",
    startingPrice: 35,
    organizer: "Tazaker",
  },
  {
    id: "8",
    title: "Sunset Beach Party",
    image: "/Hero-Banners-all/hero-banner-4.jpg",
    date: "2025-08-24T16:00:00",
    venue: "Coastal Arena",
    city: "Barcelona",
    startingPrice: 60,
    organizer: "Tazaker",
  },
  {
    id: "9",
    title: "Classical Evening",
    image: "/Hero-Banners-all/hero-banner-1.jpg",
    date: "2025-12-01T19:00:00",
    venue: "Symphony Hall",
    city: "Vienna",
    startingPrice: 89,
    organizer: "Tazaker",
  },
];

const MAX_FETCH = 12;

type Layout = "mobile" | "tablet" | "desktop";

function useEventsSectionLayout(): Layout {
  const [layout, setLayout] = useState<Layout>(() => {
    if (typeof window === "undefined") return "desktop";
    const w = window.innerWidth;
    if (w < 640) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  });

  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      if (w < 640) setLayout("mobile");
      else if (w < 1024) setLayout("tablet");
      else setLayout("desktop");
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return layout;
}

function initialVisibleCount(layout: Layout, total: number): number {
  if (layout === "desktop") return total;
  if (layout === "tablet") return Math.min(4, total);
  return Math.min(2, total);
}

export function HomeEventsSection() {
  const { t } = useLanguage();
  const layout = useEventsSectionLayout();
  const [events, setEvents] = useState<HomeEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mql.matches);
    const fn = () => setReduceMotion(mql.matches);
    mql.addEventListener("change", fn);
    return () => mql.removeEventListener("change", fn);
  }, []);

  useEffect(() => {
    if (layout === "desktop") setExpanded(false);
  }, [layout]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiRequest<HomeEvent[]>("/events");
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setEvents(list.length > 0 ? list.slice(0, MAX_FETCH) : FALLBACK_EVENTS.slice(0, MAX_FETCH));
      } catch {
        if (!cancelled) setEvents(FALLBACK_EVENTS.slice(0, MAX_FETCH));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const initial = initialVisibleCount(layout, events.length);
  const needsShowMore = layout !== "desktop" && events.length > initial;
  const primaryEvents = needsShowMore ? events.slice(0, initial) : events;
  const extraEvents = needsShowMore ? events.slice(initial) : [];
  const extraCount = extraEvents.length;

  const staggerMs = reduceMotion ? 0 : 55;
  const collapseStaggerMs = reduceMotion ? 0 : 35;

  const cardMotion = useCallback(
    (index: number, isExtra: boolean) => {
      if (!isExtra || !needsShowMore) return {};
      const forward = expanded;
      const i = index;
      const maxI = Math.max(extraCount - 1, 0);
      const delayIn = forward ? i * staggerMs : (maxI - i) * collapseStaggerMs;
      const duration = reduceMotion ? 80 : 420;
      return {
        opacity: forward ? 1 : 0,
        transform: forward ? "translateY(0) scale(1)" : "translateY(14px) scale(0.98)",
        transition: `opacity ${duration}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        transitionDelay: `${delayIn}ms`,
      } as React.CSSProperties;
    },
    [expanded, extraCount, needsShowMore, reduceMotion, staggerMs, collapseStaggerMs]
  );

  const gridClass =
    "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 max-w-6xl mx-auto";

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 md:mb-8 max-w-6xl mx-auto">
        <div className="text-center sm:text-left">
          <h2 className="font-heading text-[18px] sm:text-[20px] md:text-[22px] text-white tracking-[0.02em]">
            {t("section.upcomingEvents")}
          </h2>
          <p className="text-white/50 text-[13px] sm:text-[14px] font-light mt-1 max-w-xl mx-auto sm:mx-0">
            {t("section.upcomingEventsDesc")}
          </p>
        </div>
        <Link to="/events" className="shrink-0 self-center sm:self-auto">
          <Button
            variant="outline"
            className="rounded-full border-white/20 text-[#f5f0e6] bg-white/5 hover:bg-white/10 hover:text-white text-sm h-10 px-5"
          >
            {t("section.viewAll")}
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className={gridClass}>
          {Array.from({ length: layout === "mobile" ? 2 : 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl overflow-hidden border border-white/10 bg-white/[0.03] animate-pulse"
            >
              <div className="aspect-[4/3] bg-white/10" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-white/10 rounded w-3/4" />
                <div className="h-3 bg-white/5 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : needsShowMore ? (
        <div className="max-w-6xl mx-auto space-y-0">
          <div className={gridClass}>
            {primaryEvents.map((event) => (
              <EventCard
                key={event.id}
                id={event.id}
                title={event.title}
                image={event.image}
                date={event.date}
                venue={event.venue}
                city={event.city}
                startingPrice={event.startingPrice}
              />
            ))}
          </div>

          {/* Animated reveal: grid-template-rows 0fr → 1fr */}
          <div
            className={cn(
              "grid transition-[grid-template-rows] ease-out will-change-[grid-template-rows]",
              reduceMotion ? "duration-150" : "duration-500"
            )}
            style={{ gridTemplateRows: expanded ? "1fr" : "0fr" }}
            aria-hidden={!expanded}
          >
            <div className="min-h-0 overflow-hidden">
              <div className={cn(gridClass, "pt-4 md:pt-5")}>
                {extraEvents.map((event, i) => (
                  <div key={event.id} style={cardMotion(i, true)}>
                    <EventCard
                      id={event.id}
                      title={event.title}
                      image={event.image}
                      date={event.date}
                      venue={event.venue}
                      city={event.city}
                      startingPrice={event.startingPrice}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-center mt-6 sm:mt-8">
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className={cn(
                "inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-medium text-[#f5f0e6]",
                "shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]"
              )}
              style={{
                background:
                  "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
              }}
              aria-expanded={expanded}
            >
              <span>
                {expanded
                  ? t("common.showLess")
                  : t("common.showMore") + (extraCount > 0 ? ` (${extraCount})` : "")}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-500 ease-out",
                  expanded && "rotate-180"
                )}
                aria-hidden
              />
            </button>
          </div>
        </div>
      ) : (
        <div className={gridClass}>
          {events.map((event) => (
            <EventCard
              key={event.id}
              id={event.id}
              title={event.title}
              image={event.image}
              date={event.date}
              venue={event.venue}
              city={event.city}
              startingPrice={event.startingPrice}
            />
          ))}
        </div>
      )}
    </div>
  );
}
