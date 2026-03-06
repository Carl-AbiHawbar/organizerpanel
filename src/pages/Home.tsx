import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { ScrollReveal } from "@/components/ScrollReveal";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Tazaker brand: warm red gradient, cream/gold
const HERO_GRADIENT =
  "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)";
const CREAM = "#f5f0e6";
const GOLD = "#c9a227";

interface FeaturedEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
}

// First slide: use /hero-image.png for your cutout (drop PNG with transparent background in public folder). Shape: rounded top, straight bottom.
const HERO_FALLBACK_IMAGE = "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600&h=900&fit=crop";
const featuredEvents: FeaturedEvent[] = [
  {
    id: "1",
    title: "Summer Music Festival 2025",
    image: "/hero-image.png",
    date: "2025-07-15T20:00:00",
    venue: "Central Park",
    city: "New York",
    startingPrice: 75,
  },
  {
    id: "2",
    title: "Tech Innovation Summit",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1600&h=900&fit=crop",
    date: "2025-06-20T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
    startingPrice: 299,
  },
  {
    id: "3",
    title: "Night Jazz Experience",
    image: "https://images.unsplash.com/photo-1415201364774-f6f0bb35f28f?w=1600&h=900&fit=crop",
    date: "2025-05-28T21:00:00",
    venue: "Blue Note Club",
    city: "Los Angeles",
    startingPrice: 55,
  },
  {
    id: "4",
    title: "World Food Festival",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1600&h=900&fit=crop",
    date: "2025-08-10T11:00:00",
    venue: "City Square",
    city: "Chicago",
    startingPrice: 25,
  },
];

const BELOW_HERO_BG =
  "linear-gradient(to bottom, transparent 0%, transparent 80%, rgba(245,240,230,0.35) 100%), linear-gradient(to right, rgba(245,240,230,0.7) 0%, #ffffff 16%, #ffffff 84%, rgba(245,240,230,0.7) 100%)";

