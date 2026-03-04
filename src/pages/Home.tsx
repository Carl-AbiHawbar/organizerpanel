import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[#0a0a0a]">
      {/* Curved accent shape + gloss sweep behind hero */}
      <div className="absolute inset-x-0 top-0 h-[700px] pointer-events-none z-0 overflow-hidden">
        {/* Curved blob shape */}
        <svg
          className="absolute -top-20 -left-20 w-[110vw] h-[700px]"
          viewBox="0 0 1440 700"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M0 0h1440v420c0 0-200 180-500 200S400 500 200 520S0 580 0 580V0z"
            fill="url(#heroGrad)"
          />
          <defs>
            <linearGradient id="heroGrad" x1="0" y1="0" x2="1440" y2="700" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="hsla(354,85%,45%,0.4)" />
              <stop offset="40%" stopColor="hsla(354,70%,35%,0.2)" />
              <stop offset="100%" stopColor="hsla(354,60%,25%,0)" />
            </linearGradient>
          </defs>
        </svg>

        {/* Animated gloss sweep */}
        <div className="absolute inset-0 hero-gloss" />
      </div>

      {/* Navigation */}
      <Navigation blendMode />

      {/* Hero — Featured Carousel */}
      <section className="relative z-[1] pt-20 pb-12">
        <FeaturedCarousel />
      </section>

      {/* Everything below hero */}
      <div className="relative z-[1] bg-[#0a0a0a]">
        <ScrollReveal className="py-12">
          <FeaturedArtists />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <AppPromoSection />
        </ScrollReveal>

        <ScrollReveal className="py-12" delay={100}>
          <OrganizerSection />
        </ScrollReveal>

        <ScrollReveal delay={50}>
          <Footer />
        </ScrollReveal>
      </div>
    </div>
  );
}
