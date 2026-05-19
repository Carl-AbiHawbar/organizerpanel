/**
 * HOME UPCOMING EVENTS ΓÇö Desktop card frame (`UPCOMING_CARD_FRAME`) is part of the locked home fold peek.
 * Do not change desktop styling without override; see `.cursor/rules/home-desktop-hero-lock.mdc`.
 */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { EventCard } from "@/components/EventCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { apiRequest } from "@/services/api";
import { mergeOrganizerAvatarsIntoEvents } from "@/lib/mergeOrganizerAvatars";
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
  organizerAvatar?: string;
  category?: string | null;
  /** Derived client-side for home filter chips */
  tags: string[];
}

const IMG_V = "?v=3";
const img = (n: number) => `/media/hero-banners/hero-banner-${n}.png${IMG_V}`;
/** Demo / offline fallback when organizer name is not in DB */
const FALLBACK_ORGANIZER_AVATAR = "/media/navigation/explore-dropdown/exploreDD-org(orange).jpg";

/** Small filter bubbles above the grid; `id` matches `HomeEvent.tags` entries */
const EVENT_FILTER_CHIPS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "techno", label: "Techno" },
  { id: "house", label: "House" },
  { id: "afro", label: "Afro" },
  { id: "comedy", label: "Comedy" },
  { id: "theater", label: "Theater" },
  { id: "dance", label: "Dance" },
  { id: "concert", label: "Concert" },
  { id: "festival", label: "Festival" },
  { id: "jazz", label: "Jazz" },
  { id: "indie", label: "Indie" },
  { id: "underground", label: "Underground" },
];

function inferEventTags(event: {
  title: string;
  venue?: string;
  category?: string | null;
}): string[] {
  const tags = new Set<string>();
  const t = `${event.title} ${event.venue ?? ""}`.toLowerCase();
  const cat = (event.category || "").toLowerCase();

  if (cat === "concerts") tags.add("concert");
  if (cat === "festivals") tags.add("festival");
  if (cat === "artists") tags.add("live");
  if (cat === "organizers") tags.add("live");

  if (t.includes("techno") || t.includes("warehouse") || t.includes("electronic")) tags.add("techno");
  if (t.includes("house") && !t.includes("warehouse")) tags.add("house");
  if (t.includes("afro")) tags.add("afro");
  if (t.includes("comedy") || t.includes("stand-up") || t.includes("stand up")) tags.add("comedy");
  if (t.includes("theater") || t.includes("theatre") || t.includes("broadway")) tags.add("theater");
  if (t.includes("ballet") || t.includes("choreo") || (t.includes("dance") && !t.includes("dancefloor")))
    tags.add("dance");
  if (t.includes("jazz")) tags.add("jazz");
  if (t.includes("indie")) tags.add("indie");
  if (t.includes("festival") || t.includes("food")) tags.add("festival");
  if (t.includes("classical") || t.includes("symphony") || t.includes("orchestra")) tags.add("concert");
  if (t.includes("summit") || t.includes("innovation") || t.includes("featured")) tags.add("live");
  if (t.includes("warehouse") || t.includes("afterhours")) tags.add("underground");
  if (t.includes("beach") || t.includes("sunset")) tags.add("festival");

  if (tags.size === 0) tags.add("live");
  return [...tags];
}

function withTags<T extends { title: string; venue?: string; category?: string | null }>(e: T): T & { tags: string[] } {
  return { ...e, tags: inferEventTags(e) };
}

