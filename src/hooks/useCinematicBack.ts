import { useCallback } from "react";
import { useNavigate, type NavigateOptions, type To } from "react-router-dom";

/** Matches `use-mobile.tsx` — mobile keeps legacy back-arrow routing. */
const MOBILE_BREAKPOINT = 768;

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT;
}

/**
 * Duration of the cinematic blur-out for back arrows.
 * Keep in sync with the `.tz-back-leaving` animation in `src/index.css`.
 */
const LEAVE_MS = 260;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Blur + fade the just-clicked back control out, *then* run `go()`.
 *
 * Falls back to running `go()` immediately when there's no element (e.g. the
 * handler was called programmatically) or the user prefers reduced motion.
 * Idempotent per element, so a frantic double-click can't fire navigation twice.
 */
export function playCinematicBack(
  el: HTMLElement | null | undefined,
  go: () => void,
) {
  if (!el || prefersReducedMotion()) {
    go();
    return;
  }
  if (el.dataset.tzLeaving === "1") return; // already animating this control
  el.dataset.tzLeaving = "1";
  el.classList.add("tz-back-leaving");

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    go();
  };
  el.addEventListener("animationend", finish, { once: true });
  // Safety net: navigate even if `animationend` never fires (tab hidden, etc.).
  window.setTimeout(finish, LEAVE_MS + 80);
}

/** True when React Router has an in-app history entry to pop (see @remix-run/router idx). */
function canGoBackInApp(): boolean {
  const idx = window.history.state?.idx;
  return typeof idx === "number" && idx > 0;
}

/** Legacy mobile check before idx-based routing. */
function canGoBackLegacy(): boolean {
  return window.history.length > 1;
}

function useCinematicNavigate(
  fallback: To,
  options: NavigateOptions | undefined,
  mode: "back" | "to",
) {
  const navigate = useNavigate();
  return useCallback(
    (e?: { currentTarget?: EventTarget | null }) => {
      const el = (e?.currentTarget as HTMLElement | null) ?? null;
      playCinematicBack(el, () => {
        if (isMobileViewport()) {
          // Mobile: unchanged — list pages always go to `fallback`; others use legacy history check.
          if (mode === "to") {
            navigate(fallback, options);
            return;
          }
          if (canGoBackLegacy()) navigate(-1);
          else navigate(fallback, options);
          return;
        }

        // Desktop: step back through in-app history when possible.
        if (canGoBackInApp()) navigate(-1);
        else navigate(fallback, options);
      });
    },
    [navigate, fallback, options, mode],
  );
}

/**
 * Click handler for "back" arrows that plays a fast cinematic blur-out on the
 * arrow before navigating. On desktop, steps back one in-app history entry when
 * possible; on mobile, keeps the legacy history.length check + fallback.
 *
 * Usage:
 *   const goBack = useCinematicBack("/events");
 *   <button onClick={goBack}>…</button>
 */
export function useCinematicBack(fallback: To = "/", options?: NavigateOptions) {
  return useCinematicNavigate(fallback, options, "back");
}

/**
 * Explore/list pages: desktop back follows history (fallback `to` when none);
 * mobile always navigates to `to` (typically home), same as before.
 */
export function useCinematicTo(to: To, options?: NavigateOptions) {
  return useCinematicNavigate(to, options, "to");
}
