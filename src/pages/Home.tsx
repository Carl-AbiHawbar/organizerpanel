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
      {/* Large gradient — orange top-left → white bottom-right */}
      <div
        className="absolute left-0 top-0 w-full h-[900px] pointer-events-none z-0"
        style={{
          background: `
            radial-gradient(ellipse 90% 80% at 10% 10%, hsla(25, 95%, 55%, 0.5) 0%, transparent 60%),
            radial-gradient(ellipse 70% 60% at 25% 5%, hsla(35, 90%, 60%, 0.35) 0%, transparent 55%),
            radial-gradient(ellipse 60% 70% at 0% 30%, hsla(15, 85%, 45%, 0.35) 0%, transparent 55%),
            radial-gradient(ellipse 80% 60% at 85% 90%, hsla(0, 0%, 100%, 0.08) 0%, transparent 50%)
          `,
          maskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)',
        }}
      />

      {/* Animated gloss sweep */}
      <div className="absolute inset-x-0 top-0 h-[900px] pointer-events-none z-0 overflow-hidden">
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
