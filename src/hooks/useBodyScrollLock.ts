import * as React from "react";

// Module-level ref count so several overlays can stack without one's cleanup
// unlocking the page while another is still open.
let lockCount = 0;
let savedOverflow = "";
let savedPaddingRight = "";

/**
 * Lock document body scroll while `active` is true — for BESPOKE overlays that
 * don't go through Radix Dialog / vaul Drawer (which already lock scroll). Stops
 * the page behind a full-screen sheet from scrolling or fling-bleeding.
 *
 * Ref-counted and scrollbar-width compensated so it neither double-unlocks nor
 * shifts desktop layout when the scrollbar disappears.
 */
export function useBodyScrollLock(active: boolean): void {
  React.useEffect(() => {
    if (!active) return;

    if (lockCount === 0) {
      const { body, documentElement } = document;
      savedOverflow = body.style.overflow;
      savedPaddingRight = body.style.paddingRight;
      const scrollbarW = window.innerWidth - documentElement.clientWidth;
      if (scrollbarW > 0) body.style.paddingRight = `${scrollbarW}px`;
      body.style.overflow = "hidden";
    }
    lockCount += 1;

    return () => {
      lockCount -= 1;
      if (lockCount === 0) {
        document.body.style.overflow = savedOverflow;
        document.body.style.paddingRight = savedPaddingRight;
      }
    };
  }, [active]);
}
