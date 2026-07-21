import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FitTextProps {
  children: ReactNode;
  /** Classes for the fitted inner content (e.g. font-heading, weight, leading). */
  className?: string;
  /** Largest font size in px — the button's normal/design size. Default 18 (≈ text-lg). */
  maxPx?: number;
  /** Smallest font size it will shrink to before it simply stops. Default 12. */
  minPx?: number;
}

/**
 * Shrinks its text to fit on ONE line inside the available width, so long labels
 * (or long translations) never clip or wrap — they just render a bit smaller.
 * The font-size is applied to the inner wrapper, so plain text scales while any
 * fixed-size icon (e.g. an SVG sized in rem/px) stays put and the button design,
 * padding and height are untouched. Reusable in any button/box: wrap the label
 * (and optional leading icon) in <FitText>.
 */
export function FitText({ children, className, maxPx = 18, minPx = 12 }: FitTextProps) {
  const outerRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState(maxPx);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const fit = () => {
      const available = outer.clientWidth;
      if (available <= 0) return; // not laid out yet — ResizeObserver will re-fire
      // Fast path: fits at full size → keep the design size.
      inner.style.fontSize = `${maxPx}px`;
      if (inner.scrollWidth <= available) {
        setFontSize(maxPx);
        return;
      }
      // Binary-search the largest size that fits (accounts for any fixed-size icon).
      let lo = minPx;
      let hi = maxPx;
      let best = minPx;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        inner.style.fontSize = `${mid}px`;
        if (inner.scrollWidth <= available) {
          best = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      inner.style.fontSize = `${best}px`;
      setFontSize(best);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [children, maxPx, minPx]);

  return (
    <span ref={outerRef} className="flex w-full min-w-0 items-center justify-center">
      <span
        ref={innerRef}
        className={cn("inline-flex items-center whitespace-nowrap", className)}
        style={{ fontSize }}
      >
        {children}
      </span>
    </span>
  );
}
