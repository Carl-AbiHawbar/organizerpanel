import { useEffect, useState, useRef } from "react";

export const LiquidInkTransition = () => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [hasTriggered, setHasTriggered] = useState(false);
  const rafRef = useRef<number>();

  useEffect(() => {
    const handleScroll = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const triggerStart = window.innerHeight * 1.2;
        const triggerEnd = window.innerHeight * 2.0;
        const scrollY = window.scrollY;

        if (scrollY < triggerStart) {
          setScrollProgress(0);
        } else if (scrollY > triggerEnd) {
          setScrollProgress(1);
          setHasTriggered(true);
        } else {
          const progress = (scrollY - triggerStart) / (triggerEnd - triggerStart);
          setScrollProgress(Math.min(1, Math.max(0, progress)));
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (hasTriggered && scrollProgress >= 1) return null;
  if (scrollProgress === 0) return null;

  // Wave path that moves upward as user scrolls
  const waveY = 100 - scrollProgress * 120;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[2]"
      style={{ opacity: scrollProgress > 0 ? 1 : 0 }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <filter id="liquid-blur">
            <feGaussianBlur stdDeviation="0.5" />
          </filter>
        </defs>
        <path
          d={`M 0 ${waveY + 8} 
              Q 15 ${waveY - 4} 25 ${waveY + 3} 
              Q 35 ${waveY + 10} 50 ${waveY + 2} 
              Q 65 ${waveY - 6} 75 ${waveY + 5} 
              Q 85 ${waveY + 12} 100 ${waveY + 1} 
              L 100 100 L 0 100 Z`}
          fill="white"
          filter="url(#liquid-blur)"
        />
      </svg>
    </div>
  );
};
