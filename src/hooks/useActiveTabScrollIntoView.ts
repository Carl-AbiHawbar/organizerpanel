import * as React from "react";

/**
 * Keep the active tab/section trigger horizontally centred inside a scrollable
 * tab bar. Attach the returned ref to the scroll CONTAINER (TabsList / nav row);
 * pass the current active value so it recenters whenever the selection changes —
 * e.g. tapping a far-right tab, or switching tabs by swipe, never leaves the
 * active one hidden off-screen behind the edge fade.
 *
 * Only the container's own horizontal scroll is adjusted (scrollBy on the left
 * axis); the page is never scrolled. Honours prefers-reduced-motion.
 */
export function useActiveTabScrollIntoView<T extends HTMLElement>(
  activeValue: string | number,
): React.RefObject<T> {
  const ref = React.useRef<T>(null);

  React.useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(
      '[data-state="active"],[aria-selected="true"],[aria-current="page"]',
    );
    if (!active) return;

    const cRect = container.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    const delta = aRect.left + aRect.width / 2 - (cRect.left + cRect.width / 2);
    if (Math.abs(delta) < 4) return; // already centred enough

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollBy({ left: delta, behavior: reduceMotion ? "auto" : "smooth" });
  }, [activeValue]);

  return ref;
}
