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
      {/* Gradient blob — top-left, CSS radial gradient matching shotgun.live */}
      <div
        className="absolute left-0 top-0 w-[80vw] max-w-[1000px] h-[600px] pointer-events-none z-0"
        style={{
          background: `
            radial-gradient(ellipse 80% 70% at 15% 20%, hsla(280, 80%, 45%, 0.4) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 30% 10%, hsla(320, 70%, 50%, 0.3) 0%, transparent 60%),
            radial-gradient(ellipse 50% 60% at 5% 40%, hsla(240, 70%, 50%, 0.25) 0%, transparent 60%),
            radial-gradient(ellipse 40% 40% at 25% 35%, hsla(354, 85%, 55%, 0.2) 0%, transparent 50%)
          `,
          maskImage: 'linear-gradient(to bottom, black 30%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 30%, transparent 100%)',
        }}
      />

      {/* Navigation */}
      <Navigation blendMode />

      {/* Hero — Featured Carousel */}
      <section className="relative z-[1] pt-20 pb-12">
        <FeaturedCarousel />
      </section>

      {/* Everything below hero gets a solid dark bg to cover the gradient blob */}
      <div className="relative z-[1] bg-[#0a0a0a]">
        {/* Featured Artists */}
        <ScrollReveal className="py-12">
          <FeaturedArtists />
        </ScrollReveal>

        {/* App Promo */}
        <ScrollReveal className="py-12" delay={100}>
          <AppPromoSection />
        </ScrollReveal>

        {/* Organizer */}
        <ScrollReveal className="py-12" delay={100}>
          <OrganizerSection />
        </ScrollReveal>

        {/* Footer */}
        <ScrollReveal delay={50}>
          <Footer />
        </ScrollReveal>
      </div>
    </div>
  );
}
