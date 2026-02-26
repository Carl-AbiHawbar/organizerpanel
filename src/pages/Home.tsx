import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { LiquidInkTransition } from "@/components/LiquidInkTransition";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] relative">
      <Navigation />
      <LiquidInkTransition />

      {/* Hero Banner Carousel */}
      <div className="relative z-[3] pt-14">
        <FeaturedCarousel />
      </div>

      {/* Featured Artists */}
      <div className="relative z-[3]">
        <FeaturedArtists />
      </div>

      {/* White section */}
      <div className="relative z-[3]">
        <AppPromoSection />
        <OrganizerSection />
      </div>

      <Footer />
    </div>
  );
}