export default function Home() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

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

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % featuredEvents.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + featuredEvents.length) % featuredEvents.length);
  }, []);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(nextSlide, 5000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, nextSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchEndX.current = e.touches[0].clientX;
    setIsAutoPlaying(false);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = () => {
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) diff > 0 ? nextSlide() : prevSlide();
    setTimeout(() => setIsAutoPlaying(true), 3000);
  };

  return (
    <div
      className="relative min-h-screen transition-[background] duration-300"
      style={{
        backgroundColor: scrolledPastHero ? "transparent" : "#0a0a0a",
        backgroundImage: scrolledPastHero ? BELOW_HERO_BG : undefined,
      }}
    >
      <Navigation blendMode />

      {/* Anghami-style banner: central pill image, headline top-right, tagline bottom-left — your branding (no yellow) */}
      <section ref={heroRef} className="relative z-[1] pt-14 pb-12">
        <div className="container mx-auto px-4 lg:px-8">
            {/* Content: central image with text around it */}
            <div
              className="relative flex items-center justify-center py-6 sm:py-8 md:py-10 lg:py-12 px-3 sm:px-4 md:px-6 lg:px-8 touch-pan-y"
              onMouseEnter={() => setIsAutoPlaying(false)}
              onMouseLeave={() => setIsAutoPlaying(true)}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {/* Image: more width, less height (16/9); responsive max-widths */}
              <div className="relative w-full max-w-[580px] sm:max-w-[700px] md:max-w-[820px] lg:max-w-[940px] xl:max-w-[1080px] 2xl:max-w-[1200px] aspect-[16/9] flex-shrink-0">
                {/* SVG clipPath for dent with rounded inner corner */}
                <svg width="0" height="0" aria-hidden="true">
                  <defs>
                    <clipPath id="hero-dent-rounded" clipPathUnits="objectBoundingBox">
                      <path d="M 0 0 L 0.58 0 L 0.58 0.20 Q 0.58 0.26 0.64 0.26 L 1 0.26 L 1 1 L 0 1 Z" />
                    </clipPath>
                  </defs>
                </svg>
                <div className="absolute inset-0 overflow-hidden rounded-2xl lg:rounded-[1.75rem]">
                  <div
                    className="absolute inset-0 overflow-hidden shadow-2xl bg-transparent"
                    style={{ clipPath: "url(#hero-dent-rounded)" }}
                  >
                    <div
                      className="flex h-full transition-transform duration-700 ease-out"
                      style={{ transform: `translateX(-${currentIndex * 100}%)` }}
                    >
                      {featuredEvents.map((event) => (
                        <img
                          key={event.id}
                          src={event.image}
                          alt={event.title}
                          className="min-w-full h-full object-cover object-center flex-shrink-0"
                          onError={(e) => {
                            if (event.image === "/hero-image.png") {
                              e.currentTarget.src = HERO_FALLBACK_IMAGE;
                              e.currentTarget.onerror = null;
                            }
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                {/* Half-circle arrows — desktop only; mobile uses swipe */}
                <button
                  onClick={prevSlide}
                  className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full z-10 w-7 h-14 md:w-8 md:h-16 rounded-l-full items-center justify-end pr-1 transition-colors hover:opacity-90"
                  style={{ backgroundColor: "rgba(245, 240, 230, 0.2)", color: CREAM, border: "1px solid rgba(245, 240, 230, 0.3)" }}
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="h-6 w-6 md:h-7 md:w-7" />
                </button>
                <button
                  onClick={nextSlide}
                  className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-full z-10 w-7 h-14 md:w-8 md:h-16 rounded-r-full items-center justify-start pl-1 transition-colors hover:opacity-90"
                  style={{ backgroundColor: "rgba(245, 240, 230, 0.2)", color: CREAM, border: "1px solid rgba(245, 240, 230, 0.3)" }}
                  aria-label="Next slide"
                >
                  <ChevronRight className="h-6 w-6 md:h-7 md:w-7" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                  {featuredEvents.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentIndex(i)}
                      className={`h-1.5 rounded-full transition-all duration-300 ${i === currentIndex ? "w-6" : "w-1.5 hover:opacity-80"}`}
                      style={{ backgroundColor: i === currentIndex ? CREAM : "rgba(245, 240, 230, 0.45)" }}
                      aria-label={`Go to slide ${i + 1}`}
                    />
                  ))}
                </div>
                {/* Headline in the dent — larger text */}
                <div className="absolute top-0 right-0 w-[42%] min-w-[120px] h-[26%] flex items-center justify-end pr-4 pb-1 text-right z-10 pointer-events-none">
                  <h1
                    className="font-heading text-[20px] sm:text-[28px] md:text-[36px] lg:text-[44px] xl:text-[52px] leading-[0.95] tracking-tight uppercase"
                    style={{ color: CREAM }}
                  >
                    GET TICKETS NOW
                  </h1>
                </div>
              </div>

              {/* Tagline + CTA bottom-left (Anghami: "THE WORLD IS LISTENING" + Start Playing) */}
              <div className="absolute bottom-4 left-4 md:bottom-8 md:left-8 lg:bottom-12 lg:left-12 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                <p
                  className="font-heading text-[18px] sm:text-[22px] md:text-[26px] lg:text-[30px] tracking-tight uppercase order-2 sm:order-1"
                  style={{ color: CREAM }}
                >
                  The world is listening
                </p>
                <Link
                  to="/events"
                  className="inline-flex items-center justify-center h-11 px-8 rounded-full text-[14px] font-semibold tracking-wide transition-colors hover:opacity-90 flex-shrink-0 order-1 sm:order-2"
                  style={{ backgroundColor: CREAM, color: "#3d1515" }}
                >
                  Start Exploring
                </Link>
              </div>
            </div>

            {/* Accent stripes — your brand palette */}
            <div className="flex h-[6px]">
              <div className="flex-1" style={{ backgroundColor: "#5c1a1a" }} />
              <div className="flex-1" style={{ backgroundColor: GOLD }} />
              <div className="flex-1" style={{ backgroundColor: CREAM }} />
              <div className="flex-1" style={{ backgroundColor: "#b83030" }} />
          </div>
        </div>
      </section>

      {/* Large gradient background below hero */}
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

      {/* Animated gloss sweep */}
      <div className="absolute inset-x-0 top-0 h-[900px] pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 hero-gloss" />
      </div>

      {/* Everything below hero — white + side gradients; text and branding switch for light background */}
      <div
        className={`relative z-[1] transition-colors duration-300 ${scrolledPastHero ? "below-hero-light" : "bg-[#0a0a0a]"}`}
      >
        <ScrollReveal className="py-12">
          <AppPromoSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <OrganizerSection />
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
