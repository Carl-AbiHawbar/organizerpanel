import * as React from "react";

type PossibleRef<T> = React.Ref<T> | undefined;

function setRef<T>(ref: PossibleRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref !== null && ref !== undefined) (ref as React.MutableRefObject<T | null>).current = value;
}

/** Merge a forwarded ref with the local dismiss ref onto the same node. */
export function useComposedRefs<T>(...refs: PossibleRef<T>[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useCallback((node: T | null) => refs.forEach((ref) => setRef(ref, node)), refs);
}

/**
 * Mobile-friendly overlay dismissal.
 *
 * While a Radix overlay (dropdown menu / select / submenu) is open, a page
 * scroll or touch swipe that starts *outside* the overlay closes it instead of
 * trapping the gesture — so accidentally opening a menu mid-scroll no longer
 * blocks the page; it just closes and scrolling continues.
 *
 * How it closes: Radix dismisses the top-most dismissable layer on an Escape
 * keydown (`useEscapeKeydown` listens on `document` in the capture phase, and
 * only the highest layer reacts). We dispatch a synthetic Escape *on the
 * content node with `bubbles: false`*, so it reaches Radix's document-capture
 * listener but never bubbles up to app-level `window` keydown handlers (QR
 * scanner / assistant / seat-map editor). FocusScope returns focus to the
 * trigger with `preventScroll: true`, so closing never yanks the page.
 *
 * Scrolls that originate *inside* the overlay (a long, internally scrolling
 * list) are ignored so menus/selects stay usable.
 *
 * Returns a ref to attach to the overlay content node.
 */
export function useDismissOnScroll<T extends HTMLElement>(): React.RefObject<T> {
  const ref = React.useRef<T>(null);

  React.useEffect(() => {
    // This effect only lives while the content is mounted (i.e. overlay open).
    let touchStartY = 0;
    let armed = false;

    const node = () => ref.current;
    const isInside = (target: EventTarget | null) =>
      target instanceof Node && !!node()?.contains(target);
    const isOpen = () => node()?.getAttribute("data-state") === "open";

    const dismiss = () => {
      const n = node();
      if (!n || !isOpen()) return;
      n.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: false, cancelable: true }),
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      armed = !isInside(e.target);
      touchStartY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!armed) return;
      const y = e.touches[0]?.clientY ?? touchStartY;
      if (Math.abs(y - touchStartY) > 10) {
        armed = false;
        dismiss();
      }
    };
    const onScroll = (e: Event) => {
      if (!isInside(e.target)) dismiss();
    };
    const onWheel = (e: WheelEvent) => {
      if (!isInside(e.target)) dismiss();
    };

    const opts: AddEventListenerOptions = { passive: true, capture: true };
    window.addEventListener("touchstart", onTouchStart, opts);
    window.addEventListener("touchmove", onTouchMove, opts);
    window.addEventListener("scroll", onScroll, opts);
    window.addEventListener("wheel", onWheel, opts);
    return () => {
      window.removeEventListener("touchstart", onTouchStart, opts);
      window.removeEventListener("touchmove", onTouchMove, opts);
      window.removeEventListener("scroll", onScroll, opts);
      window.removeEventListener("wheel", onWheel, opts);
    };
  }, []);

  return ref;
}
