import * as React from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Loader2, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One action, described as data so the SAME list feeds both the explicit `⋮`
 * dropdown (RowActionsButton) and the press-and-hold finger menu (LongPressMenu).
 * Define a row's actions once, get both affordances for free.
 */
export type RowAction = {
  key: string;
  label: React.ReactNode;
  icon?: LucideIcon;
  onSelect: () => void;
  /** Maroon destructive styling (Delete, etc.). */
  destructive?: boolean;
  /** Draw a divider above this item (ignored when it lands first). */
  separatorBefore?: boolean;
  disabled?: boolean;
};

/** Callers may inline `cond && {...}` — keep the array clean for the renderers. */
export type RowActionInput = RowAction | false | null | undefined;

function normalize(items: RowActionInput[]): RowAction[] {
  return items.filter(Boolean) as RowAction[];
}

/**
 * Flatten action groups into one list, drawing a divider before each non-empty
 * group after the first. Lets pages keep their menu sections (deep-links, state
 * changes, destructive) without hand-managing which conditional item leads a
 * section — the divider lands on whichever item actually survives.
 */
export function groupActions(groups: RowActionInput[][]): RowAction[] {
  const out: RowAction[] = [];
  for (const group of groups) {
    const g = normalize(group);
    if (g.length === 0) continue;
    g.forEach((a, i) => out.push({ ...a, separatorBefore: i === 0 && out.length > 0 }));
  }
  return out;
}

/* ───────────────────────── ⋮ dropdown (explicit) ───────────────────────── */

/**
 * The visible `⋮` affordance. Same data as the long-press menu so they never
 * drift. Drops in where pages used to hand-roll a per-row DropdownMenu.
 */
