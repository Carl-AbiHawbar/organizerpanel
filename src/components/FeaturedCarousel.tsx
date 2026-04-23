import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "@/components/RouterLink";
import { OptimizedImg } from "@/components/OptimizedImg";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Calendar, MapPin } from "lucide-react";

interface FeaturedEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
}

const featuredEvents: FeaturedEvent[] = [
  {
    id: "1",
    title: "Summer Music Festival 2025",
    image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600&h=900&fit=crop",
    date: "2025-07-15T20:00:00",
    venue: "Central Park",
    city: "New York",
    startingPrice: 75,
  },
  {
    id: "2",
    title: "Tech Innovation Summit",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1600&h=900&fit=crop",
    date: "2025-06-20T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
    startingPrice: 299,
  },
  {
    id: "3",
    title: "Night Jazz Experience",
    image: "https://images.unsplash.com/photo-1415201364774-f6f0bb35f28f?w=1600&h=900&fit=crop",
    date: "2025-05-28T21:00:00",
    venue: "Blue Note Club",
    city: "Los Angeles",
    startingPrice: 55,
  },
  {
    id: "4",
    title: "World Food Festival",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1600&h=900&fit=crop",
    date: "2025-08-10T11:00:00",
    venue: "City Square",
    city: "Chicago",
    startingPrice: 25,
  },
];

export function FeaturedCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % featuredEvents.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentIndex(
      (prev) => (prev - 1 + featuredEvents.length) % featuredEvents.length
    );
  }, []);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(nextSlide, 5000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, nextSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setIsAutoPlaying(false);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = () => {
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
    setTimeout(() => setIsAutoPlaying(true), 3000);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const currentEvent = featuredEvents[currentIndex];

  return (
    <div className="container mx-auto px-4 lg:px-8">
      <div
        className="relative rounded-2xl overflow-hidden border border-white/5"
        onMouseEnter={() => setIsAutoPlaying(false)}
        onMouseLeave={() => setIsAutoPlaying(true)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Anghami-style layout: image left with curved edge, colored area right */}
        <div className="relative min-h-[400px] sm:min-h-[420px] md:min-h-[460px] lg:min-h-[500px]">
          
          {/* Background color area (visible behind curved edge) */}
          <div className="absolute inset-0 bg-[#0f0f0f]" />

          {/* Slides — image with curved clip-path */}
          <div className="absolute inset-0">
            <div
              className="flex transition-transform duration-700 ease-out h-full"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {featuredEvents.map((event) => (
                <div key={event.id} className="min-w-full relative h-full">
                  <div
                    className="absolute inset-0"
                    style={{
                      clipPath: "path('M0 0 L850 0 Q720 200 780 400 Q820 500 900 600 L0 600 Z')",
                    }}
                  >
                    <OptimizedImg
                      src={event.image}
                      alt={event.title}
                      sizes="100vw"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile: full image, no clip path — override on small screens */}
          <div className="absolute inset-0 md:hidden">
            <div
              className="flex transition-transform duration-700 ease-out h-full"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {featuredEvents.map((event) => (
                <div key={event.id} className="min-w-full relative h-full">
                  <OptimizedImg
                    src={event.image}
                    alt={event.title}
                    sizes="100vw"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
                </div>
              ))}
            </div>
          </div>

          {/* Desktop curved clip with SVG overlay for smooth edge */}
          <div className="hidden md:block absolute top-0 right-0 w-[45%] h-full pointer-events-none z-10">
            <svg
              className="absolute left-0 top-0 h-full w-[120px]"
              viewBox="0 0 120 500"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M120 0 C60 100, 80 200, 40 280 C0 360, 60 420, 120 500"
                stroke="none"
                fill="#0f0f0f"
              />
              <path
                d="M120 0 L120 500 C60 420, 0 360, 40 280 C80 200, 60 100, 120 0 Z"
                fill="#0f0f0f"
              />
            </svg>
          </div>

          {/* Right side — "GET YOUR TICKETS" text (desktop) */}
          <div className="hidden md:flex absolute top-0 right-0 w-[35%] h-full z-20 flex-col justify-center items-start pl-4 lg:pl-8 pr-8 lg:pr-12">
            <h2 className="font-heading text-[28px] lg:text-[40px] xl:text-[48px] text-white leading-[0.95] uppercase">
              GET
              <br />
              YOUR
              <br />
              TICKETS
            </h2>
            <p className="text-white/50 text-[13px] lg:text-[14px] font-light mt-4 max-w-[200px]">
              Discover the best events happening near you.
            </p>
          </div>

          {/* Content overlay — bottom-left event info */}
          <div className="absolute bottom-0 left-0 right-0 md:right-[40%] p-5 sm:p-6 md:p-10 z-20">
            <div className="space-y-2 sm:space-y-3">
              <span className="inline-block px-3 py-1 text-[10px] sm:text-[11px] font-semibold tracking-wider bg-primary text-primary-foreground rounded-full uppercase">
                Featured
              </span>
              <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-heading text-white leading-[1.1]">
                {currentEvent.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-white/70 text-xs sm:text-sm">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="font-light">{formatDate(currentEvent.date)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="font-light">
                    {currentEvent.venue}, {currentEvent.city}
                  </span>
                </div>
              </div>
              {/* Buttons — hidden on mobile */}
              <div className="hidden sm:flex flex-wrap items-center gap-3 pt-2">
                <Link to={`/events/${currentEvent.id}`}>
                  <Button
                    size="lg"
                    className="bg-primary hover:bg-primary/90 rounded-full h-11 px-6 text-[13px] font-light"
                  >
                    Get Tickets — ${currentEvent.startingPrice}
                  </Button>
                </Link>
                <Link to={`/events/${currentEvent.id}`}>
                  <Button
                    size="lg"
                    variant="outline"
                    className="bg-transparent border-white/20 text-white hover:bg-white/10 rounded-full h-11 px-6 text-[13px] font-light"
                  >
                    Learn More
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Nav Arrows — hidden on mobile */}
          <button
            onClick={prevSlide}
            className="hidden sm:flex absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 items-center justify-center text-white hover:bg-white/20 transition-colors"
            aria-label="Previous slide"
          >
            <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" />
          </button>
          <button
            onClick={nextSlide}
            className="hidden sm:flex absolute right-3 md:right-[38%] top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 items-center justify-center text-white hover:bg-white/20 transition-colors"
            aria-label="Next slide"
          >
            <ChevronRight className="h-5 w-5 md:h-6 md:w-6" />
          </button>

          {/* Dots */}
          <div className="absolute bottom-3 sm:bottom-5 left-1/2 md:left-[30%] -translate-x-1/2 flex gap-2 z-30">
            {featuredEvents.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === currentIndex
                    ? "bg-white w-6 sm:w-8"
                    : "bg-white/40 w-1.5 hover:bg-white/60"
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
