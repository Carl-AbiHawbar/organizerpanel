/**
 * DESKTOP HERO LOCK — Bow-tie carousel, captions, arrows, and layout constants are frozen on desktop unless
 * the user overrides `.cursor/rules/home-desktop-hero-lock.mdc` (e.g. "ignore the home desktop lock").
 *
 * Mobile (`<lg`): horizontal slider (gradient frame, dots, swipe) — no 3D bow-tie viewport.
 */
import { useState, useEffect, useLayoutEffect, useRef, useId, useCallback } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { OptimizedImg } from "@/components/OptimizedImg";
import { cn } from "@/lib/utils";

/* Rust / ember accents aligned with `.hero-sun-backdrop__glow` (hsl ~18° / 22° / 14°) */

const heroFuturisticArrowBtnClass = cn(
  "group pointer-events-auto relative flex h-11 w-11 shrink-0 sm:h-[3.25rem] sm:w-[3.25rem] items-center justify-center",
  "rounded-[10px] border border-white/[0.14]",
  "bg-[linear-gradient(165deg,rgba(255,255,255,0.12)_0%,transparent_42%),rgba(0,0,0,0.55)]",
  "backdrop-blur-[12px] backdrop-saturate-150",
  /* Inset bevel + black “floor” glow (heavier below) so arrows read lifted / 3D on desktop */
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-1px_0_rgba(0,0,0,0.52),0_0_0_1px_rgba(0,0,0,0.22),0_4px_14px_-3px_rgba(0,0,0,0.42),0_14px_32px_-6px_rgba(0,0,0,0.58),0_26px_52px_-10px_rgba(0,0,0,0.52)]",
  "transition-all duration-300 ease-out",
  "hover:border-[hsla(22,78%,58%,0.55)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-1px_0_rgba(0,0,0,0.55),0_0_44px_-10px_rgba(234,92,40,0.45),0_8px_20px_-5px_rgba(0,0,0,0.48),0_18px_40px_-8px_rgba(0,0,0,0.65),0_32px_60px_-12px_rgba(0,0,0,0.58)]",
  "hover:bg-[linear-gradient(165deg,rgba(234,92,40,0.2)_0%,rgba(139,58,26,0.08)_45%,transparent_55%),rgba(0,0,0,0.62)]",
  "active:scale-[0.96]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsla(18,88%,54%,0.55)] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
);

/** Mobile hero footer arrows only — warm creamy fill (desktop keeps `heroFuturisticArrowBtnClass`). */
const heroMobileCreamArrowBtnClass = cn(
  "group pointer-events-auto relative flex h-10 w-10 shrink-0 sm:h-11 sm:w-11 items-center justify-center",
  "rounded-full border border-transparent bg-transparent shadow-none",
  "transition-all duration-300 ease-out",
  "hover:scale-[1.03] hover:drop-shadow-[0_0_14px_rgba(234,100,48,0.28)]",
  "active:scale-[0.96]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsla(18,78%,48%,0.5)] focus-visible:ring-offset-2 focus-visible:ring-offset-black/30"
);

const heroFuturisticArrowInnerFrameClass =
  "pointer-events-none absolute inset-[3px] rounded-[7px] border border-white/[0.06] opacity-70 transition-opacity duration-300 group-hover:opacity-100 group-hover:border-[hsla(24,82%,58%,0.38)]";

const heroMobileCreamArrowInnerFrameClass =
  "pointer-events-none absolute inset-[3px] rounded-[7px] border border-transparent opacity-0";

/** Subtle AA2C1F bloom only — avoid light/white rims on bold caps */
const heroOrganizerInnerGlowClass =
  "[text-shadow:0_0_2px_rgba(170,44,31,0.36),0_0_6px_rgba(170,44,31,0.24),0_0_12px_rgba(198,72,58,0.18)]";

/** Desktop hero date + title: tight per-glyph depth, slightly stronger below (no broad halo). */
const heroDesktopCaptionLetterDepthClass =
  "[filter:drop-shadow(0_0_0.75px_rgba(0,0,0,0.38))_drop-shadow(0_0.5px_0.5px_rgba(0,0,0,0.32))_drop-shadow(0_1px_1px_rgba(0,0,0,0.26))_drop-shadow(0_2px_2px_rgba(0,0,0,0.16))]";

/** Angular double-stroke chevrons for hero nav (HUD-style). `onLight` = creamy arrow chip (mobile). */
function HeroFuturisticArrowIcon({ direction, onLight }: { direction: "prev" | "next"; onLight?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn(
        "h-[22px] w-[22px] sm:h-6 sm:w-6 transition-[color,filter] duration-300",
        onLight
          ? "text-white/78 group-hover:text-white group-hover:drop-shadow-[0_0_10px_rgba(234,100,48,0.3)]"
          : "text-white/90 group-hover:text-white group-hover:drop-shadow-[0_0_12px_rgba(234,100,48,0.55)]"
      )}
      fill="none"
      aria-hidden
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={direction === "next" ? "scale(-1,1) translate(-24,0)" : undefined}
      >
        <path
          d="M15 5 L8 12 L15 19"
          strokeWidth="1.5"
          className={onLight ? "text-white/86" : "text-white"}
        />
        <path
          d="M18.5 7.5 L13.5 12 L18.5 16.5"
          strokeWidth="1"
          className={
            onLight
              ? "text-[hsla(20,82%,58%,0.74)] group-hover:text-[hsla(28,90%,64%,0.95)]"
              : "text-[hsla(20,82%,58%,0.72)] group-hover:text-[hsla(28,90%,64%,0.95)]"
          }
        />
      </g>
    </svg>
  );
}

function BowtieArrowButtons({
  onPrev,
  onNext,
  className,
  style,
  center,
}: {
  onPrev: () => void;
  onNext: () => void;
  className?: string;
  style?: CSSProperties;
  /** When set (mobile hero), renders prev | center | next with the chip visually centered. */
  center?: ReactNode;
}) {
  const cream = center != null;
  const arrowBtnClass = cream ? heroMobileCreamArrowBtnClass : heroFuturisticArrowBtnClass;
  const innerFrameClass = cream ? heroMobileCreamArrowInnerFrameClass : heroFuturisticArrowInnerFrameClass;
  const prevBtn = (
    <button type="button" onClick={onPrev} className={arrowBtnClass} aria-label="Previous slide">
      <span className={innerFrameClass} aria-hidden />
      <HeroFuturisticArrowIcon direction="prev" onLight={cream} />
    </button>
  );
  const nextBtn = (
    <button type="button" onClick={onNext} className={arrowBtnClass} aria-label="Next slide">
      <span className={innerFrameClass} aria-hidden />
      <HeroFuturisticArrowIcon direction="next" onLight={cream} />
    </button>
  );
  if (center != null) {
    return (
      <div className={cn("flex w-full items-center justify-center gap-2.5 sm:gap-3.5", className)} style={style}>
        <div className="flex shrink-0 justify-center">{prevBtn}</div>
        <div className="pointer-events-auto flex shrink-0 justify-center px-0.5">{center}</div>
        <div className="flex shrink-0 justify-center">{nextBtn}</div>
      </div>
    );
  }
  return (
    <div className={cn("flex justify-between gap-2", className)} style={style}>
      {prevBtn}
      {nextBtn}
    </div>
  );
}

