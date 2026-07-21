import * as React from "react";

/**
 * Track how far a horizontal scroll container is scrolled so the caller can
 * show "there's more this way" edge arrows. Pass the SAME ref you already use
 * for the scroll container — it can be shared with useActiveTabScrollIntoView;
 * this hook only reads scroll geometry, it never takes ownership of the node.
 *
 * `atStart` / `atEnd` are true when the strip can't scroll further that way (or
 * isn't overflowing at all — then both are true and no arrow shows). Recomputes
 * on scroll, resize (ResizeObserver), content changes (MutationObserver), late
 * web-font swap (document.fonts.ready) and whenever `deps` change (e.g. active
 * tab / step count). LTR scroll model, to match the existing right-edge fade
 * masks on these strips.
 */
export function useScrollAffordance<T extends HTMLElement>(
  ref: React.RefObject<T>,
  deps: React.DependencyList = [],
): { atStart: boolean; atEnd: boolean; scrollByDir: (dir: 1 | -1) => void } {
  const [atStart, setAtStart] = React.useState(true);
  const [atEnd, setAtEnd] = React.useState(true);

  // Mirror the container node into state so the wiring effect re-runs when the
  // element actually mounts. The scroll strip can appear a commit or two after
  // this hook first runs (e.g. it's behind a loading skeleton, like the event
  // detail tabs), and a RefObject's stable identity would otherwise never
  // re-trigger an effect keyed on it — leaving the listeners unattached.
  const [node, setNode] = React.useState<T | null>(null);
  // Intentionally dependency-less: runs after every render to catch the element
  // appearing/disappearing (a deps array keyed on [ref, node] would miss the
  // mount, since neither changes on the render that first attaches the node).
  // The `!==` guard makes it converge — no infinite update loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (ref.current !== node) setNode(ref.current);
  });

  const measure = React.useCallback(() => {
    if (!node) return;
    // 1px slack absorbs sub-pixel rounding at the extremes.
    const max = node.scrollWidth - node.clientWidth;
    setAtStart(node.scrollLeft <= 1);
    setAtEnd(node.scrollLeft >= max - 1);
  }, [node]);

  React.useEffect(() => {
    if (!node) return;
    let cancelled = false;
    measure();
    node.addEventListener("scroll", measure, { passive: true });
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(node);
    const mo =
      typeof MutationObserver !== "undefined" ? new MutationObserver(measure) : null;
    mo?.observe(node, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", measure);
    // A late font swap reflows the labels (changing scrollWidth) without firing
    // scroll / ResizeObserver / MutationObserver — remeasure once fonts settle.
    document.fonts?.ready?.then(() => {
      if (!cancelled) measure();
    });
    return () => {
      cancelled = true;
      node.removeEventListener("scroll", measure);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [node, measure]);

  // Re-measure when caller inputs change (tab switch, steps added/removed…).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => measure(), [measure, ...deps]);

  const scrollByDir = React.useCallback(
    (dir: 1 | -1) => {
      if (!node) return;
      const reduce =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollBy({
        left: dir * Math.max(120, node.clientWidth * 0.75),
        behavior: reduce ? "auto" : "smooth",
      });
    },
    [node],
  );

  return { atStart, atEnd, scrollByDir };
}
