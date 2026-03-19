import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export interface HeroSlide {
  id: string;
  /** Short label for top menu (Webflow-style: Wizardry + 01) */
  menuShort: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
}

const BRAND_GRADIENT =
  "linear-gradient(135deg, hsl(5, 55%, 22%) 0%, hsl(10, 55%, 42%) 55%, hsl(10, 65%, 52%) 100%)";

interface HeroMenuSliderProps {
  slides: HeroSlide[];
  fallbackImage: string;
}

export function HeroMenuSlider({ slides, fallbackImage }: HeroMenuSliderProps) {
  const { t, dir } = useLanguage();
  const isRtl = dir === "rtl";
  const [index, setIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const dragRef = useRef({ x: 0, active: false });

  const n = slides.length;
  const active = slides[index] ?? slides[0];

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => (i + delta + n) % n);
      setAutoPlay(false);
    },
    [n]
  );

  useEffect(() => {
    if (!autoPlay || n < 2) return;
    const tmr = setInterval(() => setIndex((i) => (i + 1) % n), 6500);
    return () => clearInterval(tmr);
  }, [autoPlay, n]);

  /** Drag anywhere except buttons/links — matches Webflow “DRAG” slider */
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragRef.current = { x: e.clientX, active: true };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const dx = e.clientX - dragRef.current.x;
    if (Math.abs(dx) < 56) return;
    go(isRtl ? (dx > 0 ? 1 : -1) : dx < 0 ? 1 : -1);
  };

  const touchStart = useRef(0);
  const onTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    touchStart.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const dx = touchStart.current - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 48) {
      setAutoPlay(false);
      go(isRtl ? (dx < 0 ? 1 : -1) : dx > 0 ? 1 : -1);
    }
  };

  const subtitle = [
    format(new Date(active.date), "EEE d MMM yyyy"),
    active.venue,
    active.city,
    active.startingPrice > 0 ? `${t("hero.from")} $${active.startingPrice}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="w-full relative min-h-[min(92vh,980px)] sm:min-h-[min(90vh,920px)] overflow-hidden rounded-2xl sm:rounded-3xl ring-1 ring-white/10 shadow-2xl isolate"
      dir={dir}
      onMouseEnter={() => setAutoPlay(false)}
      onMouseLeave={() => setAutoPlay(true)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ cursor: "grab" }}
    >
      {/* Full-bleed slides */}
      {slides.map((slide, i) => (
        <img
          key={slide.id}
          src={slide.image}
          alt=""
          className={cn(
            "absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-1000 ease-out",
            i === index ? "opacity-100 z-0 scale-100" : "opacity-0 z-0 scale-105"
          )}
          onError={(e) => {
            if (slide.image?.startsWith("/Hero-Banners-all/")) {
              e.currentTarget.src = fallbackImage;
              e.currentTarget.onerror = null;
            }
          }}
          draggable={false}
        />
      ))}

      <div
        className="absolute inset-0 z-[1] pointer-events-none bg-gradient-to-b from-black/75 via-black/25 to-black/90"
        aria-hidden
      />

      {/* Overlay UI — Webflow T.RICKS structure */}
      <div className="relative z-10 flex min-h-[min(92vh,980px)] sm:min-h-[min(90vh,920px)] flex-col px-5 pt-8 pb-10 sm:px-8 sm:pt-10 sm:pb-14 md:px-12 md:pt-12 md:pb-16 pointer-events-none">
        <div className="pointer-events-auto flex justify-end">
          <span
            className="text-[11px] sm:text-xs tracking-[0.4em] uppercase font-light text-white/50"
            style={{ fontFamily: "inherit" }}
          >
            {t("hero.drag")}
          </span>
        </div>

        {/* Horizontal numbered menu — Wizardry01 · Patreon02 style */}
        <nav
          className="pointer-events-auto mt-10 sm:mt-14 md:mt-20 flex flex-nowrap items-baseline gap-x-0.5 sm:gap-x-2 md:gap-x-3 overflow-x-auto overflow-y-visible pb-2 -mx-5 px-5 sm:mx-0 sm:px-0 scrollbar-thin [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20"
          aria-label="Featured slides"
        >
          {slides.map((slide, i) => {
            const on = i === index;
            const num = String(i + 1).padStart(2, "0");
            return (
              <span key={slide.id} className="inline-flex items-baseline">
                {i > 0 && (
                  <span className="text-white/15 text-lg sm:text-xl font-light px-1 sm:px-2 select-none" aria-hidden>
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIndex(i);
                    setAutoPlay(false);
                  }}
                  className={cn(
                    "font-heading text-left rtl:text-right transition-all duration-500 ease-out inline-flex items-baseline gap-0.5 sm:gap-1",
                    on
                      ? "text-white scale-100 opacity-100"
                      : "text-white/35 hover:text-white/55 scale-[0.92] sm:scale-95 opacity-90 hover:opacity-100"
                  )}
                >
                  <span
                    className={cn(
                      "tracking-tight leading-none",
                      on
                        ? "text-[clamp(1.5rem,5.5vw,3.75rem)]"
                        : "text-[clamp(1.1rem,3.5vw,2rem)]"
                    )}
                  >
                    {slide.menuShort}
                  </span>
                  <span
                    className={cn(
                      "tabular-nums tracking-tight align-top",
                      on ? "text-[clamp(0.65rem,1.8vw,1rem)] opacity-80" : "text-[clamp(0.55rem,1.4vw,0.85rem)] opacity-50"
                    )}
                  >
                    {num}
                  </span>
                </button>
              </span>
            );
          })}
        </nav>

        {/* Secondary row — Consulting · Custom Code · Cloneables */}
        <div
          className={cn(
            "pointer-events-auto mt-5 sm:mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[11px] sm:text-xs tracking-[0.12em] uppercase text-white/40"
          )}
        >
          <Link to="/events" className="hover:text-white/70 transition-colors">
            {t("nav.events")}
          </Link>
          <span className="text-white/20">·</span>
          <Link to="/organizers" className="hover:text-white/70 transition-colors">
            {t("nav.organizers")}
          </Link>
          <span className="text-white/20">·</span>
          <Link to="/artists" className="hover:text-white/70 transition-colors">
            {t("nav.artists")}
          </Link>
        </div>

        {/* Spacer pushes headline down like Webflow */}
        <div className="flex-1 min-h-[4rem] sm:min-h-[6rem]" />

        {/* # Becoming a webflow wizard — massive headline + subtitle */}
        <div
          className={cn(
            "pointer-events-auto max-w-[95%] sm:max-w-5xl",
            isRtl ? "mr-auto text-right" : "ml-auto text-left"
          )}
        >
          <h1
            key={active.id}
            className="font-heading text-white leading-[0.92] tracking-tight animate-in fade-in slide-in-from-bottom-3 duration-700 fill-mode-both"
            style={{
              fontSize: "clamp(2.25rem, 10vw, 5.75rem)",
            }}
          >
            <span className="text-[#c9a227] font-normal"># </span>
            {active.title}
          </h1>
          <p
            key={`sub-${active.id}`}
            className="mt-5 sm:mt-7 text-base sm:text-lg md:text-xl text-white/55 font-light max-w-2xl leading-relaxed animate-in fade-in slide-in-from-bottom-2 duration-700 delay-100 fill-mode-both"
          >
            {subtitle}
          </p>
          <div className="mt-8 sm:mt-10">
            <Link
              to={`/events/${active.id}`}
              className="pointer-events-auto inline-flex items-center justify-center rounded-full px-9 py-3.5 text-sm font-medium tracking-wide text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: BRAND_GRADIENT }}
            >
              {t("hero.getTickets")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