const FALLBACK_EVENTS: HomeEvent[] = [
  withTags({
    id: "1",
    title: "Summer Music Festival 2025",
    image: img(1),
    date: "2025-07-15T20:00:00",
    venue: "Central Park",
    city: "New York",
    startingPrice: 75,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "festivals",
  }),
  withTags({
    id: "2",
    title: "Tech Innovation Summit",
    image: img(2),
    date: "2025-06-20T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
    startingPrice: 299,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "concerts",
  }),
  withTags({
    id: "3",
    title: "Night Jazz Experience",
    image: img(3),
    date: "2025-05-28T21:00:00",
    venue: "Blue Note Club",
    city: "Los Angeles",
    startingPrice: 55,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "concerts",
  }),
  withTags({
    id: "4",
    title: "World Food Festival",
    image: img(4),
    date: "2025-08-10T11:00:00",
    venue: "City Square",
    city: "Chicago",
    startingPrice: 25,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "festivals",
  }),
  withTags({
    id: "5",
    title: "Featured Event",
    image: img(5),
    date: "2025-09-01T19:00:00",
    venue: "Main Stage",
    city: "Tazaker",
    startingPrice: 50,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "concerts",
  }),
  withTags({
    id: "6",
    title: "Electronic Nights",
    image: img(2),
    date: "2025-10-12T22:00:00",
    venue: "Warehouse District",
    city: "Berlin",
    startingPrice: 45,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "artists",
  }),
  withTags({
    id: "7",
    title: "Indie Live Sessions",
    image: img(3),
    date: "2025-11-05T20:30:00",
    venue: "The Loft",
    city: "London",
    startingPrice: 35,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "artists",
  }),
  withTags({
    id: "8",
    title: "Sunset Beach Party",
    image: img(4),
    date: "2025-08-24T16:00:00",
    venue: "Coastal Arena",
    city: "Barcelona",
    startingPrice: 60,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "festivals",
  }),
  withTags({
    id: "9",
    title: "Classical Evening",
    image: img(1),
    date: "2025-12-01T19:00:00",
    venue: "Symphony Hall",
    city: "Vienna",
    startingPrice: 89,
    organizer: "Tazaker",
    organizerAvatar: FALLBACK_ORGANIZER_AVATAR,
    category: "concerts",
  }),
];

const MAX_FETCH = 12;

function normalizeHomeEvent(raw: Record<string, unknown>): HomeEvent {
  const base = {
    id: String(raw.id ?? ""),
    title: String(raw.title ?? ""),
    image: String(raw.image ?? ""),
    date: String(raw.date ?? ""),
    venue: String(raw.venue ?? ""),
    city: String(raw.city ?? ""),
    startingPrice: Number(raw.startingPrice ?? raw.starting_price ?? 0),
    organizer: raw.organizer != null ? String(raw.organizer) : undefined,
    organizerAvatar:
      raw.organizer_avatar != null
        ? String(raw.organizer_avatar)
        : raw.organizerAvatar != null
          ? String(raw.organizerAvatar)
          : raw.organizer_logo != null
            ? String(raw.organizer_logo)
            : raw.organizerLogo != null
              ? String(raw.organizerLogo)
              : undefined,
    category: raw.category != null ? String(raw.category) : null,
  };
  return withTags(base);
}

/**
 * Home ΓÇ£Upcoming eventsΓÇ¥ ΓÇö frame must beat `.glass-card` border in @layer base; use ! + inset ring so it always reads.
 * Default: cool light grey (stronger edge so cards read apart in the grid); hover: warm rusty gold.
 */
/** Home ΓÇ£Upcoming eventsΓÇ¥ grid only (desktop peek lock). Explore Festivals/Concerts use {@link EXPLORE_FESTIVAL_CONCERT_CARD_FRAME}. */
export const UPCOMING_CARD_FRAME = cn(
  "rounded-2xl border border-solid",
  "!border-[hsla(0,0%,100%,0.58)]",
  "hover:!border-[hsla(36,52%,62%,0.92)]",
  "shadow-[inset_0_0_0_1px_hsla(40,35%,72%,0.36),0_1px_0_0_hsla(0,0%,0%,0.35)]",
  "hover:shadow-[inset_0_0_0_1px_hsla(32,55%,58%,0.42),0_16px_48px_-20px_rgba(0,0,0,0.42)]",
  "hover:scale-[1.012]",
  "transition-[border-color,box-shadow,transform] duration-500 ease-out"
);

/** Festivals / Concerts explore ΓÇö same shadow/hover motion as home cards; rim is very dark wine red instead of bright white. */
export const EXPLORE_FESTIVAL_CONCERT_CARD_FRAME = cn(
  "rounded-2xl border border-solid",
  "!border-[hsla(352,28%,14%,0.78)]",
  "hover:!border-[hsla(8,40%,22%,0.88)]",
  "shadow-[inset_0_0_0_1px_hsla(40,35%,72%,0.36),0_1px_0_0_hsla(0,0%,0%,0.35)]",
  "hover:shadow-[inset_0_0_0_1px_hsla(32,55%,58%,0.42),0_16px_48px_-20px_rgba(0,0,0,0.42)]",
  "hover:scale-[1.012]",
  "transition-[border-color,box-shadow,transform] duration-500 ease-out"
);