export function RowActionsButton({
  items,
  label,
  busy,
  className,
  align = "end",
}: {
  items: RowActionInput[];
  label?: string;
  busy?: boolean;
  className?: string;
  align?: "end" | "start" | "center";
}) {
  const list = normalize(items);
  if (list.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-11 w-11 md:h-8 md:w-8", className)}
          disabled={busy}
          aria-label={label}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56">
        {list.map((a, i) => (
          <React.Fragment key={a.key}>
            {a.separatorBefore && i > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              disabled={a.disabled}
              onClick={a.onSelect}
              className={cn(a.destructive && "text-destructive focus:text-destructive")}
            >
              {a.icon ? <a.icon className="h-4 w-4 mr-2" /> : null}
              {a.label}
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ─────────────────────────── long-press plumbing ─────────────────────────── */

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 10; // px — past this the gesture is a scroll, not a hold
const ARM_AFTER_MS = 280; // ignore the press's own release before accepting taps

type Point = { x: number; y: number };

/**
 * Press-and-hold detection that COEXISTS with vertical scroll (never calls
 * preventDefault, cancels the moment the finger travels past MOVE_TOLERANCE) and
 * never hijacks a press that starts on a real control. Right-click stands in for
 * the gesture on desktop. Mirrors the spirit of useSwipe.
 */
function useLongPress(onFire: (p: Point) => void, enabled: boolean) {
  const cb = React.useRef(onFire);
  cb.current = onFire;
  const timer = React.useRef<number | null>(null);
  const origin = React.useRef<Point | null>(null);
  const fired = React.useRef(false);

  const clear = React.useCallback(() => {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    origin.current = null;
  }, []);

  const startsOnControl = (target: EventTarget | null) =>
    target instanceof Element &&
    target.closest("button, a, input, textarea, select, [role='button'], [role='switch'], [data-no-longpress]");

  const onTouchStart = (e: React.TouchEvent) => {
    if (!enabled || e.touches.length !== 1 || startsOnControl(e.target)) return;
    const t = e.touches[0];
    origin.current = { x: t.clientX, y: t.clientY };
    timer.current = window.setTimeout(() => {
      if (!origin.current) return;
      fired.current = true;
      navigator.vibrate?.(15);
      cb.current(origin.current);
      clear();
    }, LONG_PRESS_MS);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!origin.current) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - origin.current.x) > MOVE_TOLERANCE || Math.abs(t.clientY - origin.current.y) > MOVE_TOLERANCE) {
      clear();
    }
  };

  const onContextMenu = (e: React.MouseEvent) => {
    if (!enabled) return;
    e.preventDefault();
    fired.current = true;
    cb.current({ x: e.clientX, y: e.clientY });
  };

  // Swallow the click the OS synthesizes from the long-press release so the row's
  // own onClick (navigate / open) doesn't fire underneath the menu.
  const onClickCapture = (e: React.MouseEvent) => {
    if (fired.current) {
      e.preventDefault();
      e.stopPropagation();
      fired.current = false;
    }
  };

  React.useEffect(() => clear, [clear]);

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd: clear,
    onTouchCancel: clear,
    onContextMenu,
    onClickCapture,
  };
}

/* ─────────────────────────── the finger menu ─────────────────────────── */

function FloatingMenu({ at, items, onClose }: { at: Point; items: RowAction[]; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<{ left: number; top: number; ready: boolean }>({
    left: at.x,
    top: at.y,
    ready: false,
  });
  const [armed, setArmed] = React.useState(false);

  // Anchor at the finger, then clamp into the viewport (flip up when low).
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const m = 8;
    const { width, height } = el.getBoundingClientRect();
    let left = at.x;
    let top = at.y + 4;
    if (left + width + m > window.innerWidth) left = window.innerWidth - width - m;
    if (left < m) left = m;
    if (top + height + m > window.innerHeight) top = at.y - height - 4;
    if (top < m) top = m;
    setBox({ left, top, ready: true });
  }, [at.x, at.y]);

  // Accept taps only after the originating press has surely lifted.
  React.useEffect(() => {
    const id = window.setTimeout(() => setArmed(true), ARM_AFTER_MS);
    return () => window.clearTimeout(id);
  }, []);

  // Close on scroll / resize / Escape — the menu is anchored to a spot, not an element.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120]"
      onPointerDown={() => armed && onClose()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={ref}
        role="menu"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ left: box.left, top: box.top }}
        className={cn(
          "fixed min-w-[13rem] max-w-[16rem] overflow-hidden rounded-xl border border-[#E8E8C4]/12 bg-popover p-1 text-popover-foreground shadow-2xl",
          "animate-in fade-in-0 zoom-in-95 duration-100 origin-top-left",
          !box.ready && "opacity-0",
        )}
      >
        {items.map((a, i) => (
          <React.Fragment key={a.key}>
            {a.separatorBefore && i > 0 ? <div className="-mx-1 my-1 h-px bg-muted" /> : null}
            <button
              type="button"
              role="menuitem"
              disabled={a.disabled}
              onClick={() => {
                if (!armed) return;
                onClose();
                a.onSelect();
              }}
              className={cn(
                "w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-left transition-colors",
                "active:bg-[#F6F6D6]/10 disabled:opacity-40",
                a.destructive ? "text-destructive" : "text-[#E8E8C4]",
              )}
            >
              {a.icon ? <a.icon className="h-4 w-4 shrink-0" /> : null}
              <span className="truncate">{a.label}</span>
            </button>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * Wrap any tappable row. Press-and-hold (or right-click) pops the row's actions
 * right where the finger is. The row keeps its normal tap/onClick behaviour.
 *
 * Pass the same `items` you give RowActionsButton so the gesture and the `⋮`
 * button stay identical.
 */
export function LongPressMenu({
  items,
  children,
  className,
  enabled = true,
}: {
  items: RowActionInput[];
  children: React.ReactNode;
  className?: string;
  enabled?: boolean;
}) {
  const list = normalize(items);
  const [at, setAt] = React.useState<Point | null>(null);
  const active = enabled && list.length > 0;

  const handlers = useLongPress((p) => setAt(p), active);

  return (
    <>
      <div
        className={cn(active && "select-none [-webkit-touch-callout:none]", className)}
        onTouchStart={handlers.onTouchStart}
        onTouchMove={handlers.onTouchMove}
        onTouchEnd={handlers.onTouchEnd}
        onTouchCancel={handlers.onTouchCancel}
        onContextMenu={active ? handlers.onContextMenu : undefined}
        onClickCapture={handlers.onClickCapture}
      >
        {children}
      </div>
      {at
        ? createPortal(<FloatingMenu at={at} items={list} onClose={() => setAt(null)} />, document.body)
        : null}
    </>
  );
}
