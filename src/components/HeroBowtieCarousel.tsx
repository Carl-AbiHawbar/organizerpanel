import { useState, useEffect, useLayoutEffect, useRef, useId, useCallback } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BowtieSlide {
  id: string;
  image: string;
  title: string;
}

const GAP = 20;
const TRANSITION_MS = 800;

interface HeroBowtieCarouselProps {
  slides: BowtieSlide[];
  fallbackImage: string;
}

export function HeroBowtieCarousel({ slides, fallbackImage }: HeroBowtieCarouselProps) {
  const rawId = useId().replace(/:/g, "");
  const clipId = `bowtie-${rawId}`;
  const n = slides.length;
  const displaySlides = n > 0 ? [...slides, ...slides] : [];
  const total = displaySlides.length;

  const [index, setIndex] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ vw: 0, sw: 0 });
  const dragStartX = useRef(0);
  const dragStartIndex = useRef(0);
  const pauseAuto = useRef(false);
  const indexRef = useRef(0);
  const didDrag = useRef(false);
  const touchActive = useRef(false);
  indexRef.current = index;

  const active = slides[index % n] ?? slides[0];

  const updateDims = useCallback(() => {
    const vp = viewportRef.current;
    const sl = slideRef.current;
    if (!vp || !sl) return;
    setDims({ vw: vp.offsetWidth, sw: sl.offsetWidth });
  }, []);

  useLayoutEffect(() => {
    updateDims();
    const ro = new ResizeObserver(updateDims);
    if (viewportRef.current) ro.observe(viewportRef.current);
    window.addEventListener("resize", updateDims);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateDims);
    };
  }, [updateDims, slides.length]);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (!touchActive.current) return;
      e.preventDefault();
      const dx = e.touches[0].clientX - dragStartX.current;
      if (Math.abs(dx) > 10) didDrag.current = true;
      setDragOffset(dx);
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, []);

  const baseTranslate =
    dims.vw > 0 && dims.sw > 0 ? dims.vw / 2 - dims.sw / 2 - index * (dims.sw + GAP) : 0;
  const translateX = baseTranslate + (isDragging ? dragOffset : 0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (total < 2 || (e.target as HTMLElement).closest("button")) return;
      didDrag.current = false;
      dragStartX.current = e.clientX;
      dragStartIndex.current = index;
      setIsDragging(true);
      pauseAuto.current = true;
      viewportRef.current?.setPointerCapture(e.pointerId);
    },
    [total, index]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX.current;
    if (Math.abs(dx) > 10) didDrag.current = true;
    setDragOffset(dx);
  }, [isDragging]);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return;
      viewportRef.current?.releasePointerCapture(e.pointerId);
      const dx = e.clientX - dragStartX.current;
      setIsDragging(false);
      const step = dims.sw + GAP;
      if (step > 0 && Math.abs(dx) > step * 0.2) {
        const delta = Math.round(-dx / step);
        setIndex((i) => (dragStartIndex.current + delta + total) % total);
      }
      setDragOffset(0);
      window.setTimeout(() => {
        pauseAuto.current = false;
      }, 4000);
    },
    [isDragging, total, dims.sw]
  );

  const handlePointerCancel = useCallback(() => {
    setIsDragging(false);
    setDragOffset(0);
  }, []);

  const go = (delta: number) => {
    if (total < 2) return;
    pauseAuto.current = true;
    setIndex((i) => (i + delta + total) % total);
    window.setTimeout(() => {
      pauseAuto.current = false;
    }, 8000);
  };

  const setSlide = (i: number) => {
    if (total < 2) return;
    pauseAuto.current = true;
    setIndex(i);
    window.setTimeout(() => {
      pauseAuto.current = false;
    }, 8000);
  };

  const performLoopReset = useCallback(() => {
    const idx = indexRef.current;
    if (n < 1 || total < 2) return;
    if (idx === n) {
      setIsResetting(true);
      setIndex(0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsResetting(false));
      });
    } else if (idx === total - 1) {
      setIsResetting(true);
      setIndex(n - 1);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsResetting(false));
      });
    }
  }, [n, total]);

  const handleTrackTransitionEnd = useCallback(
    (e: React.TransitionEvent) => {
      if (e.target !== trackRef.current || e.propertyName !== "transform") return;
      if (isDragging) return;
      performLoopReset();
    },
    [performLoopReset, isDragging]
  );

  useEffect(() => {
    if (n < 1 || total < 2) return;
    if (index !== n && index !== total - 1) return;
    const t = setTimeout(() => {
      performLoopReset();
    }, TRANSITION_MS + 50);
    return () => clearTimeout(t);
  }, [index, n, total, performLoopReset]);

  useEffect(() => {
    if (total < 2) return;
    const t = setInterval(() => {
      if (!pauseAuto.current) setIndex((i) => i + 1);
    }, 5200);
    return () => clearInterval(t);
  }, [total]);

  const CREAM = "#f5f0e6";

  return (
    <div className="w-full">
      {/* Title on top — same as previous hero */}
      <h2
        className="font-heading text-center uppercase tracking-tight leading-none mt-8 sm:mt-12 mb-10 sm:mb-14"
        style={{
          color: CREAM,
          fontSize: "clamp(1.35rem, 5vw, 2.25rem)",
          letterSpacing: "0.08em",
        }}
      >
        GET TICKETS NOW
      </h2>

      <svg width={0} height={0} className="absolute overflow-hidden" aria-hidden>
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d="M 0 0 Q 0.5 0.095 1 0 L 1 1 Q 0.5 0.905 0 1 Z" />
          </clipPath>
        </defs>
      </svg>

      <div
        ref={viewportRef}
        className="relative mx-auto w-full max-w-[1320px] overflow-hidden select-none"
        style={{
          clipPath: `url(#${clipId})`,
          WebkitClipPath: `url(#${clipId})`,
          perspective: "1300px",
          perspectiveOrigin: "50% 45%",
          cursor: isDragging ? "grabbing" : "grab",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onTouchStart={(e) => {
          if (total < 2) return;
          didDrag.current = false;
          touchActive.current = true;
          dragStartX.current = e.touches[0].clientX;
          dragStartIndex.current = index;
          setIsDragging(true);
          pauseAuto.current = true;
        }}
        onTouchEnd={(e) => {
          if (!touchActive.current) return;
          touchActive.current = false;
          setIsDragging(false);
          const step = dims.sw + GAP;
          const endX = e.changedTouches[0].clientX;
          const dragOffsetEnd = endX - dragStartX.current;
          if (step > 0 && Math.abs(dragOffsetEnd) > step * 0.2) {
            const delta = Math.round(-dragOffsetEnd / step);
            setIndex((i) => (dragStartIndex.current + delta + total) % total);
          }
          setDragOffset(0);
          window.setTimeout(() => {
            pauseAuto.current = false;
          }, 4000);
        }}
      >
        <div
          ref={trackRef}
          className="flex items-center py-8 sm:py-12 md:py-14"
          style={{
            transform: `translateX(${translateX}px)`,
            transition:
              isDragging || isResetting
                ? "none"
                : `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
            gap: GAP,
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
          onTransitionEnd={handleTrackTransitionEnd}
        >
          {displaySlides.map((slide, i) => {
            const d = i - index;
            const abs = Math.min(Math.abs(d), 3);
            const rotateY = Math.max(-22, Math.min(22, d * -14));
            const scale = abs === 0 ? 0.86 : Math.min(1.04, 0.92 + abs * 0.04);
            const z = -abs * 55;

            return (
              <div
                key={`${slide.id}-${i}`}
                ref={i === 0 ? slideRef : undefined}
                className={cn(
                  "flex-shrink-0 overflow-hidden shadow-xl",
                  "w-[min(70vw,260px)] sm:w-[min(30vw,290px)] md:w-[min(26vw,310px)]",
                  "aspect-[3/4]"
                )}
                style={{
                  transform: `rotateY(${rotateY}deg) scale(${scale}) translateZ(${z}px)`,
                  transformStyle: "preserve-3d",
                  transition: "transform 0.8s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.5s ease",
                  opacity: abs > 2 ? 0.4 : 1,
                }}
              >
                <Link
                  to={`/events/${slide.id}`}
                  className="block w-full h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-sm"
                  onClick={(e) => {
                    if (didDrag.current) {
                      e.preventDefault();
                      e.stopPropagation();
                      return;
                    }
                    if (i !== index) {
                      e.preventDefault();
                      setSlide(i);
                    }
                  }}
                >
                  <img
                    src={slide.image}
                    alt={slide.title}
                    className="h-full w-full object-cover pointer-events-none"
                    draggable={false}
                    onError={(ev) => {
                      if (slide.image?.startsWith("/Hero-Banners-all/")) {
                        ev.currentTarget.src = fallbackImage;
                        ev.currentTarget.onerror = null;
                      }
                    }}
                  />
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 sm:mt-8 flex justify-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => go(-1)}
          className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-white/45 bg-transparent text-white transition-all duration-300 hover:border-white/80 hover:bg-white/5 hover:scale-105 active:scale-95"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-white/45 bg-transparent text-white transition-all duration-300 hover:border-white/80 hover:bg-white/5 hover:scale-105 active:scale-95"
          aria-label="Next slide"
        >
          <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.5} />
        </button>
      </div>

      <p className="mx-auto mt-4 max-w-lg px-4 text-center text-sm font-light text-white/50 line-clamp-2">
        {active.title}
      </p>
    </div>
  );
}
