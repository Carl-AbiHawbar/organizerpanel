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
      {/* Gradient blob — top-left only, clipped */}
      <div className="absolute left-0 top-0 w-[70vw] max-w-[900px] max-h-[700px] overflow-hidden pointer-events-none z-0">
        <img
          src={heroGradient}
          alt=""
          aria-hidden="true"
          className="w-full h-auto object-contain opacity-80"
        />
      </div>

      {/* Navigation */}
      <Navigation blendMode />

      {/* Hero — app promo card like shotgun.live */}
      <section className="relative z-[1] pt-20 pb-12">
        <FeaturedCarousel />
      </section>

      {/* Featured Artists */}
      <section className="relative z-[1] py-12">
        <FeaturedArtists />
      </section>

      {/* App Promo */}
      <section className="relative z-[1] py-12">
        <AppPromoSection />
      </section>

      {/* Organizer */}
      <section className="relative z-[1] py-12">
        <OrganizerSection />
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
}
