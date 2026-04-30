/**
 * DESKTOP HOME LAYOUT LOCK — Do not change hero/main fold on desktop (lg+) without explicit user override.
 * See: `.cursor/rules/home-desktop-hero-lock.mdc` (always applied). Phrase to ignore: "ignore the home desktop lock".
 */
import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { HomeEventsSection } from "@/components/HomeEventsSection";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HeroBowtieCarousel, type BowtieSlide } from "@/components/HeroBowtieCarousel";
import { WhatsAppChatBubble } from "@/components/WhatsAppChatBubble";
import { toWebpCandidateUrl } from "@/lib/toWebpUrl";

/* Bump ?v= when hero assets change so browsers/CDNs don’t keep old images */
const HERO_IMG_V = "?v=3";
const HERO_FALLBACK_IMAGE = `/media/hero-banners/hero-banner-1.png${HERO_IMG_V}`;
const heroCarouselSlides: BowtieSlide[] = [
  {
    id: "1",
    title: "Anyma presents ÆDEN — Beirut",
    dateLine: "July 10 | 9:00PM",
    organizerName: "ÆDEN Beirut",
    image: `/media/hero-banners/hero-banner-1.png${HERO_IMG_V}`,
  },
  {
    id: "2",
    title: "Amr Diab — Beirut",
    dateLine: "August 1 | 8:00PM",
    organizerName: "Rotana Live",
    image: `/media/hero-banners/hero-banner-2.png${HERO_IMG_V}`,
  },
  {
    id: "3",
    title: "Creator Summit — 2nd edition",
    dateLine: "March 14 | 2:00PM",
    organizerName: "Tazaker Studios",
    image: `/media/hero-banners/hero-banner-3.png${HERO_IMG_V}`,
  },
  {
    id: "4",
    title: "Festival",
    dateLine: "July 10 | 6:00PM",
    organizerName: "Summer Sound Collective",
    image: `/media/hero-banners/hero-banner-4.png${HERO_IMG_V}`,
  },
  {
    id: "5",
    title: "Club Heshir Beshir — Easter edition",
    dateLine: "April 4 | 10:00PM",
    organizerName: "Heshir Beshir",
    image: `/media/hero-banners/hero-banner-5.png${HERO_IMG_V}`,
  },
];

/** Initial bow-tie center index (same as `initialCenteredIndex` in HeroBowtieCarousel) — used to preload LCP hero art. */
const INITIAL_HERO_CENTER_INDEX = Math.floor((heroCarouselSlides.length - 1) / 2);

const NAV_THEME_COLOR = "#232323";

/** Below this fraction of the hero still visible, treat as “past hero” (white bg / nav solid). Higher = switches earlier while scrolling. */
const HERO_SCROLL_WHITE_RATIO = 0.34;

const HERO_INTERSECTION_THRESHOLDS = [
  0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.32, 0.34, 0.38, 0.45, 0.55, 0.7, 0.85, 1,
];

/**
 * Wide + very short inner viewport (~1521×730): enable extra vertical scale on the hero
 * so arrows stay visible while keeping the same fold + upcoming-events peek as other laptops.
 */
function shouldShortWidePeekLayout(innerW: number, innerH: number) {
  return innerW >= 1490 && innerW <= 1560 && innerH >= 660 && innerH <= 800;
}

/**
 * Wide ~1536-class width + height 720–800 (e.g. 1536×730): allow a taller hero fold than the default
 * `100svh - 8rem` cap so short-wide peek scaling stays near 1. Does **not** apply at 1536×826 (h > 800).
 */
function shouldRelaxedHeroFoldMax(innerW: number, innerH: number) {
  return innerW >= 1490 && innerW <= 1560 && innerH >= 720 && innerH <= 800;
}

/** Narrow band around 1536×730 only — nudge Book now → organizer toward fusion; 1536×826 excluded (h > 736). */
function shouldNudgeHeroStack1536x730(innerW: number, innerH: number) {
  return innerW >= 1528 && innerW <= 1544 && innerH >= 724 && innerH <= 736;
}

