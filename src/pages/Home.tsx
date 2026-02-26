import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import heroGradient from "@/assets/hero-gradient.jpeg";

export default function Home() {
  return (
    <div className="relative min-h-screen">
      {/* ===== DARK ZONE (gradient → black) ===== */}
      <div className="relative bg-[#0a0a0a]">
        {/* Gradient blob — top-left, bleeds behind hero */}
        <div className="absolute left-0 top-0 w-[70vw] max-w-[900px] h-auto z-0 pointer-events-none">
          <img
            src={heroGradient}
            alt=""
            aria-hidden="true"
            className="w-full h-auto object-contain opacity-90"
          />
        </div>

        {/* Navigation */}
        <Navigation blendMode />

        {/* Hero — app promo card like shotgun.live */}
        <section className="relative z-[1] pt-20 pb-12">
          <FeaturedCarousel />
        </section>

        {/* Featured Artists — still on dark */}
        <section className="relative z-[1] py-12">
          <FeaturedArtists />
        </section>
      </div>

      {/* ===== TRANSITION: dark → white ===== */}
      <div className="relative">
        <div className="h-40 bg-gradient-to-b from-[#0a0a0a] to-white" />
      </div>

      {/* ===== WHITE ZONE ===== */}
      <div className="bg-white">
        {/* App Promo */}
        <section className="relative">
          <AppPromoSection />
        </section>

        {/* Organizer */}
        <section className="relative">
          <OrganizerSection />
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}
