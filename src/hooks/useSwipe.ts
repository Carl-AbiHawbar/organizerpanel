import * as React from "react";

interface SwipeOptions {
  /** Finger moved right→left (next). */
  onSwipeLeft?: () => void;
  /** Finger moved left→right (previous). */
  onSwipeRight?: () => void;
  /** Minimum horizontal travel (px) to count as a swipe. */
  threshold?: number;
  /** Turn detection off (e.g. on desktop / when only one tab exists). */
  enabled?: boolean;
}

/**
 * Horizontal swipe-to-navigate that is deliberately built to COEXIST with
 * vertical page scroll, not fight it:
 *
 * - It never calls preventDefault, so the browser's native vertical scroll and
 *   momentum are completely untouched — the page always scrolls.
 * - It only fires on touchEND, after measuring the whole gesture, and only when
 *   the motion is horizontal-dominant (|dx| past the threshold AND clearly
 *   bigger than |dy|). A diagonal flick while scrolling never switches tabs.
 * - Gestures that begin inside an element marked `data-noswipe` are ignored, so
 *   inner horizontal scrollers (the tab bar itself, charts, chip rows, tables)
 *   keep their own left/right drag instead of changing the tab underneath them.
 * - Multi-touch (pinch-zoom) is ignored.
 *
 * Attach the returned ref to the swipeable CONTENT region (the tab panels), and
 * map onSwipeLeft → next tab, onSwipeRight → previous tab.
 */
export function useSwipe<T extends HTMLElement>({
  onSwipeLeft,
  onSwipeRight,
  threshold = 50,
  enabled = true,
}: SwipeOptions): React.RefObject<T> {
  const ref = React.useRef<T>(null);
  // Hold the latest callbacks in a ref so the listener effect binds once and
  // doesn't re-attach on every parent render.
  const handlers = React.useRef({ onSwipeLeft, onSwipeRight });
  handlers.current = { onSwipeLeft, onSwipeRight };

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return;

    let startX = 0;
    let startY = 0;
    let armed = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        armed = false;
        return;
      }
      const target = e.target as Element | null;
      if (target?.closest("[data-noswipe]")) {
        armed = false;
        return;
      }
      armed = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!armed) return;
      armed = false;
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      // Must be a clear horizontal swipe, not a scroll or a tap.
      if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
      if (dx < 0) handlers.current.onSwipeLeft?.();
      else handlers.current.onSwipeRight?.();
    };

    node.addEventListener("touchstart", onTouchStart, { passive: true });
    node.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      node.removeEventListener("touchstart", onTouchStart);
      node.removeEventListener("touchend", onTouchEnd);
    };
  }, [enabled, threshold]);

  return ref;
}
