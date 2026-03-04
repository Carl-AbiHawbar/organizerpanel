import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HeroBanner } from "@/components/HeroBanner";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[#0a0a0a]">
      {/* Navigation */}
      <Navigation blendMode />

      {/* Hero Banner — Anghami-style neon yellow */}
      <section className="relative z-[1] pt-20">
        <HeroBanner />
      </section>

      {/* Featured Carousel */}
      <section className="relative z-[1] py-12">
        <FeaturedCarousel />
      </section>

      {/* Everything below */}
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
