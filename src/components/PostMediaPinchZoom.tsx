import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function distance(a: Touch, b: Touch): number {
  const dx = a.clientX - b.clientX;
  const dy = a.clientY - b.clientY;
  return Math.hypot(dx, dy);
}

function clampPan(tx: number, ty: number, scale: number, w: number, h: number) {
  const maxX = Math.max(0, (w * (scale - MIN_SCALE)) / 2);
  const maxY = Math.max(0, (h * (scale - MIN_SCALE)) / 2);
  return {
    tx: Math.max(-maxX, Math.min(maxX, tx)),
    ty: Math.max(-maxY, Math.min(maxY, ty)),
  };
}

export interface PostMediaPinchZoomProps {
  children: ReactNode;
  className?: string;
  /** When this value changes (e.g. carousel slide index), zoom/pan resets */
  resetSignal?: number | string;
  /** True when zoomed or while a two-finger pinch is active — disable carousel drag */
  onZoomedChange?: (zoomed: boolean) => void;
}

/**
 * Two-finger pinch zoom + one-finger pan when zoomed (mobile / touch).
 * Non-passive touchmove where needed so the feed/carousel does not steal the gesture.
 */
export function PostMediaPinchZoom({
  children,
  className,
  resetSignal = 0,
  onZoomedChange,
}: PostMediaPinchZoomProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(MIN_SCALE);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);

  const scaleRef = useRef(MIN_SCALE);
  const txRef = useRef(0);
  const tyRef = useRef(0);

  const pinchRef = useRef<{
    startDist: number;
    startScale: number;
  } | null>(null);
  const panRef = useRef<{ lastX: number; lastY: number } | null>(null);

  const onZoomedChangeRef = useRef(onZoomedChange);
  onZoomedChangeRef.current = onZoomedChange;

  const syncZoomed = useCallback((s: number, nextTx: number, nextTy: number) => {
    scaleRef.current = s;
    txRef.current = nextTx;
    tyRef.current = nextTy;
    setScale(s);
    setTx(nextTx);
    setTy(nextTy);
    const zoomed = s > MIN_SCALE + 0.02;
    onZoomedChangeRef.current?.(zoomed);
  }, []);

  useEffect(() => {
    syncZoomed(MIN_SCALE, 0, 0);
    onZoomedChangeRef.current?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resetSignal only
  }, [resetSignal]);

  const applyClamp = useCallback(
    (s: number, nx: number, ny: number) => {
      const el = rootRef.current;
      if (!el) {
        syncZoomed(s, nx, ny);
        return;
      }
      const r = el.getBoundingClientRect();
      const c = clampPan(nx, ny, s, r.width, r.height);
      syncZoomed(s, c.tx, c.ty);
    },
    [syncZoomed]
  );

  const applyClampRef = useRef(applyClamp);
  applyClampRef.current = applyClamp;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        onZoomedChangeRef.current?.(true);
        pinchRef.current = {
          startDist: distance(e.touches[0], e.touches[1]),
          startScale: scaleRef.current,
        };
        panRef.current = null;
        return;
      }
      if (e.touches.length === 1 && scaleRef.current > MIN_SCALE + 0.02) {
        panRef.current = {
          lastX: e.touches[0].clientX,
          lastY: e.touches[0].clientY,
        };
        pinchRef.current = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const d = distance(e.touches[0], e.touches[1]);
        if (d < 1) return;
        const factor = d / pinchRef.current.startDist;
        let next = pinchRef.current.startScale * factor;
        next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
        applyClampRef.current(next, txRef.current, tyRef.current);
        return;
      }
      if (e.touches.length === 1 && panRef.current && scaleRef.current > MIN_SCALE + 0.02) {
        e.preventDefault();
        const t = e.touches[0];
        const dx = t.clientX - panRef.current.lastX;
        const dy = t.clientY - panRef.current.lastY;
        panRef.current = { lastX: t.clientX, lastY: t.clientY };
        applyClampRef.current(scaleRef.current, txRef.current + dx, tyRef.current + dy);
      }
    };

    const handleTouchEnd = () => {
      pinchRef.current = null;
      panRef.current = null;
      if (scaleRef.current < MIN_SCALE + 0.05) {
        applyClampRef.current(MIN_SCALE, 0, 0);
      } else {
        onZoomedChangeRef.current?.(true);
      }
    };

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, []);

  const zoomed = scale > MIN_SCALE + 0.02;

  return (
    <div
      ref={rootRef}
      className={cn("relative h-full w-full overflow-hidden", className)}
      style={{
        touchAction: zoomed ? "none" : "manipulation",
      }}
    >
      <div
        className="h-full w-full will-change-transform"
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        {children}
      </div>
    </div>
  );
}
