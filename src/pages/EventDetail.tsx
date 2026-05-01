import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  Flag,
  Mail,
  MapPin,
  Navigation2,
  Share2,
  Ticket,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { useState, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { getEventImage } from "@/config/media";
import { TicketPurchaseWizard } from "@/components/TicketPurchaseWizard";
import { OptimizedImg } from "@/components/OptimizedImg";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

interface TicketType {
  id: string;
  name: string;
  price: number;
  available: number;
  capacity: number;
}

interface EventDetail {
  id: string;
  title: string;
  description: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  organizer: string;
  category: string;
  ticketTypes: TicketType[];
}

interface OrganizerRef {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
}

interface ListedEventRow {
  id: string;
  organizer: string;
}

function EventOrganizedBySection({
  organizerName,
  organizerMatch,
  listedEventCount,
  eventId,
  children,
}: {
  organizerName: string;
  organizerMatch: OrganizerRef | null;
  listedEventCount: number | null;
  eventId: string;
  children?: ReactNode;
}) {
  const sourceUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/events/${eventId}`
      : `/events/${eventId}`;

  const statsLine =
    listedEventCount != null
      ? `${listedEventCount.toLocaleString()} event${listedEventCount === 1 ? "" : "s"} on tazaker`
      : "Events on tazaker";

  return (
    <div className="relative mb-4 lg:mb-5">
      <section
        className={cn(
          "relative overflow-hidden rounded-2xl border border-zinc-300/90 bg-white px-4 py-3 sm:rounded-3xl sm:px-6 sm:py-4 lg:px-5 lg:py-3",
          /* Lift + edge definition vs the flatter “Event details” card on the same page */
          "shadow-[0_14px_48px_-22px_rgba(15,23,42,0.16),0_0_0_1px_rgba(255,255,255,0.9)_inset]",
          "ring-1 ring-zinc-950/[0.07]",
        )}
        aria-labelledby="event-organized-by-heading"
      >
        <div
          className="pointer-events-none absolute inset-y-3 left-0 w-[3px] rounded-full bg-gradient-to-b from-primary/55 via-primary/35 to-primary/15 sm:inset-y-4"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-zinc-200/90 to-transparent sm:inset-x-6"
          aria-hidden
        />
        {/* Black neon-style wash from left/right behind Organized by + Follow */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-0 w-[min(52%,10rem)] bg-[radial-gradient(ellipse_95%_90%_at_0%_50%,rgba(0,0,0,0.22)_0%,rgba(0,0,0,0.09)_38%,rgba(0,0,0,0.03)_58%,transparent_78%)] sm:w-[min(48%,11rem)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[min(52%,10rem)] bg-[radial-gradient(ellipse_95%_90%_at_100%_50%,rgba(0,0,0,0.22)_0%,rgba(0,0,0,0.09)_38%,rgba(0,0,0,0.03)_58%,transparent_78%)] sm:w-[min(48%,11rem)]"
          aria-hidden
        />
        <div className="relative z-[1] pl-3 sm:pl-4">
          <h2
            id="event-organized-by-heading"
            className="mb-1.5 font-sans text-base font-semibold leading-tight tracking-wide text-zinc-900 sm:mb-2 sm:text-lg lg:mb-1.5 lg:text-[0.95rem]"
          >
            Organized by
          </h2>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-100 ring-1 ring-zinc-200/90 sm:h-[3.25rem] sm:w-[3.25rem]">
                {organizerMatch ? (
                  <Link
                    to={`/organizers/${organizerMatch.id}`}
                    className="block h-full w-full rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    aria-label={`${organizerName} profile`}
                  >
                    <OptimizedImg
                      src={organizerMatch.logoUrl || "/media/images/events/placeholder.svg"}
                      alt=""
                      sizes="56px"
                      className="h-full w-full object-cover"
                    />
                  </Link>
                ) : (
                  <OptimizedImg
                    src="/media/images/events/placeholder.svg"
                    alt=""
                    sizes="56px"
                    className="h-full w-full object-cover opacity-80"
                  />
                )}
              </div>
              <div className="min-w-0 text-left">
                {organizerMatch ? (
                  <Link
                    to={`/organizers/${organizerMatch.id}`}
                    className="block truncate font-sans text-base font-bold leading-snug text-zinc-900 hover:text-primary sm:text-lg"
                  >
                    {organizerName}
                  </Link>
                ) : (
                  <p className="truncate font-sans text-base font-bold leading-snug text-zinc-900 sm:text-lg">{organizerName}</p>
                )}
                <p className="mt-0.5 font-sans text-sm leading-snug text-zinc-500">{statsLine}</p>
              </div>
            </div>

            {organizerMatch ? (
              <Button
                asChild
                variant="outline"
                className="h-9 shrink-0 rounded-full border-zinc-200 bg-zinc-50/80 px-5 text-sm font-medium text-zinc-900 shadow-sm hover:border-primary/35 hover:bg-white hover:text-zinc-900"
              >
                <Link to={`/organizers/${organizerMatch.id}`}>Follow</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled
                className="h-9 shrink-0 rounded-full border-zinc-200 bg-zinc-50/50 px-5 text-sm font-medium text-zinc-400"
                title="Profile unavailable for this host"
              >
                Follow
              </Button>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-2 border-t border-zinc-200/90 pt-2.5 sm:mt-3 sm:pt-3 sm:flex-row sm:flex-wrap lg:mt-2 lg:pt-2.5">
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-full border-zinc-200 bg-zinc-50/80 text-sm font-medium text-zinc-800 shadow-sm hover:border-zinc-300 hover:bg-white hover:text-zinc-900"
            >
              <Link to="/contact">
                <Mail className="mr-2 h-4 w-4 text-zinc-500" aria-hidden />
                Contact Host
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-full border-zinc-200 bg-zinc-50/80 text-sm font-medium text-zinc-800 shadow-sm hover:border-zinc-300 hover:bg-white hover:text-zinc-900"
            >
              <Link to="/report-content" state={{ prefilledSourceUrl: sourceUrl }}>
                <Flag className="mr-2 h-4 w-4 text-zinc-500" aria-hidden />
                Report Event
              </Link>
            </Button>
          </div>

          {children ? (
            <div className="mt-2.5 border-t border-zinc-200/90 pt-2.5 sm:mt-3 sm:pt-3 lg:mt-2 lg:pt-2.5">{children}</div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function googleDirectionsUrl(venue: string, city: string) {
  const dest = `${venue}, ${city}`.trim();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

/** OSM slippy map embed (avoids third-party static PNG hosts that often fail from browsers). */
function openStreetMapEmbedPreviewUrl(lat: string, lon: string): string | null {
  const la = Number.parseFloat(lat);
  const lo = Number.parseFloat(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  const d = 0.009;
  const bbox = `${lo - d},${la - d},${lo + d},${la + d}`;
  const marker = `${la},${lo}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(marker)}`;
}

/** Directions CTA + map thumb on desktop only (lg+); mobile uses the Google Maps row only. Geocodes for OSM embed on large screens. */
function EventDirectionsBlock({ venue, city }: { venue: string; city: string }) {
  const href = useMemo(() => googleDirectionsUrl(venue, city), [venue, city]);
  const [coords, setCoords] = useState<{ lat: string; lon: string } | null>(null);

  useEffect(() => {
    const q = `${venue}, ${city}`.trim();
    if (!q) return;
    const ac = new AbortController();
    const id = window.setTimeout(() => {
      fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
        { signal: ac.signal, headers: { Accept: "application/json", "Accept-Language": "en" } },
      )
        .then((r) => r.json())
        .then((rows: { lat?: string; lon?: string }[]) => {
          if (rows?.[0]?.lat && rows?.[0]?.lon) {
            setCoords({ lat: rows[0].lat, lon: rows[0].lon });
          }
        })
        .catch(() => {});
    }, 500);
    return () => {
      ac.abort();
      window.clearTimeout(id);
    };
  }, [venue, city]);

  const mapEmbedUrl = useMemo(
    () => (coords ? openStreetMapEmbedPreviewUrl(coords.lat, coords.lon) : null),
    [coords],
  );

  return (
    <div className="mt-5 border-t border-zinc-100 pt-5 max-lg:border-zinc-200/90">
      <p className="text-center font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-zinc-400 sm:text-left">
        Find your way
      </p>
      <div className="mt-1 flex flex-col items-stretch gap-4 lg:flex-row lg:items-stretch lg:justify-between lg:gap-5">
        <div className="flex min-w-0 flex-1 flex-col">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-zinc-200/90 bg-gradient-to-br from-white via-zinc-50/95 to-zinc-100/50 px-3 py-2.5 pr-2.5 shadow-[0_2px_24px_-12px_rgba(0,0,0,0.1)] transition-all duration-300 max-lg:border-zinc-300/95 max-lg:shadow-[0_4px_20px_-8px_rgba(15,23,42,0.1)] hover:border-primary/30 hover:shadow-[0_20px_56px_-28px_hsl(var(--primary)/0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary to-[hsl(354_72%_42%)] text-primary-foreground shadow-[0_8px_22px_-8px_hsl(var(--primary)/0.55)] ring-2 ring-white/35"
              aria-hidden
            >
              <Navigation2 className="h-5 w-5" strokeWidth={2} />
              <span className="pointer-events-none absolute inset-0 rounded-xl bg-[linear-gradient(145deg,rgba(255,255,255,0.22)_0%,transparent_45%)]" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                Navigate
              </span>
              <span className="mt-px block font-heading text-base font-bold leading-tight text-zinc-900 sm:text-lg">
                Open in Google Maps
              </span>
              <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-500">
                {venue}, {city}
              </span>
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-500 shadow-sm transition-all duration-300 group-hover:border-primary/25 group-hover:bg-primary/[0.06] group-hover:text-primary">
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
            </span>
          </a>
        </div>

        <div
          className="group relative mx-auto hidden h-36 w-36 shrink-0 items-end justify-start overflow-hidden rounded-2xl bg-zinc-100 shadow-[0_16px_48px_-28px_rgba(0,0,0,0.22)] ring-1 ring-zinc-200/90 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_56px_-28px_hsl(var(--primary)/0.25)] lg:mx-0 lg:flex"
        >
          {mapEmbedUrl ? (
            <iframe
              title="OpenStreetMap preview"
              src={mapEmbedUrl}
              className="pointer-events-none absolute inset-0 z-0 h-full w-full scale-[1.07] border-0 motion-reduce:transition-none"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <>
              <div
                className="absolute inset-0 z-0 bg-[length:12px_12px] bg-[linear-gradient(to_right,rgba(0,0,0,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.06)_1px,transparent_1px)]"
                aria-hidden
              />
              <div
                className="absolute inset-0 z-0 bg-gradient-to-br from-emerald-100/90 via-sky-50 to-zinc-100"
                aria-hidden
              />
            </>
          )}
          <div
            className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-zinc-900/55 via-zinc-900/10 to-transparent"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(120deg,rgba(255,255,255,0.12)_0%,transparent_42%)] opacity-80"
            aria-hidden
          />
          <div className="relative z-[2] flex w-full flex-col justify-end p-2 sm:p-2.5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-white/92 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.18em] text-zinc-700 shadow-md backdrop-blur-md ring-1 ring-white/80 transition duration-300 group-hover:bg-white group-hover:ring-primary/20">
              <MapPin className="h-3 w-3 text-primary" strokeWidth={2.5} aria-hidden />
              Map preview
            </span>
          </div>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 z-[5] rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            aria-label={`Open directions to ${venue}, ${city}`}
          >
            <span className="sr-only">Open in Google Maps</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/** Deep-link from event cards: `/events/:id?buy=1` opens the ticket wizard after the event loads. */
const BUY_WIZARD_QUERY = "buy";

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { dir } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [organizerMatch, setOrganizerMatch] = useState<OrganizerRef | null>(null);
  const [organizerListedEventsCount, setOrganizerListedEventsCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPreselectedTicketId, setWizardPreselectedTicketId] = useState<string | null>(null);
  const { toast } = useToast();
  const ticketSectionRef = useRef<HTMLDivElement>(null);
  /** First in-page red “Buy now” — mobile peek dock stays until this enters the viewport (not when “Ticket selection” title does). */
  const firstInPageBuyNowRef = useRef<HTMLButtonElement | null>(null);
  const [ticketSelectionInView, setTicketSelectionInView] = useState(false);
  const [isStackedTicketLayout, setIsStackedTicketLayout] = useState(false);
  const [userScrollEngaged, setUserScrollEngaged] = useState(false);
  /** Hide peek bar when user is back near the top of the page (not only when ticket block is in view). */
  const [isNearPageTop, setIsNearPageTop] = useState(true);
  /** Hide peek bar when scrolled into the bottom band (footer / past end), same idea as top. */
  const [isNearPageBottom, setIsNearPageBottom] = useState(false);

  const aboutWrapRef = useRef<HTMLDivElement>(null);
  const aboutDescRef = useRef<HTMLParagraphElement>(null);
  /** Full copy, invisible — used to measure height; clamped `scrollHeight` is unreliable in browsers. */
  const aboutMeasureRef = useRef<HTMLParagraphElement>(null);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [aboutOverflows, setAboutOverflows] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    setUserScrollEngaged(false);
    setIsNearPageTop(true);
    setIsNearPageBottom(false);
    setAboutExpanded(false);
    setAboutOverflows(false);
  }, [id]);

  /**
   * About text: full description is only shown after the user clicks “See more”.
   * Ghost paragraph (no line-clamp) measures true height; char/newline heuristics cover edge cases.
   */
  useLayoutEffect(() => {
    if (loading) {
      setAboutOverflows(false);
      return;
    }
    const raw = event?.description?.trim();
    if (!raw) {
      setAboutOverflows(false);
      return;
    }

    const wrap = aboutWrapRef.current;
    const ghost = aboutMeasureRef.current;
    const visible = aboutDescRef.current;
    if (!wrap || !ghost || !visible) return;

    const wordCount = raw.split(/\s+/).filter(Boolean).length;
    const heuristicLong =
      raw.length > 95 ||
      wordCount > 22 ||
      raw.split("\n").filter((line) => line.trim().length > 0).length > 2;

    const measure = () => {
      const cs = getComputedStyle(visible);
      const lh = parseFloat(cs.lineHeight);
      const fs = parseFloat(cs.fontSize);
      const linePx = Number.isFinite(lh) && lh > 0 ? lh : fs * 1.65;
      const twoLineMax = linePx * 2;
      const byHeight = ghost.scrollHeight > twoLineMax + 0.5;
      setAboutOverflows(byHeight || heuristicLong);
    };

    measure();
    const t0 = window.setTimeout(measure, 0);
    const t1 = window.setTimeout(measure, 150);
    const t2 = window.setTimeout(measure, 400);
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [event?.description, event?.id, loading]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onChange = () => setIsStackedTicketLayout(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  /** Scroll/resize: ticket overlap + top/bottom bands for peek bar visibility. */
  useEffect(() => {
    if (loading || !event || !isStackedTicketLayout) {
      setTicketSelectionInView(false);
      setIsNearPageTop(true);
      setIsNearPageBottom(false);
      return;
    }

    const PEEK_HIDE_TOP_PX = 56;
    const PEEK_HIDE_BOTTOM_PX = 120;

    const updateFromScroll = () => {
      const docEl = document.documentElement;
      const bodyEl = document.body;
      const y = window.scrollY || docEl.scrollTop;
      const vh = window.innerHeight || docEl.clientHeight;

      setIsNearPageTop(y < PEEK_HIDE_TOP_PX);

      const docHeight = Math.max(
        docEl.scrollHeight,
        docEl.offsetHeight,
        bodyEl.scrollHeight,
        bodyEl.offsetHeight,
      );
      const scrollBottom = y + vh;
      setIsNearPageBottom(scrollBottom >= docHeight - PEEK_HIDE_BOTTOM_PX);

      const buyBtn = firstInPageBuyNowRef.current;
      if (!buyBtn) {
        setTicketSelectionInView(false);
        return;
      }
      const r = buyBtn.getBoundingClientRect();
      const overlapsViewport = r.top < vh && r.bottom > 0;
      setTicketSelectionInView(overlapsViewport);
    };

    updateFromScroll();
    const raf = requestAnimationFrame(updateFromScroll);

    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
    };
  }, [loading, event, isStackedTicketLayout, id]);

  /** Mobile peek dock: one quick-buy row per ticket type (not only the first available). */
  const peekTickets = event?.ticketTypes ?? [];

  const showMobileTicketPeek =
    userScrollEngaged &&
    !isNearPageTop &&
    !isNearPageBottom &&
    peekTickets.length > 0 &&
    isStackedTicketLayout &&
    !ticketSelectionInView &&
    !wizardOpen;

  /** Reserve space for the fixed dock (capped when many types scroll inside max-h). */
  const mobilePeekBottomPadRem = Math.min(peekTickets.length * 4.35 + 0.85, 20);

  /** Peek bar stays hidden at top until user scrolls or drags (touch) to scroll. */
  useEffect(() => {
    if (!isStackedTicketLayout || !event) return;

    const engage = () => setUserScrollEngaged(true);

    const onScroll = () => {
      if (window.scrollY > 12) engage();
    };

    const onTouchMove = () => {
      engage();
      window.removeEventListener("touchmove", onTouchMove);
    };

    const onWheel = () => {
      engage();
      window.removeEventListener("wheel", onWheel);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("wheel", onWheel);
    };
  }, [isStackedTicketLayout, event, id]);

  useEffect(() => {
    if (id) {
      fetchEventDetail(id);
    }
  }, [id]);

  /** Card “ticket” chip links with `?buy=1` — open purchase wizard once data is ready, then drop the param. */
  useEffect(() => {
    if (loading || !event) return;
    if (searchParams.get(BUY_WIZARD_QUERY) !== "1") return;

    const types = event.ticketTypes ?? [];
    const firstBuyable = types.find((t) => t.available > 0);
    setWizardPreselectedTicketId(firstBuyable?.id ?? null);
    setWizardOpen(true);

    const next = new URLSearchParams(searchParams);
    next.delete(BUY_WIZARD_QUERY);
    setSearchParams(next, { replace: true });
  }, [loading, event, id, searchParams, setSearchParams]);

  useEffect(() => {
    if (!event?.organizer) return;
    let cancelled = false;
    setOrganizerListedEventsCount(null);
    apiRequest<ListedEventRow[]>("/events")
      .then((list) => {
        if (cancelled || !Array.isArray(list)) return;
        const name = event.organizer.trim().toLowerCase();
        const n = list.filter((e) => (e.organizer || "").trim().toLowerCase() === name).length;
        setOrganizerListedEventsCount(n);
      })
      .catch(() => {
        if (!cancelled) setOrganizerListedEventsCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [event?.organizer]);

  const fetchEventDetail = async (eventId: string) => {
    try {
      setLoading(true);
      const data = await apiRequest<EventDetail>(`/events/${eventId}`);
      setEvent(data);
      setOrganizerMatch(null);
      if (data?.organizer) {
        try {
          const organizers = await apiRequest<OrganizerRef[]>("/organizers");
          const match = organizers.find(
            (o) => o.name.toLowerCase().trim() === data.organizer.toLowerCase().trim()
          );
          if (match) setOrganizerMatch(match);
        } catch {
          // keep organizerMatch null
        }
      }
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyNow = (ticketId: string) => {
    setWizardPreselectedTicketId(ticketId);
    setWizardOpen(true);
  };

  /** Mobile peek bar: land on ticket selection first, then open wizard. */
  const handlePeekBuyNow = (ticketId: string) => {
    setWizardPreselectedTicketId(ticketId);

    const el = ticketSectionRef.current;
    if (!isStackedTicketLayout || !el) {
      setWizardOpen(true);
      return;
    }

    el.scrollIntoView({ behavior: "smooth", block: "start" });

    let finished = false;
    const openWizard = () => {
      if (finished) return;
      finished = true;
      setWizardOpen(true);
    };

    const fallbackMs = 900;
    const tid = window.setTimeout(openWizard, fallbackMs);

    if (typeof window !== "undefined" && "onscrollend" in window) {
      window.addEventListener(
        "scrollend",
        () => {
          window.clearTimeout(tid);
          openWizard();
        },
        { once: true },
      );
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: event?.title,
        text: `Check out this event: ${event?.title}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied!",
        description: "Event link copied to clipboard",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <div className="border-b border-zinc-100 pt-24 pb-12">
          <div className="container mx-auto px-4 lg:px-3">
            <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-white">
        <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <div className="pt-24 pb-12">
          <div className="container mx-auto px-4 text-center lg:px-3">
            <h1 className="text-3xl font-heading font-bold mb-4">Event not found</h1>
            <Link to="/events">
              <Button>Browse Events</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = format(new Date(event.date), "EEEE, MMMM dd, yyyy");
  const formattedTime = format(new Date(event.date), "hh:mm a");

  return (
    <div
      className={cn("min-h-screen bg-white max-lg:bg-zinc-100")}
      style={
        showMobileTicketPeek && isStackedTicketLayout
          ? {
              paddingBottom: `calc(${mobilePeekBottomPadRem}rem + env(safe-area-inset-bottom, 0px))`,
            }
          : undefined
      }
    >
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
      <div className="pointer-events-none absolute inset-x-0 top-[4.25rem] z-40 pb-3 lg:hidden">
        <div className="relative mx-auto w-full max-w-screen-2xl px-4">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/events");
            }}
            className={cn(
              "pointer-events-auto absolute top-0 flex h-10 w-10 items-center justify-center rounded-full text-zinc-900 transition-colors hover:bg-black/5",
              dir === "rtl" ? "right-4" : "left-4",
            )}
            aria-label="Go back"
          >
            {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share event"
            className={cn(
              "pointer-events-auto absolute top-0 flex h-10 w-10 items-center justify-center rounded-full text-zinc-900 transition-colors hover:bg-black/5",
              dir === "rtl" ? "left-4" : "right-4",
            )}
          >
            <Share2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="border-b border-zinc-200/60 bg-white max-lg:bg-zinc-100 pt-24 max-lg:pt-28 pb-6 max-lg:pb-8 lg:pb-12">
        <div className="container mx-auto px-4 lg:px-3">
          {/* Laptops (1024–1799px): centered column + light zoom; wide monitors unchanged */}
          <div className="origin-top [@media(min-width:1024px)_and_(max-width:1799px)]:mx-auto [@media(min-width:1024px)_and_(max-width:1799px)]:max-w-[min(76rem,93vw)] [@media(min-width:1024px)_and_(max-width:1799px)]:[zoom:0.92]">
          {/* Hero: tighter on lg+ so “Event details” header is in first viewport */}
          <div className="relative mb-3 h-44 overflow-hidden rounded-2xl shadow-[0_24px_48px_-28px_rgba(0,0,0,0.18)] ring-1 ring-black/[0.06] sm:mb-4 sm:h-52 md:h-56 lg:mb-3 lg:h-52 lg:rounded-3xl xl:mb-4 xl:h-64 2xl:h-80">
            <OptimizedImg
              priority
              src={getEventImage(event.image)}
              alt={event.title}
              sizes="(max-width: 1280px) 100vw, 896px"
              className="h-full w-full object-cover"
            />
          </div>
          {/* Title block directly below the image */}
          <div className="text-center md:text-left lg:mt-0">
            <Badge className="mb-2 border-primary/25 bg-primary/[0.08] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-primary sm:mb-2.5 sm:px-3 sm:py-1 sm:text-[11px] lg:mb-1.5">
              {event.category}
            </Badge>
            <h1 className="font-heading text-[1.65rem] font-bold leading-[1.08] text-zinc-900 sm:text-4xl sm:leading-[1.05] md:text-5xl lg:text-[2rem] lg:leading-[1.05] xl:text-5xl 2xl:text-6xl xl:leading-[1.05]">
              {event.title}
            </h1>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-4 md:mt-4 lg:mt-3 lg:grid-cols-3 lg:gap-6">
            {/* Main Content */}
            <div className="flex flex-col gap-4 lg:col-span-2 lg:gap-6">
              {/* Event Info */}
              <div className="relative isolate order-1 scroll-mt-28 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)] max-lg:border-zinc-300/95 max-lg:shadow-[0_6px_32px_-10px_rgba(15,23,42,0.12),0_0_0_1px_rgba(228,228,231,0.9)] max-lg:ring-1 max-lg:ring-zinc-300/60 sm:p-6 lg:rounded-3xl lg:p-6 xl:p-8">
                {/* Bottom-left dark wash: same treatment as ticket selection, mirrored from bottom-right */}
                <div
                  className="pointer-events-none absolute inset-0 z-0 rounded-2xl bg-[radial-gradient(ellipse_96%_78%_at_0%_100%,rgba(16,16,20,0.11)_0%,rgba(12,12,16,0.065)_18%,rgba(8,8,10,0.035)_38%,rgba(4,4,6,0.014)_58%,rgba(0,0,0,0.004)_72%,transparent_88%)]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute bottom-0 left-0 z-0 h-[min(11rem,58vw)] w-[min(11rem,58vw)] max-h-[200px] max-w-[200px] -translate-x-[12%] translate-y-[12%] rounded-full bg-[radial-gradient(circle,rgba(14,14,18,0.2)_0%,rgba(0,0,0,0.06)_38%,transparent_72%)] blur-[44px] sm:blur-[52px] lg:blur-[60px]"
                  aria-hidden
                />
                <div className="relative z-[1] space-y-4 lg:space-y-5">
                  <h2 className="font-heading text-xl font-bold text-zinc-900 sm:text-2xl lg:text-xl lg:leading-snug lg:tracking-[0.06em] xl:text-3xl xl:leading-none xl:tracking-normal">
                    Event Details
                  </h2>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-x-8 md:gap-y-6 lg:gap-x-10">
                    <div className="flex items-start gap-4">
                      <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                          Date
                        </p>
                        <p className="mt-1 text-base font-medium leading-snug text-zinc-800">{formattedDate}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                          Time
                        </p>
                        <p className="mt-1 text-base font-medium leading-snug text-zinc-800">{formattedTime}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4 md:col-span-2">
                      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                          Location
                        </p>
                        <p className="mt-1 text-base font-medium leading-snug text-zinc-800">
                          {event.venue}, {event.city}
                        </p>
                      </div>
                    </div>
                  </div>

                  <EventDirectionsBlock venue={event.venue} city={event.city} />
                </div>
              </div>

              {/* Share: after event details on mobile; after organized + about on lg+ (flex order) */}
              <Button
                variant="outline"
                onClick={handleShare}
                className="order-2 hidden h-11 w-full rounded-full border-zinc-300 font-medium text-zinc-700 hover:border-primary/40 hover:bg-primary/[0.04] hover:text-zinc-900 lg:order-3 lg:inline-flex md:w-auto md:px-8"
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share Event
              </Button>

              <div className="order-3 min-w-0 lg:order-2">
              <EventOrganizedBySection
                organizerName={event.organizer}
                organizerMatch={organizerMatch}
                listedEventCount={organizerListedEventsCount}
                eventId={event.id}
              >
                <h2 className="font-heading text-xl font-bold text-zinc-900 sm:text-2xl lg:text-xl lg:leading-snug lg:tracking-[0.06em] xl:text-3xl xl:leading-none xl:tracking-normal">
                  About This Event
                </h2>
                <div ref={aboutWrapRef} className="relative mt-4 sm:mt-5">
                  <p
                    ref={aboutMeasureRef}
                    aria-hidden
                    className="pointer-events-none invisible absolute left-0 right-0 top-0 z-0 m-0 w-full max-w-none whitespace-pre-wrap break-words text-[17px] leading-[1.65]"
                  >
                    {event.description}
                  </p>
                  <p
                    ref={aboutDescRef}
                    id="event-about-description"
                    aria-live={aboutExpanded ? "polite" : "off"}
                    className={cn(
                      "relative z-[1] whitespace-pre-wrap break-words text-[17px] leading-[1.65] text-zinc-600",
                      !aboutExpanded && "line-clamp-2 [overflow-wrap:anywhere]",
                      aboutOverflows && !aboutExpanded && "overflow-hidden",
                    )}
                  >
                    {event.description}
                  </p>
                  {aboutOverflows ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3 h-9 gap-2 rounded-lg border-zinc-200 bg-zinc-50/90 px-3 text-sm font-semibold text-zinc-800 shadow-sm hover:border-zinc-300 hover:bg-white hover:text-zinc-900"
                      onClick={() => setAboutExpanded((v) => !v)}
                      aria-expanded={aboutExpanded}
                      aria-controls="event-about-description"
                      aria-label={aboutExpanded ? "Show less of the event description" : "Show full event description"}
                    >
                      <span>{aboutExpanded ? "See less" : "See more"}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-primary transition-transform duration-200",
                          aboutExpanded && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </Button>
                  ) : null}
                </div>
              </EventOrganizedBySection>
              </div>
            </div>

            {/* Ticket selection: glossy frosted outer shell; per-ticket cards unchanged */}
            <div ref={ticketSectionRef} className="max-lg:scroll-mt-28 lg:col-span-1">
              <div className="sticky top-24 isolate overflow-hidden rounded-2xl border border-white/90 p-4 shadow-[0_10px_44px_-18px_rgba(0,0,0,0.12),0_0_0_1px_rgba(255,255,255,0.85)_inset,0_1px_0_0_rgba(255,255,255,0.95)_inset] max-lg:border-zinc-300/90 max-lg:bg-white/80 max-lg:shadow-[0_10px_40px_-14px_rgba(15,23,42,0.14),0_0_0_1px_rgba(212,212,216,0.85)_inset] max-lg:ring-1 max-lg:ring-zinc-300/70 sm:p-6 lg:rounded-3xl lg:p-6 xl:p-7">
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl bg-white/55 backdrop-blur-2xl backdrop-saturate-150"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(145deg,rgba(255,255,255,0.88)_0%,rgba(252,252,254,0.5)_42%,rgba(235,236,242,0.42)_100%)]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute -left-[20%] -top-[45%] h-[140%] w-[75%] rotate-[14deg] bg-[linear-gradient(102deg,transparent_36%,rgba(255,255,255,0.28)_47%,rgba(255,255,255,0.72)_50.5%,rgba(255,255,255,0.3)_54%,transparent_66%)] opacity-[0.85]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(ellipse_90%_55%_at_50%_-20%,rgba(255,255,255,0.75),transparent_55%)]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute inset-x-8 top-0 h-px rounded-full bg-gradient-to-r from-transparent via-white to-transparent opacity-95 sm:inset-x-10"
                  aria-hidden
                />
                {/* Top-left dark wash: mirror of bottom-right (ellipse + diffuse blur) */}
                <div
                  className="pointer-events-none absolute inset-0 z-0 rounded-2xl bg-[radial-gradient(ellipse_96%_78%_at_0%_0%,rgba(16,16,20,0.11)_0%,rgba(12,12,16,0.065)_18%,rgba(8,8,10,0.035)_38%,rgba(4,4,6,0.014)_58%,rgba(0,0,0,0.004)_72%,transparent_88%)]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute left-0 top-0 z-0 h-[min(11rem,58vw)] w-[min(11rem,58vw)] max-h-[200px] max-w-[200px] -translate-x-[12%] -translate-y-[12%] rounded-full bg-[radial-gradient(circle,rgba(14,14,18,0.2)_0%,rgba(0,0,0,0.06)_38%,transparent_72%)] blur-[44px] sm:blur-[52px] lg:blur-[60px]"
                  aria-hidden
                />
                {/* Bottom-right dark wash: long gradient stops + diffuse blur only — no 1px lines (avoids glitchy edge) */}
                <div
                  className="pointer-events-none absolute inset-0 z-0 rounded-2xl bg-[radial-gradient(ellipse_96%_78%_at_100%_100%,rgba(16,16,20,0.11)_0%,rgba(12,12,16,0.065)_18%,rgba(8,8,10,0.035)_38%,rgba(4,4,6,0.014)_58%,rgba(0,0,0,0.004)_72%,transparent_88%)]"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute bottom-0 right-0 z-0 h-[min(11rem,58vw)] w-[min(11rem,58vw)] max-h-[200px] max-w-[200px] translate-x-[12%] translate-y-[12%] rounded-full bg-[radial-gradient(circle,rgba(14,14,18,0.2)_0%,rgba(0,0,0,0.06)_38%,transparent_72%)] blur-[44px] sm:blur-[52px] lg:blur-[60px]"
                  aria-hidden
                />

                <div className="relative z-[1]">
                <h2 className="font-heading text-xl font-bold text-zinc-900 sm:text-2xl lg:text-xl lg:leading-snug lg:tracking-[0.06em] xl:text-3xl xl:leading-none xl:tracking-normal">
                  Ticket selection
                </h2>

                <div className="mt-4 space-y-4 sm:mt-6">
                  {event.ticketTypes.map((ticket, ticketIndex) => (
                    <div
                      key={ticket.id}
                      className="space-y-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-4 transition-colors max-lg:border-zinc-300 max-lg:bg-white max-lg:shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] hover:border-primary/25 hover:bg-white"
                    >
                      <div className="min-w-0">
                        <h3 className="font-heading text-lg font-bold text-zinc-900">{ticket.name}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                          <span className="font-mono text-base font-semibold tabular-nums text-zinc-900">
                            ${ticket.price}
                          </span>
                          <span className="text-zinc-400"> per ticket</span>
                          {ticket.available <= 0 ? (
                            <span className="text-zinc-400"> · Sold out</span>
                          ) : null}
                        </p>
                      </div>
                      <Button
                        ref={ticketIndex === 0 ? firstInPageBuyNowRef : undefined}
                        className={cn(
                          "group relative h-auto w-full overflow-hidden rounded-xl border-0 p-0 shadow-none",
                          /* Slightly deeper red than site primary; same br corner fade */
                          "bg-gradient-to-br from-[hsl(354_80%_50%)] via-[hsl(354_76%_44%)] to-[hsl(354_72%_34%)]",
                          "text-primary-foreground shadow-[0_14px_40px_-14px_hsl(354_72%_34%/0.52),inset_0_1px_0_0_rgba(255,255,255,0.24)]",
                          "transition-all duration-300 hover:brightness-[1.06] hover:shadow-[0_20px_48px_-16px_hsl(354_70%_32%/0.55)]",
                          "disabled:pointer-events-none disabled:opacity-40 disabled:brightness-100 disabled:shadow-none",
                        )}
                        disabled={ticket.available <= 0}
                        onClick={() => handleBuyNow(ticket.id)}
                      >
                        <span className="pointer-events-none absolute left-0 top-0 h-full w-[3px] bg-[repeating-linear-gradient(180deg,rgba(255,255,255,0.55)_0_4px,transparent_4px_7px)] opacity-90" aria-hidden />
                        <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.15)_0%,transparent_38%,transparent_62%,rgba(0,0,0,0.08)_100%)]" aria-hidden />
                        <span className="relative flex w-full items-center justify-start gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                          <Ticket
                            className="h-6 w-6 shrink-0 text-white drop-shadow-[0_1px_10px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-105"
                            strokeWidth={2}
                            aria-hidden
                          />
                          <span className="font-heading text-base font-bold leading-none sm:text-lg">Buy now</span>
                        </span>
                      </Button>
                    </div>
                  ))}
                </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

      <TicketPurchaseWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        eventTitle={event.title}
        eventId={event.id}
        ticketTypes={event.ticketTypes}
        preselectedTicketId={wizardPreselectedTicketId}
      />

      {/* Mobile (stacked layout): one quick-buy strip per ticket type until ticket block is in view */}
      {isStackedTicketLayout && peekTickets.length > 0 ? (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex justify-center px-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] lg:hidden"
          aria-hidden={!showMobileTicketPeek}
        >
          <div
            className={cn(
              "flex max-h-[min(40svh,19.5rem)] w-full max-w-lg flex-col gap-2 overflow-y-auto overscroll-contain transition-transform duration-300 ease-out motion-reduce:transition-none",
              showMobileTicketPeek
                ? "pointer-events-auto translate-y-0"
                : "pointer-events-none translate-y-[calc(100%+2rem)]",
            )}
          >
            {peekTickets.map((ticket) => {
              const soldOut = ticket.available <= 0;
              return (
                <div
                  key={ticket.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border border-[hsl(32_42%_88%)] bg-[hsl(34_78%_97%)] px-3.5 py-2.5 shadow-[0_-8px_36px_-14px_rgba(200,120,50,0.14)] backdrop-blur-md",
                    soldOut && "opacity-75",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight text-[hsl(24_18%_18%)]">
                      <span className="font-heading">{ticket.name}</span>
                      <span className="font-normal text-[hsl(28_18%_58%)]"> : </span>
                      <span className="font-mono text-[12px] font-semibold tabular-nums text-[hsl(26_14%_38%)]">
                        ${ticket.price}
                      </span>
                      {soldOut ? (
                        <span className="ml-1.5 font-sans text-[11px] font-medium text-[hsl(28_16%_52%)]">
                          · Sold out
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <Button
                    type="button"
                    disabled={soldOut}
                    className={cn(
                      "h-9 shrink-0 rounded-full border-0 px-4 text-sm font-bold shadow-md",
                      "bg-gradient-to-br from-[hsl(354_80%_50%)] via-[hsl(354_76%_44%)] to-[hsl(354_72%_34%)]",
                      "text-primary-foreground shadow-[0_10px_28px_-10px_hsl(354_72%_34%/0.5)]",
                      "hover:brightness-[1.05] disabled:opacity-45 disabled:brightness-100 disabled:shadow-none",
                    )}
                    onClick={() => handlePeekBuyNow(ticket.id)}
                  >
                    {soldOut ? "Sold out" : "Buy now"}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <Footer />
    </div>
  );
}
