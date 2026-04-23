import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Clock,
  Flag,
  Mail,
  MapPin,
  Navigation2,
  Share2,
  Ticket,
} from "lucide-react";
import { useParams } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { getEventImage } from "@/config/media";
import { TicketPurchaseWizard } from "@/components/TicketPurchaseWizard";
import { OptimizedImg } from "@/components/OptimizedImg";
import { cn } from "@/lib/utils";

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
}: {
  organizerName: string;
  organizerMatch: OrganizerRef | null;
  listedEventCount: number | null;
  eventId: string;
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
      {/* Gradient bezel (1px) + float shadow — same fill #1c1c1e inside; reads more “current” than flat border */}
      <div
        className={cn(
          "rounded-2xl p-[0.65px] sm:rounded-3xl",
          "bg-gradient-to-br from-white/[0.22] via-white/[0.07] via-35% to-white/[0.03]",
          "shadow-[0_22px_56px_-20px_rgba(0,0,0,0.48),0_0_0_1px_rgba(255,255,255,0.04)]",
          "lg:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.52),0_0_0_1px_rgba(255,255,255,0.05),0_0_80px_-36px_rgba(255,255,255,0.06)]",
        )}
      >
      <section
        className={cn(
          "relative overflow-hidden rounded-[calc(1rem-0.65px)] px-4 py-3 text-zinc-100 sm:rounded-[calc(1.5rem-0.65px)] sm:px-6 sm:py-4 lg:px-5 lg:py-3",
          "bg-[#1c1c1e]",
          /* Interior depth only — outer rim is the gradient frame */
          "shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_0_0_1px_rgba(255,255,255,0.04)_inset,0_10px_36px_-10px_rgba(0,0,0,0.2)]",
          "lg:shadow-[0_1px_0_rgba(255,255,255,0.1)_inset,0_0_0_1px_rgba(255,255,255,0.05)_inset,0_14px_44px_-12px_rgba(0,0,0,0.22),0_0_52px_-16px_rgba(255,255,255,0.12)]",
        )}
        aria-labelledby="event-organized-by-heading"
      >
        {/* Top hairline highlight (luminance along edge) */}
        <div
          className="pointer-events-none absolute inset-x-4 top-0 z-[1] h-px rounded-full bg-gradient-to-r from-transparent via-white/25 to-transparent sm:inset-x-5 lg:via-white/55"
          aria-hidden
        />
        {/* Subtle surface sheen — keep faint so type stays readable */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.045] via-transparent to-transparent to-[38%] lg:from-white/[0.08] lg:to-[45%]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent lg:from-black/20"
          aria-hidden
        />
        {/* White neon — stronger on lg (laptop/desktop) */}
        <div
          className="pointer-events-none absolute -right-6 -top-12 z-[1] h-36 w-36 rounded-full bg-white/22 blur-2xl sm:-right-8 sm:-top-14 sm:h-44 sm:w-44 sm:blur-3xl lg:-right-10 lg:-top-16 lg:h-56 lg:w-56 lg:bg-white/[0.38] lg:blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-8 -left-6 z-[1] h-32 w-32 rounded-full bg-white/[0.18] blur-2xl sm:h-40 sm:w-40 sm:blur-3xl lg:-bottom-10 lg:-left-12 lg:h-24 lg:w-24 lg:bg-white/[0.05] lg:opacity-50"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute left-1/2 top-[-8%] z-[1] h-[62%] w-[92%] -translate-x-1/2 bg-[radial-gradient(ellipse_75%_52%_at_50%_0%,rgba(255,255,255,0.26),rgba(255,255,255,0.06)_42%,transparent_68%)] lg:left-[62%] lg:h-[72%] lg:w-[96%] lg:bg-[radial-gradient(ellipse_78%_58%_at_66%_0%,rgba(255,255,255,0.42),rgba(255,255,255,0.16)_38%,rgba(255,255,255,0.05)_52%,transparent_74%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_95%_50%_at_50%_108%,rgba(248,250,255,0.12),transparent_58%)] lg:bg-[radial-gradient(ellipse_95%_52%_at_64%_108%,rgba(230,238,255,0.22),rgba(248,250,255,0.06)_48%,transparent_62%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute left-1/2 top-[58%] z-[1] h-28 w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.07] blur-3xl lg:left-[59%] lg:top-[60%] lg:h-36 lg:w-[82%] lg:bg-white/[0.14]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-[8%] top-[12%] z-[1] hidden h-[95%] w-[48%] rotate-[17deg] bg-[linear-gradient(108deg,transparent_36%,rgba(255,255,255,0.06)_46%,rgba(255,255,255,0.18)_50%,rgba(255,255,255,0.05)_54%,transparent_66%)] opacity-0 lg:block lg:opacity-[0.14]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 z-[1] hidden rounded-[inherit] bg-gradient-to-r from-[#1c1c1e]/30 from-0% via-[#1c1c1e]/08 via-36% to-transparent to-[54%] lg:block"
          aria-hidden
        />
        {/* Laptop only: faint rusty-orange neon from top-left corner (above vignette, under copy) */}
        <div
          className="pointer-events-none absolute left-0 top-0 z-[1] hidden h-[min(52%,13rem)] w-[min(40%,11.5rem)] lg:block"
          aria-hidden
        >
          <div className="absolute -left-[22%] -top-[46%] h-[14rem] w-[14rem] bg-[radial-gradient(circle_at_30%_24%,rgba(240,118,68,0.38)_0%,rgba(205,78,40,0.18)_36%,rgba(168,58,30,0.08)_58%,transparent_76%)] blur-[32px]" />
        </div>
        {/* Mobile / tablet: soft neon shaft from top-center toward vertical mid (hidden lg+) */}
        <div
          className="pointer-events-none absolute left-1/2 top-2 z-[1] h-[min(52%,13.5rem)] w-[min(8.5rem,48vw)] -translate-x-1/2 lg:hidden"
          aria-hidden
        >
          <div
            className="absolute inset-x-0 top-0 h-full animate-pulse bg-[linear-gradient(180deg,rgba(255,255,255,0.42)_0%,rgba(186,230,253,0.24)_22%,rgba(34,211,238,0.1)_48%,transparent_100%)] blur-[26px] [animation-duration:3.2s]"
          />
        </div>
        {/* Mobile / tablet: small dark rust-orange neon from bottom-left & bottom-right (hidden lg+) */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 z-[1] h-[min(40%,5.75rem)] w-[min(36%,6.25rem)] lg:hidden"
          aria-hidden
        >
          <div className="absolute -bottom-[14%] -left-[20%] h-[6.75rem] w-[6.75rem] bg-[radial-gradient(circle_at_18%_88%,rgba(155,42,32,0.44)_0%,rgba(105,32,26,0.2)_40%,rgba(62,22,18,0.09)_58%,transparent_78%)] blur-[20px]" />
        </div>
        <div
          className="pointer-events-none absolute bottom-0 right-0 z-[1] h-[min(40%,5.75rem)] w-[min(36%,6.25rem)] lg:hidden"
          aria-hidden
        >
          <div className="absolute -bottom-[14%] -right-[20%] h-[6.75rem] w-[6.75rem] bg-[radial-gradient(circle_at_82%_88%,rgba(155,42,32,0.44)_0%,rgba(105,32,26,0.2)_40%,rgba(62,22,18,0.09)_58%,transparent_78%)] blur-[20px]" />
        </div>

      <div className="relative z-[2]">
      <h2
        id="event-organized-by-heading"
        className="mb-1.5 font-sans text-base font-semibold leading-tight tracking-wide text-zinc-50 sm:mb-2 sm:text-lg lg:mb-1.5 lg:text-[0.95rem]"
      >
        Organized by
      </h2>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/12 sm:h-[3.25rem] sm:w-[3.25rem]">
            {organizerMatch ? (
              <Link
                to={`/organizers/${organizerMatch.id}`}
                className="block h-full w-full rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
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
                className="block truncate font-sans text-base font-bold leading-snug text-zinc-50 hover:text-primary sm:text-lg"
              >
                {organizerName}
              </Link>
            ) : (
              <p className="truncate font-sans text-base font-bold leading-snug text-zinc-50 sm:text-lg">{organizerName}</p>
            )}
            <p className="mt-0.5 font-sans text-sm leading-snug text-zinc-400">{statsLine}</p>
          </div>
        </div>

        {organizerMatch ? (
          <Button
            asChild
            variant="outline"
            className="h-9 shrink-0 rounded-full border-white/[0.12] bg-white/10 px-5 text-sm font-medium !text-zinc-50 shadow-sm hover:!border-red-500 hover:bg-white/15 hover:!text-white"
          >
            <Link to={`/organizers/${organizerMatch.id}`}>Follow</Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled
            className="h-9 shrink-0 rounded-full border-white/10 bg-transparent px-5 text-sm font-medium !text-zinc-500"
            title="Profile unavailable for this host"
          >
            Follow
          </Button>
        )}
      </div>

      <div className="mt-2.5 flex flex-col gap-2 border-t border-white/[0.05] pt-2.5 sm:mt-3 sm:pt-3 sm:flex-row sm:flex-wrap lg:mt-2 lg:pt-2.5">
        <Button
          asChild
          variant="outline"
          className="h-9 rounded-full border-white/[0.12] bg-white/10 text-sm font-medium !text-zinc-50 shadow-sm hover:border-white/[0.18] hover:bg-white/15 hover:!text-white"
        >
          <Link to="/contact">
            <Mail className="mr-2 h-4 w-4 opacity-90" aria-hidden />
            Contact Host
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-9 rounded-full border-white/[0.12] bg-white/10 text-sm font-medium !text-zinc-50 shadow-sm hover:border-white/[0.18] hover:bg-white/15 hover:!text-white"
        >
          <Link to="/report-content" state={{ prefilledSourceUrl: sourceUrl }}>
            <Flag className="mr-2 h-4 w-4 opacity-90" aria-hidden />
            Report Event
          </Link>
        </Button>
      </div>
      </div>
    </section>
      </div>
    </div>
  );
}

function googleDirectionsUrl(venue: string, city: string) {
  const dest = `${venue}, ${city}`.trim();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

/** Directions CTA + circular map thumb; geocodes for OSM static preview when possible. */
function EventDirectionsBlock({ venue, city }: { venue: string; city: string }) {
  const href = useMemo(() => googleDirectionsUrl(venue, city), [venue, city]);
  const [coords, setCoords] = useState<{ lat: string; lon: string } | null>(null);
  const [mapLoadFailed, setMapLoadFailed] = useState(false);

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

  const staticMapSrc =
    coords &&
    !mapLoadFailed &&
    `https://staticmap.openstreetmap.de/staticmap.php?center=${coords.lat},${coords.lon}&zoom=15&size=360x360&markers=${coords.lat},${coords.lon},red-pushpin`;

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

        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative mx-auto flex aspect-[5/4] w-full max-w-[236px] shrink-0 items-end justify-start overflow-hidden rounded-2xl bg-zinc-100 shadow-[0_16px_48px_-28px_rgba(0,0,0,0.22)] ring-1 ring-zinc-200/90 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_56px_-28px_hsl(var(--primary)/0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:mx-0 sm:aspect-square sm:h-36 sm:w-36 sm:max-w-none"
          aria-label={`Open directions to ${venue}, ${city}`}
        >
          {staticMapSrc ? (
            <img
              src={staticMapSrc}
              alt=""
              width={360}
              height={360}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              loading="lazy"
              decoding="async"
              onError={() => setMapLoadFailed(true)}
            />
          ) : (
            <div
              className="absolute inset-0 bg-[length:12px_12px] bg-[linear-gradient(to_right,rgba(0,0,0,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.06)_1px,transparent_1px)]"
              aria-hidden
            />
          )}
          {!staticMapSrc || mapLoadFailed ? (
            <div
              className="absolute inset-0 bg-gradient-to-br from-emerald-100/90 via-sky-50 to-zinc-100"
              aria-hidden
            />
          ) : null}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-900/55 via-zinc-900/10 to-transparent"
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.12)_0%,transparent_42%)] opacity-80"
            aria-hidden
          />
          <div className="relative z-[1] flex w-full flex-col justify-end p-2 sm:p-2.5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-white/92 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.18em] text-zinc-700 shadow-md backdrop-blur-md ring-1 ring-white/80 transition duration-300 group-hover:bg-white group-hover:ring-primary/20">
              <MapPin className="h-3 w-3 text-primary" strokeWidth={2.5} aria-hidden />
              Map preview
            </span>
          </div>
        </a>
      </div>
    </div>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [organizerMatch, setOrganizerMatch] = useState<OrganizerRef | null>(null);
  const [organizerListedEventsCount, setOrganizerListedEventsCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPreselectedTicketId, setWizardPreselectedTicketId] = useState<string | null>(null);
  const { toast } = useToast();
  const ticketSectionRef = useRef<HTMLDivElement>(null);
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

      const el = ticketSectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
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

      <div className="border-b border-zinc-200/60 bg-white max-lg:bg-zinc-100 pt-24 pb-6 max-lg:pb-8 lg:pb-12">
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

          <div className="py-3 md:py-4 lg:py-3">
            <EventOrganizedBySection
              organizerName={event.organizer}
              organizerMatch={organizerMatch}
              listedEventCount={organizerListedEventsCount}
              eventId={event.id}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            {/* Main Content */}
            <div className="space-y-4 lg:col-span-2 lg:space-y-6">
              {/* Event Info */}
              <div className="relative isolate scroll-mt-28 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)] max-lg:border-zinc-300/95 max-lg:shadow-[0_6px_32px_-10px_rgba(15,23,42,0.12),0_0_0_1px_rgba(228,228,231,0.9)] max-lg:ring-1 max-lg:ring-zinc-300/60 sm:p-6 lg:rounded-3xl lg:p-6 xl:p-8">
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

              {/* Description */}
              <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_2px_24px_-14px_rgba(0,0,0,0.08)] max-lg:border-zinc-300/95 max-lg:shadow-[0_6px_32px_-10px_rgba(15,23,42,0.12),0_0_0_1px_rgba(228,228,231,0.9)] max-lg:ring-1 max-lg:ring-zinc-300/60 sm:p-6 lg:rounded-3xl lg:p-6 xl:p-8">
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
              </div>

              {/* Share */}
              <Button
                variant="outline"
                onClick={handleShare}
                className="h-11 w-full rounded-full border-zinc-300 font-medium text-zinc-700 hover:border-primary/40 hover:bg-primary/[0.04] hover:text-zinc-900 md:w-auto md:px-8"
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share Event
              </Button>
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
                  {event.ticketTypes.map((ticket) => (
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
                    "flex items-center gap-3 rounded-2xl border border-zinc-200/90 bg-white/95 px-3.5 py-2.5 shadow-[0_-8px_36px_-14px_rgba(0,0,0,0.18)] backdrop-blur-md",
                    soldOut && "opacity-75",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight text-zinc-900">
                      <span className="font-heading">{ticket.name}</span>
                      <span className="font-normal text-zinc-400"> : </span>
                      <span className="font-mono text-[12px] font-semibold tabular-nums text-zinc-600">
                        ${ticket.price}
                      </span>
                      {soldOut ? (
                        <span className="ml-1.5 font-sans text-[11px] font-medium text-zinc-400">· Sold out</span>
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
