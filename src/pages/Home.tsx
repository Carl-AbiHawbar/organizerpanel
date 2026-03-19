import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { HomeEventsSection } from "@/components/HomeEventsSection";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HeroGlossV2 } from "@/components/HeroGlossV2";
import { HeroBowtieCarousel, type BowtieSlide } from "@/components/HeroBowtieCarousel";

const HERO_FALLBACK_IMAGE = "/Hero-Banners-all/hero-banner-1.jpg";
const heroCarouselSlides: BowtieSlide[] = [
  { id: "1", title: "Summer Music Festival 2025", image: "/Hero-Banners-all/hero-banner-1.jpg" },
  { id: "2", title: "Tech Innovation Summit", image: "/Hero-Banners-all/hero-banner-2.jpg" },
  { id: "3", title: "Night Jazz Experience", image: "/Hero-Banners-all/hero-banner-3.jpg" },
  { id: "4", title: "World Food Festival", image: "/Hero-Banners-all/hero-banner-4.jpg" },
  { id: "5", title: "Main Stage Live", image: "/Hero-Banners-all/hero-banner-5.jpg" },
];

const BELOW_HERO_BG =
  "linear-gradient(to bottom, transparent 0%, transparent 80%, rgba(245,240,230,0.35) 100%), linear-gradient(to right, rgba(245,240,230,0.7) 0%, #ffffff 16%, #ffffff 84%, rgba(245,240,230,0.7) 100%)";

const NAV_THEME_COLOR = "#232323";

export default function Home() {
  const { pathname } = useLocation();
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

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
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setScrolledPastHero(!entry.isIntersecting),
      { threshold: 0, rootMargin: "0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      className="relative min-h-screen transition-[background] duration-300"
      style={{
        backgroundColor: scrolledPastHero ? "transparent" : "#0a0a0a",
        backgroundImage: scrolledPastHero ? BELOW_HERO_BG : undefined,
      }}
    >
      <Navigation blendMode={!scrolledPastHero} solidBackground={scrolledPastHero} logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />

      {/* Bow-tie clipped carousel — no solid hero background */}
      <section ref={heroRef} className="relative z-[1] pt-16 pb-6 sm:pb-10">
        <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6">
          <HeroBowtieCarousel slides={heroCarouselSlides} fallbackImage={HERO_FALLBACK_IMAGE} />
        </div>
      </section>

      <div
        className="absolute left-0 top-0 w-full h-[900px] pointer-events-none z-0"
        style={{
          background: `
            radial-gradient(ellipse 90% 80% at 10% 10%, hsla(10, 90%, 36%, 0.75) 0%, transparent 60%),
            radial-gradient(ellipse 70% 60% at 25% 5%, hsla(12, 80%, 32%, 0.55) 0%, transparent 55%),
            radial-gradient(ellipse 60% 70% at 0% 30%, hsla(5, 85%, 28%, 0.6) 0%, transparent 55%),
            radial-gradient(ellipse 80% 60% at 85% 90%, hsla(0, 0%, 100%, 0.08) 0%, transparent 50%)
          `,
          maskImage: "linear-gradient(to bottom, black 40%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 40%, transparent 100%)",
        }}
      />

      <div className="absolute inset-x-0 top-0 h-[900px] pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 hero-gloss" />
      </div>
      <HeroGlossV2 />

      <div
        className={`relative z-[1] transition-colors duration-300 ${scrolledPastHero ? "below-hero-light" : "bg-[#0a0a0a]"}`}
      >
        <ScrollReveal className="py-12">
          <AppPromoSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <OrganizerSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={80}>
          <HomeEventsSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <FeaturedArtists />
        </ScrollReveal>

        <ScrollReveal delay={50}>
          <Footer />
        </ScrollReveal>
      </div>
    </div>
  );
}