/**
 * ~1536×826-class laptops (wider innerWidth/height tolerance so OS zoom / window chrome still matches).
 * Whole hero stack shifts up — mutually exclusive with 730 height band.
 */
function shouldNudgeHeroStack1536x826Up(innerW: number, innerH: number) {
  return innerW >= 1408 && innerW <= 1680 && innerH >= 760 && innerH <= 940;
}

/**
 * ~12–13" laptop viewports (e.g. MacBook Air/Pro at lg width + short height): nudge Book now → organizer
 * block up so the fold reads correctly; does not apply to large monitors or mobile.
 */
function shouldCompact12InchHeroLayout(innerW: number, innerH: number) {
  return innerW >= 1024 && innerW <= 1512 && innerH >= 620 && innerH <= 900;
}

/** Tight desktop monitor band (~1521×730): allow controlled hero growth without affecting laptop/tall desktop presets. */
function shouldMonitorGrow1521x730Layout(innerW: number, innerH: number) {
  return innerW >= 1500 && innerW <= 1599 && innerH >= 700 && innerH <= 760;
}

function shouldShrink1905x945HeroLayout(innerW: number, innerH: number) {
  return innerW >= 1880 && innerW <= 1930 && innerH >= 920 && innerH <= 970;
}

function shouldShrink1351x633HeroLayout(innerW: number, innerH: number) {
  return innerW >= 1320 && innerW <= 1380 && innerH >= 610 && innerH <= 660;
}

