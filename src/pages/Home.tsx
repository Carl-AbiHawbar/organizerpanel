import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { FeaturedArtists } from "@/components/FeaturedArtists";
import { AppPromoSection } from "@/components/AppPromoSection";
import { OrganizerSection } from "@/components/OrganizerSection";
import { useEffect, useRef, useState } from "react";

export default function Home() {
  const whiteRef = useRef<HTMLDivElement>(null);
  const [whiteVisible, setWhiteVisible] = useState(false);

  useEffect(() => {
    const el = whiteRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setWhiteVisible(entry.isIntersecting && entry.boundingClientRect.top <= 56);
      },
      { threshold: 0, rootMargin: "-56px 0px 0px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] relative">
      <Navigation forceLight={whiteVisible} />

      {/* PINNED DARK HERO — stays fixed behind */}
      <div className="fixed inset-0 z-0">
        <div className="h-screen">
          <FeaturedCarousel />
        </div>
      </div>

      {/* Spacer to allow scrolling past the pinned hero */}
      <div className="h-screen relative z-0 pointer-events-none" />

      {/* WHITE CONTENT — slides up and over the hero */}
      <div
        ref={whiteRef}
        className="relative z-10"
      >
        {/* Curved top edge for the "curtain" effect */}
        <div className="relative">
          <div className="absolute -top-12 left-0 right-0 h-12 z-10">
            <svg viewBox="0 0 1440 48" fill="none" className="w-full h-full" preserveAspectRatio="none">
              <path d="M0 48h1440V12C1200 0 960 4 720 12S240 28 0 12v36z" fill="white" />
            </svg>
          </div>
        </div>

        {/* Featured Artists — dark section sitting on top */}
        <section className="bg-[#0a0a0a] py-12">
          <FeaturedArtists />
        </section>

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
