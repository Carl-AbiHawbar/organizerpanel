import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";

export default function Home() {
  return (
    <div className="relative">
      {/* Header with mix-blend-mode: difference for auto color inversion */}
      <Navigation blendMode />

      {/* STICKY BLACK HERO — stays pinned while content scrolls over */}
      <section
        className="sticky top-0 z-[1] h-screen w-full bg-black"
      >
        <FeaturedCarousel />
      </section>

      {/* WHITE CONTENT — slides up and over the hero */}
      <div className="relative z-10">
        {/* Curved leading edge that overlaps the hero */}
        <div className="relative">
          <svg
            viewBox="0 0 1440 80"
            fill="none"
            className="w-full h-20 block -mb-px"
            preserveAspectRatio="none"
          >
            <path
              d="M0 80h1440V20C1200 0 960 8 720 20S240 44 0 20v60z"
              fill="#0a0a0a"
            />
          </svg>
        </div>

        {/* Featured Artists — dark band */}
        <section className="bg-[#0a0a0a] py-12">
          <FeaturedArtists />
        </section>

        {/* Curved transition dark→white */}
        <div className="relative">
          <svg
            viewBox="0 0 1440 40"
            fill="none"
            className="w-full h-10 block bg-[#0a0a0a]"
            preserveAspectRatio="none"
          >
            <path
              d="M0 0h1440v30C1200 40 960 36 720 30S240 16 0 30V0z"
              fill="white"
            />
          </svg>
        </div>

        {/* White sections */}
        <div className="bg-white">
          <AppPromoSection />
          <OrganizerSection />
        </div>

        <Footer />
      </div>
    </div>
  );
}