export default function Home() {
  const { pathname } = useLocation();
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [heroShortWidePeek, setHeroShortWidePeek] = useState(false);
  const [heroRelaxedFoldMax, setHeroRelaxedFoldMax] = useState(false);
  const [hero1536x730StackNudge, setHero1536x730StackNudge] = useState(false);
  const [hero1536x826StackUp, setHero1536x826StackUp] = useState(false);
  const [heroCompact12Inch, setHeroCompact12Inch] = useState(false);
  const [hero1521x730MonitorGrow, setHero1521x730MonitorGrow] = useState(false);
  const [hero1905x945Shrink, setHero1905x945Shrink] = useState(false);
  const [hero1351x633Shrink, setHero1351x633Shrink] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sync = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setHeroShortWidePeek(shouldShortWidePeekLayout(w, h));
      setHeroRelaxedFoldMax(shouldRelaxedHeroFoldMax(w, h));
      setHero1536x730StackNudge(shouldNudgeHeroStack1536x730(w, h));
      setHero1536x826StackUp(shouldNudgeHeroStack1536x826Up(w, h));
      setHeroCompact12Inch(shouldCompact12InchHeroLayout(w, h));
      setHero1521x730MonitorGrow(shouldMonitorGrow1521x730Layout(w, h));
      setHero1905x945Shrink(shouldShrink1905x945HeroLayout(w, h));
      setHero1351x633Shrink(shouldShrink1351x633HeroLayout(w, h));
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    const isHomeAtTop = pathname === "/" && !scrolledPastHero;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (isHomeAtTop) {
      document.body.classList.add("home-hero-visible");
      if (meta) meta.setAttribute("content", "#000000");
    } else {
      document.body.classList.remove("home-hero-visible");
      if (meta) meta.setAttribute("content", NAV_THEME_COLOR);
    }
    return () => {
      document.body.classList.remove("home-hero-visible");
      if (meta) meta.setAttribute("content", NAV_THEME_COLOR);
    };
  }, [pathname, scrolledPastHero]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const slide = heroCarouselSlides[INITIAL_HERO_CENTER_INDEX];
    const href = toWebpCandidateUrl(slide.image) ?? slide.image;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = href;
    link.setAttribute("fetchpriority", "high");
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        const past =
          !entry.isIntersecting ||
          (entry.intersectionRatio > 0 && entry.intersectionRatio < HERO_SCROLL_WHITE_RATIO);
        setScrolledPastHero(past);
      },
      { threshold: HERO_INTERSECTION_THRESHOLDS, rootMargin: "0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="relative min-h-screen bg-white">
      <Navigation
        blendMode={!scrolledPastHero}
        solidBackground={scrolledPastHero}
        lightBackdropForMenu={scrolledPastHero}
        logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png"
      />

      {/* Rust sun behind nav (z below nav) — see `.home-nav-neon-sun` in index.css */}
      <div
        className={`home-nav-neon-sun pointer-events-none fixed left-0 top-0 z-[49] transition-opacity duration-500 ease-out ${
          scrolledPastHero ? "opacity-0" : "opacity-100 home-nav-neon-sun--pulse"
        }`}
        aria-hidden
      />

      {/* Bow-tie clipped carousel — matches carl-tazaker-main */}
      {/* Pulled up toward nav (Book now → organizer block); see hero spacer in HeroBowtieCarousel */}
      <section
        ref={heroRef}
        className={`home-hero-fold relative z-[1] isolate overflow-x-hidden bg-black pt-[2.45rem] max-lg:pb-[calc(0.75rem+10px)] lg:pb-[calc(1.68rem+14px)] ${
          heroCompact12Inch
            ? "lg:pt-[0.5rem]"
            : hero1536x826StackUp
              ? "lg:pt-[0.58rem]"
              : /* ~1536×730 band only (`shouldNudgeHeroStack1536x730`): tuck fold closer to nav */
                hero1536x730StackNudge
                ? "lg:pt-[0.125rem]"
                : "lg:pt-[1.28rem]"
        } ${heroRelaxedFoldMax ? "home-hero-fold--relaxed-short-wide-max" : ""} ${
          hero1521x730MonitorGrow ? "home-hero-fold--monitor-grow-1521" : ""
        }`}
      >
        {/* Scoped to hero fold so mobile slide transforms don’t parallax against a root-tall svh layer (see index.css .hero-sun-backdrop). */}
        <div className="hero-sun-backdrop pointer-events-none absolute inset-0 z-0" aria-hidden>
          <div className="hero-sun-backdrop__glow hero-sun-backdrop__glow--pulse absolute inset-0" />
        </div>
        <div className="relative z-[2] mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:max-w-none lg:px-4 xl:px-8">
          <HeroBowtieCarousel
            slides={heroCarouselSlides}
            fallbackImage={HERO_FALLBACK_IMAGE}
            shortWidePeekLayout={heroShortWidePeek}
            compact12InchHeroLayout={heroCompact12Inch}
            nudgeDesktopHeroStack1536x730={hero1536x730StackNudge}
            nudgeDesktopHeroStack1536x826Up={hero1536x826StackUp}
            monitorGrow1521x730Layout={hero1521x730MonitorGrow}
            shrink1905x945HeroLayout={hero1905x945Shrink}
            shrink1351x633HeroLayout={hero1351x633Shrink}
          />
        </div>
      </section>

      {/* Uplight from the white section below — stays behind hero content (z-0) */}
      <div
        className={`hero-bottom-neon pointer-events-none fixed bottom-0 left-0 right-0 z-0 transition-opacity duration-500 ease-out ${
          scrolledPastHero ? "opacity-0" : "opacity-100 hero-bottom-neon--pulse"
        }`}
        aria-hidden
      />

      <div
        className={`relative z-[1] below-hero-light ${
          hero1536x730StackNudge ? "below-hero-light--1536x730-soft-top" : "bg-white"
        }`}
      >
        <ScrollReveal
          className={
            hero1536x730StackNudge
              ? "pt-5 pb-12 sm:pt-6 sm:pb-12 lg:pt-4 lg:pb-12"
              : "py-12 max-lg:py-8"
          }
          threshold={0}
        >
          <HomeEventsSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={60}>
          <AppPromoSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <FeaturedArtists />
        </ScrollReveal>

        <ScrollReveal delay={50}>
          <Footer />
        </ScrollReveal>
      </div>

      <WhatsAppChatBubble />
    </div>
  );
}