/** Rust sweep on Book now border (organizer label uses darker fill below) */
const HERO_RUST_ACCENT_GLOW = "hsla(6, 69%, 39%, 0.95)";

/** Rotating conic-gradient border (padding-box fill + border-box sweep). `compact` = mobile hero chip; `desktop` = larger lg-only instance. */
function HeroBookNowLink({
  variant = "compact",
  tightDesktop,
  chipScale = "default",
}: {
  variant?: "compact" | "desktop";
  /** ~1536×730 band only: slightly smaller chip vs default desktop */
  tightDesktop?: boolean;
  /** Mobile only: slightly larger compact chip between arrows (same look, no desktop change). */
  chipScale?: "default" | "footer";
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const angleRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--book-angle", "40deg");
      return;
    }
    const tick = () => {
      angleRef.current = (angleRef.current + 1) % 360;
      el.style.setProperty("--book-angle", `${angleRef.current}deg`);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const bookNowStyle: CSSProperties = {
    border: "2px solid transparent",
    background: `linear-gradient(rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0.72)) padding-box, conic-gradient(from var(--book-angle, 0deg), transparent, ${HERO_RUST_ACCENT_GLOW} 10%, transparent 20%) border-box`,
    backgroundClip: "padding-box, border-box",
    WebkitBackgroundClip: "padding-box, border-box",
    backgroundOrigin: "padding-box, border-box",
  };

  return (
    <Link
      ref={ref}
      to="/events"
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-full font-sans uppercase leading-none",
        "text-white/[0.92] transition-[color,filter] duration-200 hover:brightness-110 hover:text-white",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/50",
        variant === "desktop"
          ? tightDesktop
            ? "h-10 min-h-10 max-h-10 px-7 text-[12px] font-semibold tracking-[0.11em] shadow-[0_0_18px_rgba(255,255,255,0.08)] backdrop-blur-[12px]"
            : "h-11 min-h-11 max-h-11 px-8 text-[13px] font-semibold tracking-[0.12em] shadow-[0_0_22px_rgba(255,255,255,0.09)] backdrop-blur-[12px]"
          : chipScale === "footer"
            ? cn(
                "h-7 min-h-7 max-h-7 px-3 text-[10px] font-medium tracking-[0.14em] shadow-[0_0_16px_rgba(255,255,255,0.07)] backdrop-blur-[8px]",
                "sm:h-[1.8rem] sm:min-h-[1.8rem] sm:max-h-[1.8rem] sm:px-4 sm:text-[10px] sm:tracking-[0.15em]"
              )
            : cn(
                "h-[0.5cm] max-h-[0.5cm] min-h-[0.5cm] px-[0.42rem] text-[8px] font-medium tracking-[0.14em] shadow-[0_0_14px_rgba(255,255,255,0.06)] backdrop-blur-[8px]",
                "sm:px-3 sm:tracking-[0.16em]"
              )
      )}
      style={bookNowStyle}
    >
      Book now
    </Link>
  );
}

export interface BowtieSlide {
  id: string;
  image: string;
  title: string;
  /** Shown above the title, e.g. `August 16 | 10:00PM` — font size is ½ of the title (em-relative). */
  dateLine?: string;
  /** Organizer under the title — `font-heading` + extrabold, ~0.62em vs title. */
  organizerName?: string;
}

const GAP = 25; /* ~25% wider cards → proportionally wider spacing */
const STEP_FALLBACK_SW = 400; /* ~avg width cap before measure */
/* Track min-height fallback; card heights fixed below match old 3:4 at 325/363/388px width */
const SLIDE_H_MD = 518;
const TRANSITION_MS = 800;
/** Hero card shuffle: longer glide + stagger reads more “futuristic” than a flat snap */
const HERO_SLIDE_MS = 1000;
const HERO_SLIDE_EASE = "cubic-bezier(0.17, 0.88, 0.12, 1)";
const HERO_STAGGER_MS = 42;
const DESKTOP_MQ = "(min-width: 1024px)";
/** Trigger growth on larger desktop viewports only (keep smaller screens unchanged). */
const HERO_GROW_START_WIDTH = 1600;
const HERO_GROW_START_HEIGHT = 700;
const HERO_GROW_END_WIDTH = 2200;
const HERO_GROW_MAX_SCALE = 1.22;
/** Desktop only: neighbor cards (next in queue) tilt more toward the arc center so the art reads fuller. */
const NEIGHBOR_ROTATE_Y_DESKTOP = 26;
const NEIGHBOR_ROTATE_Y_CLAMP = 32;
/** Center = primary; immediate sides = secondary; farther = tertiary */
const SCALE_CENTER = 1.08;
const SCALE_SIDE = 0.8;
const SCALE_FAR = 0.72;
/** Past this horizontal delta we treat the gesture as a drag (capture pointer, block scroll, suppress link click). */
const DRAG_THRESHOLD_PX = 10;
/** Desktop: gap below scaled card center (fraction of card height); 0 = flush to geometric bottom. */
const CAPTION_GAP_CARD_FRACTION = 0;
/** Desktop: nudges caption block under the card bottom; keep high enough that the date line is not covered by the 3D cards. */
const CAPTION_DESKTOP_TOP_OFFSET_PX = 2;
/** Reserved space below bow-tie for captions (date + 2-line title + organizer). Fixed so title wrap does not change pad/scale. */
const CAPTION_BLOCK_EST_PX = 176;
const ARROW_BTN_H_SM_UP = 52; /* sm:h-[3.25rem] */
const ARROW_BTN_H_BASE = 44; /* h-11 */
/** Desktop: `pb-[10px]` + Book now row (`variant="desktop"` ≈ h-11) — seed caption `top` before ref measure */
const BOOK_NOW_ABOVE_VIEWPORT_FALLBACK_PX = 56;
/** ~1536×730 only (`nudgeDesktopHeroStack1536x730`): slight scale-up for Book now → organizer block. */
const DESKTOP_1536x730_HERO_SCALE = 1.055;
/** ~1500–1599 × 700–760 monitor band: clamp wrapper scale vs fit pipeline (prevents tiny + huge hero). */
const MONITOR_1521_MIN_VISUAL_SCALE = 0.62;
const MONITOR_1521_MAX_VISUAL_SCALE = 0.65;
/** ~1880–1930 × 920–970: cap wrapper scale so HERO_GROW boost does not oversize the fold */
const MONITOR_1905_MAX_VISUAL_SCALE = 0.58;
/** ~1320–1380 × 610–660: cap wrapper scale for short fold + mid-width laptops (see Home.tsx) */
const MONITOR_1351_MAX_VISUAL_SCALE = 0.5;

