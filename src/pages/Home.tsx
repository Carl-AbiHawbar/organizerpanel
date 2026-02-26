import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import heroGradient from "@/assets/hero-gradient.jpeg";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[#0a0a0a]">
      {/* Gradient blob — top-left only, fades out */}
      <div
        className="absolute left-0 top-0 w-[70vw] max-w-[900px] max-h-[500px] overflow-hidden pointer-events-none z-0"
        style={{ maskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)' }}
      >
        <img
          src={heroGradient}
          alt=""
          aria-hidden="true"
          className="w-full h-auto object-contain opacity-70"
        />
      </div>

      {/* Navigation */}
      <Navigation blendMode />

      {/* Hero — app promo card like shotgun.live */}
      <section className="relative z-[1] pt-20 pb-12">
        <FeaturedCarousel />
      </section>

      {/* Everything below hero gets a solid dark bg to cover the gradient blob */}
      <div className="relative z-[1] bg-[#0a0a0a]">
        {/* Featured Artists */}
        <section className="py-12">
          <FeaturedArtists />
        </section>

        {/* App Promo */}
        <section className="py-12">
          <AppPromoSection />
        </section>

        {/* Organizer */}
        <section className="py-12">
          <OrganizerSection />
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}
