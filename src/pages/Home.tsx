import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import heroGradient from "@/assets/hero-gradient.jpeg";

export default function Home() {
  return (
    <div className="relative bg-[#0a0a0a] min-h-screen">
      {/* Page-level gradient blob — top-left, fixed behind everything */}
      <div className="absolute left-0 top-0 w-[60vw] max-w-[800px] h-auto z-0 pointer-events-none">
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
      <section className="relative z-[1]">
        <AppPromoSection />
      </section>

      {/* Organizer */}
      <section className="relative z-[1]">
        <OrganizerSection />
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
}