/** First centered slide: for even n, lower middle; for odd n, true center. */
function initialCenteredIndex(slideCount: number): number {
  if (slideCount <= 0) return 0;
  return Math.floor((slideCount - 1) / 2);
}

/** Shortest signed distance from center index to slide i on a circle (for 3D fan when not duplicating slides). */
function circularDelta(i: number, centerIndex: number, slideCount: number): number {
  if (slideCount <= 0) return 0;
  let d = i - centerIndex;
  const half = slideCount / 2;
  if (d > half) d -= slideCount;
  if (d < -half) d += slideCount;
  return d;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

interface HeroBowtieCarouselProps {
  slides: BowtieSlide[];
  fallbackImage: string;
  /**
   * ~1521×730: keep same fold max-height + upcoming-events peek as other laptops, but scale
   * the hero column down so arrows + title stay inside the capped section.
   */
  shortWidePeekLayout?: boolean;
  /**
   * ~12–13" laptop viewports: shift Book now → organizer block slightly higher (see Home.tsx detector).
   */
  compact12InchHeroLayout?: boolean;
  /**
   * Tight ~1536×730 only: shift Book now → bow-tie → captions slightly toward the white fusion (see Home.tsx).
   */
  nudgeDesktopHeroStack1536x730?: boolean;
  /**
   * Tight ~1536×826 only: shift whole desktop hero stack slightly up toward nav (see Home.tsx).
   */
  nudgeDesktopHeroStack1536x826Up?: boolean;
  /**
   * Tight ~1521×730 monitor band: clamp visual scale vs fit pipeline (`desktopHeroVisualScalePreBand`) without touching other desktop presets.
   */
  monitorGrow1521x730Layout?: boolean;
  /**
   * ~1905×945-class band: cap `desktopHeroVisualScale` (see Home.tsx `shouldShrink1905x945HeroLayout`).
   */
  shrink1905x945HeroLayout?: boolean;
  /**
   * ~1351×633-class band: cap `desktopHeroVisualScale` (see Home.tsx `shouldShrink1351x633HeroLayout`).
   */
  shrink1351x633HeroLayout?: boolean;
}

export function HeroBowtieCarousel({
  slides,
  fallbackImage,
  shortWidePeekLayout = false,
  compact12InchHeroLayout = false,
  nudgeDesktopHeroStack1536x730 = false,
  nudgeDesktopHeroStack1536x826Up = false,
  monitorGrow1521x730Layout = false,
  shrink1905x945HeroLayout = false,
  shrink1351x633HeroLayout = false,
}: HeroBowtieCarouselProps) {
  const navigate = useNavigate();
  const rawId = useId().replace(/:/g, "");
  const clipId = `bowtie-${rawId}`;
  const clipIdWide = `${clipId}-wide`;
  const n = slides.length;

  const [index, setIndex] = useState(() => initialCenteredIndex(slides.length));
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRef = useRef<HTMLDivElement>(null);
  /** Hit targets for resolving clicks when the center card overlaps neighbors (z-index). */
  const slideElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const [dims, setDims] = useState({ vw: 0, sw: 0, sh: 0 });
  const dragStartX = useRef(0);
  const dragStartIndex = useRef(0);
  const pauseAuto = useRef(false);
  const didDrag = useRef(false);
  /** Mobile horizontal carousel: detect swipe vs vertical scroll. */
  const heroMobileSwipeRef = useRef({ x0: 0, y0: 0, decided: false, isHorizontal: false });
  /** Synced in pointer handlers so touchmove (native) and move logic see drag state without waiting for React. */
  const dragActiveRef = useRef(false);
  /** Only set after horizontal movement > threshold so taps still hit `<Link>` and synthesize `click`. */
  const pointerCapturedRef = useRef(false);
  const [isDesktopLg, setIsDesktopLg] = useState(false);
  const [desktopFitScale, setDesktopFitScale] = useState(1);
  /** Squeezes full hero column into `section.home-hero-fold` client height (fold + peek). */
  const [shortWidePeekScale, setShortWidePeekScale] = useState(1);
  const rootColumnRef = useRef<HTMLDivElement>(null);
  /** Single wrapper: Book now → bow-tie → captions (date/title/organizer) → arrows — adjust position/size here on desktop */
  const heroDesktopBannerBlockRef = useRef<HTMLDivElement>(null);
  /** Mobile stack: slider card (Book now between arrows in footer when 2+ slides) → dots */
  const heroMobileBannerBlockRef = useRef<HTMLDivElement>(null);
  /** Desktop: row above bow-tie viewport (Book now); caption/arrows are absolute to the same parent, so `top` must include this height */
  const bookNowRowAboveViewportRef = useRef<HTMLDivElement>(null);
  /** Desktop absolute caption column (date + title + organizer) — measured for below-viewport padding. */
  const heroDesktopCaptionStackRef = useRef<HTMLDivElement>(null);
  /** Bar under the center card: left/right arrows sit at its bottom corners (outside clip-path). */
  const [arrowBar, setArrowBar] = useState<{ top: number; width: number } | null>(null);
  /** Absolute `top` (px) for banner caption block on desktop (see syncBelowViewportLayout). */
  const [captionTopPx, setCaptionTopPx] = useState(() => {
    const sh = SLIDE_H_MD;
    const h = sh + 32 + 80;
    const capTopVp =
      h / 2 +
      (sh * SCALE_CENTER) / 2 +
      sh * CAPTION_GAP_CARD_FRACTION +
      CAPTION_DESKTOP_TOP_OFFSET_PX;
    return BOOK_NOW_ABOVE_VIEWPORT_FALLBACK_PX + capTopVp;
  });
  /** Extra padding under viewport so absolute caption (and arrows) are not clipped. */
  const [carouselPadBottom, setCarouselPadBottom] = useState(56);

  useLayoutEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ);
    const sync = () => setIsDesktopLg(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setIndex(initialCenteredIndex(n));
  }, [n]);

  const active = slides[index % n] ?? slides[0];

  const updateDims = useCallback(() => {
    const vp = viewportRef.current;
    const sl = slideRef.current;
    if (!vp || !sl) return;
    setDims({ vw: vp.offsetWidth, sw: sl.offsetWidth, sh: sl.offsetHeight });
  }, []);

  useLayoutEffect(() => {
    updateDims();
    const ro = new ResizeObserver(updateDims);
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (slideRef.current) ro.observe(slideRef.current);
    window.addEventListener("resize", updateDims);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateDims);
    };
  }, [updateDims, slides.length, isDesktopLg]);

  useLayoutEffect(() => {
    if (!isDesktopLg || dims.vw <= 0) {
      setDesktopFitScale(1);
      return;
    }
    const viewportW = typeof window !== "undefined" ? window.innerWidth : 0;
    const viewportH = typeof window !== "undefined" ? window.innerHeight : 0;
    if (viewportW >= HERO_GROW_START_WIDTH && viewportH >= HERO_GROW_START_HEIGHT) {
      /* Force no additional shrink once monitor passes requested threshold. */
      setDesktopFitScale(1);
      return;
    }
    const sw = dims.sw > 0 ? dims.sw : STEP_FALLBACK_SW;
    const stp = sw + GAP;
    const halfNeeded = stp + sw / 2 + 80;
    const halfAvail = dims.vw * 0.5 - 12;
    if (halfAvail >= halfNeeded) setDesktopFitScale(1);
    else setDesktopFitScale(Math.max(0.62, halfAvail / halfNeeded));
  }, [isDesktopLg, dims.vw, dims.sw]);

  useLayoutEffect(() => {
    if (!shortWidePeekLayout || !isDesktopLg) {
      setShortWidePeekScale(1);
      return;
    }
    const measure = () => {
      const root = rootColumnRef.current;
      if (!root) return;
      const section = root.closest("section.home-hero-fold");
      if (!section) return;
      const cap = section.clientHeight;
      /* offsetHeight ignores abs captions/arrows overflow — scrollHeight grew when title wrapped and rescale jerked the bow-tie */
      const natural = root.offsetHeight;
      if (natural <= 0 || cap <= 64) return;
      const raw = (cap - 4) / natural;
      setShortWidePeekScale(Math.min(1, Math.max(0.66, raw)));
    };
    measure();
    const ro = new ResizeObserver(() => measure());
    const root = rootColumnRef.current;
    const section = root?.closest("section.home-hero-fold");
    if (root) ro.observe(root);
    if (section) ro.observe(section);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [
    shortWidePeekLayout,
    monitorGrow1521x730Layout,
    compact12InchHeroLayout,
    nudgeDesktopHeroStack1536x730,
    nudgeDesktopHeroStack1536x826Up,
    isDesktopLg,
    slides.length,
    index,
    desktopFitScale,
    dims.sh,
  ]);

  const syncBelowViewportLayout = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) {
      setArrowBar(null);
      return;
    }
    /* Mobile / tablet: title + arrows are in normal flow below the carousel — avoids clipping. */
    if (!isDesktopLg) {
      setArrowBar(null);
      setCaptionTopPx(0);
      setCarouselPadBottom(12);
      return;
    }

    const h = vp.offsetHeight;
    const sh = dims.sh > 0 ? dims.sh : SLIDE_H_MD;
    const sw = dims.sw > 0 ? dims.sw : STEP_FALLBACK_SW;
    const bookNowH = bookNowRowAboveViewportRef.current?.offsetHeight ?? BOOK_NOW_ABOVE_VIEWPORT_FALLBACK_PX;
    const cardBottom = h / 2 + (sh * SCALE_CENTER) / 2;
    const gap = sh * CAPTION_GAP_CARD_FRACTION;

    if (n >= 2) {
      setArrowBar({
        top: bookNowH + cardBottom + 10,
        width: sw * SCALE_CENTER,
      });
    } else {
      setArrowBar(null);
    }

    const arrowBtnH =
      typeof window !== "undefined" && window.matchMedia("(min-width:640px)").matches
        ? ARROW_BTN_H_SM_UP
        : ARROW_BTN_H_BASE;
    const arrowTop = cardBottom + 10;
    const arrowBottom = n >= 2 ? arrowTop + arrowBtnH : arrowTop;
    const capTopVp = cardBottom + gap + CAPTION_DESKTOP_TOP_OFFSET_PX;
    setCaptionTopPx(bookNowH + capTopVp);

    /* Do not measure caption stack height: 2-line titles inflated padBottom and shifted the whole hero/slider. */
    const capBlock = CAPTION_BLOCK_EST_PX + 12;
    const needBelowVp = n >= 2 ? Math.max(arrowBottom, capTopVp + capBlock) : capTopVp + capBlock;
    setCarouselPadBottom(Math.max(12, needBelowVp - h + 24));
  }, [dims.sh, dims.sw, n, isDesktopLg]);

  useLayoutEffect(() => {
    syncBelowViewportLayout();
    const vp = viewportRef.current;
    const bookRow = bookNowRowAboveViewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => syncBelowViewportLayout());
    ro.observe(vp);
    if (bookRow) ro.observe(bookRow);
    return () => ro.disconnect();
  }, [
    syncBelowViewportLayout,
    desktopFitScale,
    isDesktopLg,
    nudgeDesktopHeroStack1536x730,
    nudgeDesktopHeroStack1536x826Up,
  ]);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    /* Stop vertical page scroll / overscroll while dragging; pointermove handles offset (single code path). */
    const onTouchMove = (e: TouchEvent) => {
      if (!dragActiveRef.current) return;
      const t = e.touches[0];
      if (!t) return;
      if (Math.abs(t.clientX - dragStartX.current) <= DRAG_THRESHOLD_PX) return;
      e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, [isDesktopLg]);

  const step = dims.sw > 0 ? dims.sw + GAP : STEP_FALLBACK_SW + GAP;
  const trackDragX = isDragging ? dragOffset : 0;

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (n < 2 || (e.target as HTMLElement).closest("button")) return;
      didDrag.current = false;
      pointerCapturedRef.current = false;
      dragStartX.current = e.clientX;
      dragStartIndex.current = index;
      dragActiveRef.current = true;
      setIsDragging(true);
      pauseAuto.current = true;
    },
    [n, index]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragActiveRef.current) return;
    const dx = e.clientX - dragStartX.current;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX) {
      didDrag.current = true;
      if (!pointerCapturedRef.current && viewportRef.current) {
        pointerCapturedRef.current = true;
        viewportRef.current.setPointerCapture(e.pointerId);
      }
    }
    setDragOffset(dx);
  }, []);

  const releaseCaptureIfAny = useCallback((pointerId: number) => {
    if (!pointerCapturedRef.current) return;
    pointerCapturedRef.current = false;
    try {
      viewportRef.current?.releasePointerCapture(pointerId);
    } catch {
      /* already released */
    }
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      releaseCaptureIfAny(e.pointerId);
      const dx = e.clientX - dragStartX.current;
      setIsDragging(false);
      const s = dims.sw > 0 ? dims.sw + GAP : STEP_FALLBACK_SW + GAP;
      if (s > 0 && Math.abs(dx) > s * 0.2) {
        const delta = Math.round(-dx / s);
        setIndex(mod(dragStartIndex.current + delta, n));
      }
      setDragOffset(0);
      window.setTimeout(() => {
        pauseAuto.current = false;
      }, 4000);
    },
    [n, dims.sw, releaseCaptureIfAny]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent) => {
      dragActiveRef.current = false;
      releaseCaptureIfAny(e.pointerId);
      setIsDragging(false);
      setDragOffset(0);
    },
    [releaseCaptureIfAny]
  );

  const handleLostPointerCapture = useCallback(() => {
    pointerCapturedRef.current = false;
    if (!dragActiveRef.current) return;
    dragActiveRef.current = false;
    setIsDragging(false);
    setDragOffset(0);
    window.setTimeout(() => {
      pauseAuto.current = false;
    }, 4000);
  }, []);

  const go = (delta: number) => {
    if (n < 2) return;
    pauseAuto.current = true;
    setIndex((i) => mod(i + delta, n));
    window.setTimeout(() => {
      pauseAuto.current = false;
    }, 8000);
  };

  const setSlide = (i: number) => {
    if (n < 2) return;
    pauseAuto.current = true;
    setIndex(mod(i, n));
    window.setTimeout(() => {
      pauseAuto.current = false;
    }, 8000);
  };

  const handleHeroMobileTouchStart = useCallback((e: React.TouchEvent) => {
    if (n < 2) return;
    const t = e.touches[0];
    if (!t) return;
    heroMobileSwipeRef.current = {
      x0: t.clientX,
      y0: t.clientY,
      decided: false,
      isHorizontal: false,
    };
    pauseAuto.current = true;
  }, [n]);

  const handleHeroMobileTouchMove = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    const { x0, y0, decided } = heroMobileSwipeRef.current;
    const dx = t.clientX - x0;
    const dy = t.clientY - y0;
    if (!decided && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      heroMobileSwipeRef.current.decided = true;
      heroMobileSwipeRef.current.isHorizontal = Math.abs(dx) > Math.abs(dy);
    }
    if (heroMobileSwipeRef.current.isHorizontal && Math.abs(dx) > 18) {
      e.preventDefault();
    }
  }, []);

  const handleHeroMobileTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const t = e.changedTouches[0];
      if (!t || n < 2) return;
      const { x0, isHorizontal, decided } = heroMobileSwipeRef.current;
      const dx = t.clientX - x0;
      if (decided && isHorizontal && Math.abs(dx) > 42) {
        pauseAuto.current = true;
        if (dx > 0) setIndex((i) => mod(i - 1, n));
        else setIndex((i) => mod(i + 1, n));
        window.setTimeout(() => {
          pauseAuto.current = false;
        }, 8000);
      } else {
        window.setTimeout(() => {
          pauseAuto.current = false;
        }, 4000);
      }
    },
    [n]
  );

  /**
   * Pick which slide the user meant to hit: all cards whose bbox contains the point, then
   * closest by distance to card center (fixes center card painting on top of neighbors).
   */
  const resolveSlideIndexAtPoint = useCallback(
    (clientX: number, clientY: number): number | null => {
      const candidates: { i: number; d: number }[] = [];
      for (let i = 0; i < n; i++) {
        const el = slideElsRef.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = (clientX - cx) ** 2 + (clientY - cy) ** 2;
        candidates.push({ i, d });
      }
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => a.d - b.d);
      return candidates[0].i;
    },
    [n]
  );

  const handleCarouselClick = useCallback(
    (e: React.MouseEvent) => {
      if (n < 2 || didDrag.current) return;
      if ((e.target as HTMLElement).closest("button")) return;
      const chosen = resolveSlideIndexAtPoint(e.clientX, e.clientY);
      if (chosen === null) return;
      e.preventDefault();
      e.stopPropagation();
      if (chosen !== index) {
        setSlide(chosen);
      } else {
        const id = slides[chosen % n]?.id;
        if (id) navigate(`/events/${id}`);
      }
    },
    [n, index, slides, navigate, resolveSlideIndexAtPoint]
  );

  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => {
      if (!pauseAuto.current) setIndex((i) => mod(i + 1, n));
    }, 5200);
    return () => clearInterval(t);
  }, [n]);

  if (n === 0) {
    return null;
  }

  const combinedDesktopScale = isDesktopLg ? desktopFitScale * shortWidePeekScale : 1;
  const viewportW = typeof window !== "undefined" ? window.innerWidth : 0;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 0;
  const meetsMonitorThreshold =
    isDesktopLg && viewportW >= HERO_GROW_START_WIDTH && viewportH >= HERO_GROW_START_HEIGHT;
  const wideGrowProgress = meetsMonitorThreshold
    ? Math.max(
        0,
        Math.min(1, (viewportW - HERO_GROW_START_WIDTH) / (HERO_GROW_END_WIDTH - HERO_GROW_START_WIDTH))
      )
    : 0;
  const largeScreenScaleBoost = 1 + (HERO_GROW_MAX_SCALE - 1) * wideGrowProgress;
  const baseDesktopScale = meetsMonitorThreshold ? Math.max(1, combinedDesktopScale) : combinedDesktopScale;
  const grownDesktopScale = isDesktopLg ? baseDesktopScale * largeScreenScaleBoost : combinedDesktopScale;
  const desktopHeroVisualScalePreBand =
    isDesktopLg && nudgeDesktopHeroStack1536x730
      ? grownDesktopScale * DESKTOP_1536x730_HERO_SCALE
      : grownDesktopScale;
  const desktopHeroVisualScale =
    isDesktopLg && monitorGrow1521x730Layout
      ? Math.min(
          MONITOR_1521_MAX_VISUAL_SCALE,
          Math.max(MONITOR_1521_MIN_VISUAL_SCALE, desktopHeroVisualScalePreBand)
        )
      : isDesktopLg && shrink1905x945HeroLayout
        ? Math.min(MONITOR_1905_MAX_VISUAL_SCALE, desktopHeroVisualScalePreBand)
        : isDesktopLg && shrink1351x633HeroLayout
          ? Math.min(MONITOR_1351_MAX_VISUAL_SCALE, desktopHeroVisualScalePreBand)
          : desktopHeroVisualScalePreBand;
  const applyDesktopHeroTransform =
    isDesktopLg && (desktopHeroVisualScale < 0.999 || desktopHeroVisualScale > 1.001);

  return (
    <div
      ref={rootColumnRef}
      className={cn(
        "w-full",
        compact12InchHeroLayout && "lg:-mt-[1rem]",
        nudgeDesktopHeroStack1536x730 && "lg:-mt-[0.5rem]"
      )}
    >
      {/* Residual rhythm below nav; reduced on lg+ so hero (Book now → captions) sits closer to nav */}
      <h2
        className={cn(
          "invisible pointer-events-none select-none font-heading text-center uppercase tracking-tight leading-none max-lg:mt-2 max-lg:mb-4 mt-[1.55rem] sm:mt-[2.4rem] mb-[2rem] sm:mb-[2.85rem]",
          /* lg: nudged up ~1 notch so captions/organizer stay on black above fusion (normal + 12\" laptops). */
          compact12InchHeroLayout
            ? "lg:mt-[0.12rem] lg:mb-[0.62rem]"
            : nudgeDesktopHeroStack1536x826Up
              ? "lg:mt-0 lg:mb-[0.72rem]"
              : nudgeDesktopHeroStack1536x730
                ? "lg:mt-0 lg:mb-[0.98rem]"
                : "lg:mt-[0.58rem] lg:mb-[1.05rem]"
        )}
        style={{
          fontSize: "clamp(1.35rem, 5vw, 2.25rem)",
          letterSpacing: "0.08em",
        }}
        aria-hidden="true"
      >
        &nbsp;
      </h2>

      {isDesktopLg && (
        <svg width={0} height={0} className="absolute overflow-hidden" aria-hidden>
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path d="M 0 0 Q 0.5 0.095 1 0 L 1 1 Q 0.5 0.905 0 1 Z" />
            </clipPath>
            {/* Desktop: extend past left/right bbox so tilted neighbor cards are not cut at the bow-tie edge */}
            <clipPath id={clipIdWide} clipPathUnits="objectBoundingBox">
              <path d="M -0.22 0 Q 0.5 0.095 1.22 0 L 1.22 1 Q 0.5 0.905 -0.22 1 Z" />
            </clipPath>
          </defs>
        </svg>
      )}

      {/* lg: full viewport width so wide cards + 3D tilt are not clipped by the content column */}
      <div
        className="relative z-[1] w-full lg:ml-[calc(50%-50vw)] lg:w-screen lg:max-w-[100vw]"
        style={{ paddingBottom: carouselPadBottom }}
      >
        <div
          className={cn(
            "relative z-[1] mx-auto w-full max-w-[1320px] lg:max-w-none lg:w-full",
            isDesktopLg &&
              applyDesktopHeroTransform &&
              (shortWidePeekScale < 0.998 ? "origin-[50%_0%]" : "origin-[50%_42%]")
          )}
          style={{
            transform: applyDesktopHeroTransform ? `scale(${desktopHeroVisualScale})` : undefined,
          }}
        >
          {isDesktopLg ? (
            <div
              ref={heroDesktopBannerBlockRef}
              className={cn(
                "hero-desktop-banner-block relative z-[2] w-full",
                monitorGrow1521x730Layout && "lg:-mt-[5px]",
                /* ~1536×730 only: push Book now → organizer block much lower toward fusion (Home detector). */
                nudgeDesktopHeroStack1536x730 && "lg:mt-[5.35rem]",
                /* ~1536×826-class: whole stack higher so organizer clears fusion (wider viewport match in Home). */
                nudgeDesktopHeroStack1536x826Up && "lg:-mt-[2.35rem]"
              )}
            >
          <div ref={bookNowRowAboveViewportRef} className="flex flex-col items-center pb-[10px]">
            <HeroBookNowLink variant="desktop" tightDesktop={nudgeDesktopHeroStack1536x730} />
            {n >= 2 && (
              <div
                className="mt-2 hidden lg:flex justify-center gap-2"
                role="tablist"
                aria-label="Featured events"
              >
                {slides.map((dotSlide, i) => (
                  <button
                    key={dotSlide.id}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={`Show event ${i + 1}`}
                    onClick={() => setSlide(i)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300",
                      i === index
                        ? "w-7 bg-[#AA2C1F] shadow-[0_0_14px_rgba(170,44,31,0.55)]"
                        : "w-2 bg-white/25 hover:bg-white/40"
                    )}
                  />
                ))}
              </div>
            )}
          </div>
          <div
            ref={viewportRef}
            className={cn(
              "relative w-full overflow-hidden select-none",
              "lg:overflow-visible",
              n >= 2 && "touch-none"
            )}
            style={{
              clipPath: `url(#${clipIdWide})`,
              WebkitClipPath: `url(#${clipIdWide})`,
              perspective: "1300px",
              perspectiveOrigin: "50% 45%",
              cursor: n < 2 ? "default" : isDragging ? "grabbing" : "grab",
            }}
            onPointerDownCapture={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handleLostPointerCapture}
            onClick={handleCarouselClick}
          >
          <div
            ref={trackRef}
            className="relative py-[1.6rem] sm:py-[2.45rem] md:py-[2.85rem] lg:py-[2.02rem]"
            style={{
              minHeight: dims.sh > 0 ? dims.sh + 32 : SLIDE_H_MD + 32,
              transform: `translateX(${trackDragX}px)`,
              transition: isDragging
                ? "none"
                : `transform ${HERO_SLIDE_MS}ms ${HERO_SLIDE_EASE}`,
              transformStyle: "preserve-3d",
              willChange: "transform",
            }}
          >
          {slides.map((slide, i) => {
            const d = circularDelta(i, index, n);
            const absDist = Math.abs(d);
            const abs = Math.min(absDist, 3);
            const rotateY =
              isDesktopLg && absDist === 1
                ? Math.max(
                    -NEIGHBOR_ROTATE_Y_CLAMP,
                    Math.min(NEIGHBOR_ROTATE_Y_CLAMP, d * -NEIGHBOR_ROTATE_Y_DESKTOP)
                  )
                : Math.max(-22, Math.min(22, d * -14));
            const scale =
              abs === 0 ? SCALE_CENTER : abs === 1 ? SCALE_SIDE : SCALE_FAR;
            const z = abs === 0 ? 12 : -abs * 55;
            const xOffset = d * step;
            const rotateX = abs === 0 ? 0 : -4;
            const staggerDelay = isDragging ? 0 : abs * HERO_STAGGER_MS;
            const isCenter = i === index;
            const slideTransition = isDragging
              ? "none"
              : `transform ${HERO_SLIDE_MS}ms ${HERO_SLIDE_EASE} ${staggerDelay}ms, opacity ${Math.min(600, HERO_SLIDE_MS)}ms ease-out ${staggerDelay}ms, box-shadow ${HERO_SLIDE_MS}ms ${HERO_SLIDE_EASE} ${staggerDelay}ms`;

            return (
              <div
                key={slide.id}
                ref={(el) => {
                  slideElsRef.current[i] = el;
                  if (i === 0) {
                    slideRef.current = el;
                  }
                }}
                className={cn(
                  "absolute left-1/2 top-1/2 overflow-hidden rounded-sm border border-black/70 shadow-xl",
                  /* Keep laptop-class desktops unchanged; start growth only on wider monitors. */
                  "w-[min(96vw,400px)] sm:w-[min(44vw,450px)] md:w-[min(40vw,480px)] lg:w-[min(60vw,calc(720px+max(0px,min(100vw-1500px,700px))*0.38))]",
                  "h-[433px] sm:h-[484px] md:h-[518px] lg:h-[calc(518px+max(0px,min(100vw-1500px,700px))*0.28)]"
                )}
                style={{
                  transform: `translate(calc(-50% + ${xOffset}px), -50%) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale}) translateZ(${z}px)`,
                  transformStyle: "preserve-3d",
                  transition: slideTransition,
                  opacity: abs > 2 ? 0.4 : 1,
                  zIndex: 10 - abs,
                  boxShadow: isCenter
                    ? "0 0 50px rgba(220, 90, 60, 0.22), 0 24px 56px rgba(0,0,0,0.5)"
                    : "0 10px 32px rgba(0,0,0,0.4)",
                }}
              >
                <Link
                  to={`/events/${slide.id}`}
                  draggable={false}
                  className="relative block h-full w-full cursor-inherit rounded-sm [-webkit-user-drag:none] pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  onDragStart={(e) => e.preventDefault()}
                >
                  <OptimizedImg
                    src={slide.image}
                    alt={slide.title}
                    className="h-full w-full object-cover pointer-events-none"
                    style={{
                      filter: isCenter
                        ? "brightness(1.05) saturate(1.12) contrast(1.02)"
                        : "brightness(0.9) saturate(0.88)",
                      transition: isDragging
                        ? "none"
                        : `filter ${HERO_SLIDE_MS * 0.85}ms ${HERO_SLIDE_EASE} ${staggerDelay}ms`,
                    }}
                    draggable={false}
                    priority={isCenter}
                    loading={isCenter ? "eager" : "lazy"}
                    fetchPriority={isCenter ? "high" : "low"}
                    decoding="async"
                    onError={(ev) => {
                      if (slide.image?.startsWith("/media/hero-banners/")) {
                        ev.currentTarget.src = fallbackImage;
                        ev.currentTarget.onerror = null;
                      }
                    }}
                  />
                  {/* Drawn above the photo so the frame stays visible on dark artwork (outer border can blend into imagery). */}
                  <span
                    className="pointer-events-none absolute inset-0 rounded-sm shadow-[inset_0_0_0_1px_rgba(0,0,0,0.55)]"
                    aria-hidden
                  />
                </Link>
              </div>
            );
          })}
          </div>
          </div>

              <div
                ref={heroDesktopCaptionStackRef}
                className={cn(
                  "pointer-events-none absolute left-0 right-0 z-[16] mx-auto max-w-2xl px-4 text-center text-[21.6px] sm:text-[24px] md:text-[26.4px]",
                  /* ~1536×730 band: date / title / organizer scale via root em (see Home detector) */
                  nudgeDesktopHeroStack1536x730 && "lg:text-[23.4px]"
                )}
                style={{ top: captionTopPx }}
                aria-live="polite"
              >
                {/* Date: first line under the bow-tie art, above the title; min-h keeps layout stable if empty */}
                <div className="mb-1 flex min-h-[1.2em] items-end justify-center">
                  {active.dateLine ? (
                    <p
                      className={cn(
                        "font-sans text-[0.54em] font-medium leading-tight tracking-[0.05em] text-white",
                        heroDesktopCaptionLetterDepthClass
                      )}
                    >
                      {active.dateLine}
                    </p>
                  ) : (
                    <p className="invisible font-sans text-[0.54em] leading-tight" aria-hidden>
                      &nbsp;
                    </p>
                  )}
                </div>
                <div className="relative mx-auto my-0.5 block w-full overflow-visible py-1">
                  {/* Minimal rust-neon “sun” behind title only (desktop hero) */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 z-0 aspect-[2.4/1] w-[min(96%,21rem)] max-h-[3.1em] -translate-x-1/2 -translate-y-1/2 opacity-100 blur-[50px]"
                    style={{
                      background:
                        "radial-gradient(ellipse 55% 50% at 50% 46%, hsla(28, 100%, 58%, 1) 0%, hsla(20, 95%, 48%, 0.4) 38%, hsla(20, 90%, 40%, 0.12) 58%, transparent 72%)",
                    }}
                  />
                  <p className="relative z-[1] mx-auto min-h-[1.3em] max-w-full font-heading text-[1em] leading-snug line-clamp-2 text-center">
                    <span
                      className={cn(
                        "bg-gradient-to-b from-[#FFF9E8] to-[#E8D2C2] bg-clip-text text-transparent",
                        heroDesktopCaptionLetterDepthClass
                      )}
                    >
                      {active.title}
                    </span>
                  </p>
                  {active.organizerName ? (
                    <p
                      className={cn(
                        "relative z-[1] mx-auto mt-0.5 max-w-full text-center font-heading text-[0.74em] font-extrabold uppercase leading-tight tracking-[0.085em] text-[#AA2C1F] line-clamp-1",
                        heroOrganizerInnerGlowClass
                      )}
                    >
                      {active.organizerName}
                    </p>
                  ) : (
                    <p className="invisible relative z-[1] mx-auto mt-0.5 font-heading text-[0.74em] leading-tight" aria-hidden>
                      &nbsp;
                    </p>
                  )}
                </div>
              </div>

              {n >= 2 && arrowBar && (
                <BowtieArrowButtons
                  onPrev={() => go(-1)}
                  onNext={() => go(1)}
                  className="pointer-events-none absolute left-1/2 z-[32] -translate-x-1/2"
                  style={{
                    top: arrowBar.top,
                    width: arrowBar.width,
                    maxWidth: "calc(100vw - 2rem)",
                  }}
                />
              )}
            </div>
          ) : (
            <div className="relative z-10 w-full px-3 pb-1 sm:px-4">
              <div
                ref={heroMobileBannerBlockRef}
                className="hero-mobile-banner-block relative z-[2] w-full"
              >
              <div className="relative mx-auto max-w-[min(100%,380px)]">
                <div
                  className="pointer-events-none absolute -inset-[2px] rounded-[1.2rem] opacity-90"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, hsla(22,65%,45%,0.45) 42%, rgba(255,255,255,0.06) 100%)",
                  }}
                  aria-hidden
                />
                <div className="relative flex h-[min(404px,54svh)] max-h-[min(404px,54svh)] min-h-[286px] flex-col overflow-hidden rounded-2xl border border-white/[0.15] bg-zinc-950/80 shadow-[0_0_50px_-18px_rgba(234,92,48,0.5),inset_0_1px_0_rgba(255,255,255,0.07)]">
                  <div
                    className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl"
                    onTouchStart={handleHeroMobileTouchStart}
                    onTouchMove={handleHeroMobileTouchMove}
                    onTouchEnd={handleHeroMobileTouchEnd}
                    style={{ touchAction: "pan-y" }}
                  >
                    <div
                      className="flex h-full min-h-0"
                      style={{
                        width: `${n * 100}%`,
                        transform: `translate3d(-${index * (100 / n)}%, 0, 0)`,
                        transition: `transform 500ms ${HERO_SLIDE_EASE}`,
                      }}
                    >
                      {slides.map((slide, i) => (
                        <div
                          key={slide.id}
                          className="h-full min-h-0 shrink-0 grow-0"
                          style={{ width: `${100 / n}%`, flex: `0 0 ${100 / n}%` }}
                        >
                          <Link to={`/events/${slide.id}`} className="block h-full min-h-0">
                            {/* Mobile card: image only in top band; solid black panel for copy (matches design ref). */}
                            <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-t-2xl bg-black">
                              <div className="relative h-[52%] min-h-[152px] w-full shrink-0 overflow-hidden rounded-t-2xl bg-black">
                                <OptimizedImg
                                  src={slide.image}
                                  alt={slide.title}
                                  className="h-full w-full object-cover object-center"
                                  draggable={false}
                                  priority={i === index}
                                  loading={i === index ? "eager" : "lazy"}
                                  fetchPriority={i === index ? "high" : "low"}
                                  decoding="async"
                                  onError={(ev) => {
                                    if (slide.image?.startsWith("/media/hero-banners/")) {
                                      ev.currentTarget.src = fallbackImage;
                                      ev.currentTarget.onerror = null;
                                    }
                                  }}
                                />
                                <div
                                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/40"
                                  aria-hidden
                                />
                                <div
                                  className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
                                  style={{
                                    backgroundImage:
                                      "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.4) 2px, rgba(255,255,255,0.4) 3px)",
                                  }}
                                  aria-hidden
                                />
                              </div>
                              <div className="relative flex min-h-0 flex-1 flex-col justify-start bg-black px-4 pb-5 pt-3 text-left">
                                {/* Non-desktop hero card: rust-neon sun behind copy (matches desktop caption treatment, softer in-card) */}
                                <span
                                  aria-hidden
                                  className="pointer-events-none absolute left-1/2 top-[42%] z-0 aspect-[2.1/1] w-[min(92%,16rem)] max-h-[9.5rem] -translate-x-1/2 -translate-y-1/2 opacity-[0.42] blur-[34px]"
                                  style={{
                                    background:
                                      "radial-gradient(ellipse 55% 50% at 50% 46%, hsla(28, 100%, 58%, 1) 0%, hsla(20, 95%, 48%, 0.4) 38%, hsla(20, 90%, 40%, 0.12) 58%, transparent 72%)",
                                  }}
                                />
                                <div className="relative z-[1] mb-1.5 min-h-[1.1rem]">
                                  {slide.dateLine ? (
                                    <p className="font-sans text-[0.74rem] font-medium leading-tight tracking-[0.05em] text-white">
                                      {slide.dateLine}
                                    </p>
                                  ) : (
                                    <p className="invisible font-sans text-[0.74rem] leading-tight" aria-hidden>
                                      &nbsp;
                                    </p>
                                  )}
                                </div>
                                <p className="relative z-[1] pb-[0.12em] font-heading text-[1.35rem] uppercase leading-snug tracking-[0.03em] line-clamp-3 text-left">
                                  <span className="bg-gradient-to-b from-[#FFF9E8] to-[#E8D2C2] bg-clip-text text-transparent">
                                    {slide.title}
                                  </span>
                                </p>
                                {slide.organizerName ? (
                                  <p
                                    className={cn(
                                      "relative z-[1] mt-0.5 font-heading text-[0.8rem] font-extrabold uppercase leading-tight tracking-[0.08em] text-[#AA2C1F] line-clamp-1",
                                      heroOrganizerInnerGlowClass
                                    )}
                                  >
                                    {slide.organizerName}
                                  </p>
                                ) : (
                                  <p className="invisible relative z-[1] mt-0.5 font-heading text-[0.8rem] leading-tight" aria-hidden>
                                    &nbsp;
                                  </p>
                                )}
                              </div>
                            </div>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="relative z-20 w-full shrink-0">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 z-0 rounded-b-2xl"
                      style={{
                        background: "linear-gradient(180deg, hsla(0, 0%, 0%, 1) 0%, hsla(0, 11%, 50%, 1) 100%)",
                      }}
                    />
                    {n >= 2 ? (
                      <BowtieArrowButtons
                        onPrev={() => go(-1)}
                        onNext={() => go(1)}
                        center={<HeroBookNowLink chipScale="footer" />}
                        className="relative z-10 w-full px-3 pb-0 pt-1"
                      />
                    ) : (
                      <div className="relative z-10 flex w-full justify-center px-3 pb-0 pt-1">
                        <HeroBookNowLink />
                      </div>
                    )}
                  </div>
                </div>
                {n >= 2 && (
                  <>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-0 left-1/2 z-0 h-[3.75rem] w-[min(88%,300px)] max-sm:h-[4.1rem] -translate-x-1/2 translate-y-[84%] max-sm:translate-y-[86%] opacity-[0.62] blur-[18px] sm:h-[4.25rem] sm:translate-y-[82%] sm:blur-[22px]"
                      style={{
                        background:
                          "radial-gradient(ellipse 85% 100% at 50% 0%, #000 0%, rgba(0,0,0,0.92) 22%, rgba(0,0,0,0.72) 44%, rgba(0,0,0,0.45) 64%, rgba(0,0,0,0.2) 82%, transparent 100%)",
                      }}
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-0 left-1/2 z-0 h-[3.25rem] w-[min(66%,176px)] max-sm:h-[3rem] -translate-x-1/2 translate-y-[72%] opacity-[0.18] blur-[8px] sm:blur-[12px]"
                      style={{
                        background:
                          "radial-gradient(ellipse 70% 90% at 50% 0%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 50%, transparent 78%)",
                      }}
                    />
                  </>
                )}
              </div>

              {n >= 2 && (
                <div
                  className="relative z-[1] mt-2 flex justify-center gap-2 px-2"
                  role="tablist"
                  aria-label="Featured events"
                >
                  {slides.map((dotSlide, i) => (
                    <button
                      key={dotSlide.id}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={`Show event ${i + 1}`}
                      onClick={() => setSlide(i)}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        i === index
                          ? "w-7 bg-[#AA2C1F] shadow-[0_0_14px_rgba(170,44,31,0.55)]"
                          : "w-2 bg-white/25 hover:bg-white/40"
                      )}
                    />
                  ))}
                </div>
              )}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