/** Festivals + Concerts explore lists ΓÇö warm gradient toward bottom-right. */
export const EXPLORE_FESTIVAL_CONCERT_CARD_STYLE: CSSProperties = {
  background:
    "linear-gradient(118deg, rgba(0, 0, 0, 1) 73%, rgba(48, 18, 18, 0.95) 96%, rgba(95, 47, 7, 1) 100%)",
};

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

export function HomeEventsSection() {
  const { t } = useLanguage();
  const layout = useEventsSectionLayout();
  const [events, setEvents] = useState<HomeEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [data, organizers] = await Promise.all([
          apiRequest<unknown[]>("/events"),
          apiRequest<{ name: string; logoUrl?: string | null }[]>("/organizers").catch(() => []),
        ]);
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const slice =
          list.length > 0 ? list.slice(0, MAX_FETCH) : FALLBACK_EVENTS.slice(0, MAX_FETCH);
        const normalized = slice.map((row) =>
          normalizeHomeEvent(typeof row === "object" && row !== null ? (row as Record<string, unknown>) : {})
        );
        setEvents(mergeOrganizerAvatarsIntoEvents(normalized, organizers));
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

  const filteredEvents = useMemo(() => {
    if (activeFilter === "all") return events;
    return events.filter((e) => e.tags.includes(activeFilter));
  }, [events, activeFilter]);

  const gridClass =
    "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 max-w-6xl mx-auto";

  const filterBubbleClass = (active: boolean) =>
    cn(
      "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.08em] text-black transition-colors duration-200",
      active
        ? "border-[hsla(22,72%,42%,0.95)] bg-[hsla(28,85%,92%,0.95)] shadow-[0_2px_12px_-4px_hsla(22,55%,45%,0.35)]"
        : "border-neutral-300/90 bg-neutral-50 hover:border-neutral-400 hover:bg-white"
    );

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
      {/* Same column widths & horizontal gap as card grid so filters sit above the 3rd column on lg */}
      <div className="max-w-6xl mx-auto mb-5 md:mb-7 grid grid-cols-1 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 md:gap-x-6 items-start">
        <header className="text-center sm:col-span-2 sm:text-left lg:col-span-2">
          <h2 className="font-heading text-[18px] sm:text-[20px] md:text-[22px] text-black">
            {t("section.upcomingEvents")}
          </h2>
          <p className="text-neutral-600 text-[13px] sm:text-[14px] font-light mt-1 max-w-xl mx-auto sm:mx-0">
            {t("section.upcomingEventsDesc")}
          </p>
        </header>
        <div
          className="flex flex-wrap justify-center gap-1.5 sm:gap-2 sm:col-span-2 sm:justify-end lg:col-span-1 lg:justify-end lg:pt-0.5"
          role="group"
          aria-label={t("section.eventFiltersAria")}
        >
          {EVENT_FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveFilter(chip.id)}
              className={filterBubbleClass(activeFilter === chip.id)}
              aria-pressed={activeFilter === chip.id}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className={gridClass}>
          {Array.from({ length: layout === "mobile" ? 2 : layout === "tablet" ? 4 : 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl overflow-hidden border border-solid border-[hsla(0,0%,100%,0.58)] bg-white/[0.03] shadow-[inset_0_0_0_1px_hsla(40,35%,72%,0.36),0_1px_0_0_hsla(0,0%,0%,0.35)] animate-pulse"
            >
              <div className="aspect-[4/3] bg-white/10" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-white/10 rounded w-3/4" />
                <div className="h-3 bg-white/5 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <p className="text-center text-neutral-500 text-sm py-12 max-w-md mx-auto">{t("section.noEventsInFilter")}</p>
      ) : (
        <div className={gridClass}>
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              id={event.id}
              title={event.title}
              image={event.image}
              date={event.date}
              venue={event.venue}
              city={event.city}
              startingPrice={event.startingPrice}
              organizer={event.organizer}
              organizerAvatar={event.organizerAvatar}
              cardClassName={UPCOMING_CARD_FRAME}
            />
          ))}
        </div>
      )}
    </div>
  );
}
