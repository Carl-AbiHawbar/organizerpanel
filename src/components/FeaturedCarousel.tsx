import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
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

  // Touch swipe handlers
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

  return (
    <div className="container mx-auto px-4 lg:px-8">
      <div
        className="relative rounded-2xl overflow-hidden bg-[#18181b]/80 backdrop-blur-sm border border-white/5"
        onMouseEnter={() => setIsAutoPlaying(false)}
        onMouseLeave={() => setIsAutoPlaying(true)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* "GET YOUR TICKETS" curved badge — top-right */}
        <div className="absolute top-0 right-0 z-20 pointer-events-none">
          <svg
            className="w-[160px] h-[160px] sm:w-[200px] sm:h-[200px] md:w-[260px] md:h-[260px]"
            viewBox="0 0 260 260"
            fill="none"
          >
            <path
              d="M260 0H80C80 0 120 10 160 50C200 90 260 180 260 260V0Z"
              fill="hsla(354, 85%, 50%, 0.9)"
            />
          </svg>
          <div className="absolute top-4 right-3 sm:top-5 sm:right-4 md:top-7 md:right-5 text-right">
            <span className="font-heading text-[11px] sm:text-[13px] md:text-[16px] text-white leading-[1.1] tracking-wide block">
              GET YOUR
            </span>
            <span className="font-heading text-[11px] sm:text-[13px] md:text-[16px] text-white leading-[1.1] tracking-wide block">
              TICKETS
            </span>
          </div>
        </div>

        {/* Slides */}
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {featuredEvents.map((event) => (
            <div key={event.id} className="min-w-full relative aspect-[4/5] sm:aspect-[16/9] md:aspect-[16/7]">
              {/* Background Image */}
              <div className="absolute inset-0">
                <img
                  src={event.image}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent" />
              </div>

              {/* Content */}
              <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-8 md:p-12">
                <div className="max-w-2xl space-y-2 sm:space-y-3 md:space-y-4">
                  <span className="inline-block px-3 py-1 text-[10px] sm:text-[11px] font-semibold tracking-wider bg-primary text-primary-foreground rounded-full uppercase">
                    Featured
                  </span>
                  <h2 className="text-xl sm:text-3xl md:text-4xl lg:text-5xl font-heading text-white leading-[1.1]">
                    {event.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 md:gap-4 text-white/80 text-xs sm:text-sm">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="font-light">{formatDate(event.date)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="font-light">
                        {event.venue}, {event.city}
                      </span>
                    </div>
                  </div>
                  {/* Buttons — hidden on mobile, visible on sm+ */}
                  <div className="hidden sm:flex flex-wrap items-center gap-3 pt-2">
                    <Link to={`/events/${event.id}`}>
                      <Button
                        size="lg"
                        className="bg-primary hover:bg-primary/90 rounded-full h-11 px-6 text-[13px] font-light"
                      >
                        Get Tickets — ${event.startingPrice}
                      </Button>
                    </Link>
                    <Link to={`/events/${event.id}`}>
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
            </div>
          ))}
        </div>

        {/* Nav Arrows — hidden on mobile */}
        <button
          onClick={prevSlide}
          className="hidden sm:flex absolute left-3 md:left-6 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 items-center justify-center text-white hover:bg-white/20 transition-colors"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" />
        </button>
        <button
          onClick={nextSlide}
          className="hidden sm:flex absolute right-3 md:right-6 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 items-center justify-center text-white hover:bg-white/20 transition-colors"
          aria-label="Next slide"
        >
          <ChevronRight className="h-5 w-5 md:h-6 md:w-6" />
        </button>

        {/* Dots */}
        <div className="absolute bottom-3 sm:bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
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
  );
}
