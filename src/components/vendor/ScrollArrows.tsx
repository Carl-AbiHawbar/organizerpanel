import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Edge affordance for a horizontally-scrollable strip (tab bar, wizard step
 * pills, section nav). Drop it as the LAST child of a `relative` wrapper around
 * the scroll container: it overlays a small chevron on whichever edge still has
 * hidden content — right when there's more to the right, left once you've
 * scrolled to the end, so the hint "switches sides" as you go. Tapping a chevron
 * nudges the strip that way.
 *
 * Purely an affordance: both arrows hide when the strip already fits, and each
 * is marked data-noswipe so a tap never bubbles into swipe-to-change-tab.
 */
export function ScrollArrows({
  atStart,
  atEnd,
  onScroll,
  className,
}: {
  atStart: boolean;
  atEnd: boolean;
  onScroll: (dir: 1 | -1) => void;
  /** Extra classes applied to BOTH buttons (e.g. vertical offset tweaks). */
  className?: string;
}) {
  const base =
    "absolute top-1/2 -translate-y-1/2 z-[2] grid place-items-center h-6 w-6 rounded-full " +
    "bg-tzc-050503/80 backdrop-blur-sm border border-tzc-e8e8c4/15 text-tzc-c9c9a4 " +
    "shadow-[0_1px_6px_rgba(0,0,0,0.45)] active:scale-95 hover:text-tzc-f6f6d6 pointer-events-auto";
  return (
    <>
      {!atStart && (
        <button
          type="button"
          data-noswipe
          tabIndex={-1}
          aria-label="Scroll left"
          onClick={() => onScroll(-1)}
          className={cn(base, "left-0.5", className)}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {!atEnd && (
        <button
          type="button"
          data-noswipe
          tabIndex={-1}
          aria-label="Scroll right"
          onClick={() => onScroll(1)}
          className={cn(base, "right-0.5", className)}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </>
  );
}
