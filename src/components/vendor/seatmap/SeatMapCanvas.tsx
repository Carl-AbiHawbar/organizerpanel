/**
 * SeatMapCanvas — the SVG drawing surface for the Seat Map Studio.
 *
 * Owns all pointer interaction and keeps `view` + `selectedIds` controlled by the
 * editor so the toolbar/inspector stay in sync. Direct manipulation:
 *   • click / shift-click / marquee select
 *   • drag to move (with grid snap OR smart alignment guides to neighbours)
 *   • 8 resize handles + a rotation handle on the selected element
 *   • click-to-place new elements, click-to-block seats
 *   • desktop: wheel zoom-to-cursor, space/middle-drag pan
 *   • touch: pinch-to-zoom and two-finger pan
 * Rendering is split into memoised per-element views so dragging a large seat block
 * only updates its group transform — the hundreds of seat circles don't re-render.
 */
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  clampScale,
  computeSnap,
  handlePoints,
  HANDLE_CURSOR,
  isResizable,
  localBounds,
  objectKindLabel,
  rectsIntersect,
  resizeElement,
  RESIZE_HANDLES,
  rowName,
  seatPositions,
  tableChairs,
  UNPRICED_COLOR,
  worldAABB,
  type PriceCategory,
  type ResizeHandle,
  type SeatMap,
  type SeatMapElement,
  type SeatRowsElement,
  type TableElement,
  type ZoneElement,
  type ObjectElement,
  type TextElement,
  type ToolId,
  type View,
  type Rect,
} from "@/lib/seatMap";

export interface SeatMapCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;
  resetView: () => void;
  /** World coords at the centre of the visible canvas — used for one-click "drop in centre". */
  centerWorld: () => { x: number; y: number };
}

interface SeatMapCanvasProps {
  map: SeatMap;
  view: View;
  tool: ToolId;
  selectedIds: string[];
  snap: boolean;
  showGrid: boolean;
  spaceHeld: boolean;
  canEdit: boolean;
  onViewChange: (v: View) => void;
  onSelectionChange: (ids: string[]) => void;
  onElementsChange: (els: SeatMapElement[]) => void;
  onCommit: () => void;
  /** A move/resize/rotate gesture ended without actually moving — discard the captured pre-drag snapshot. */
  onCancelDrag: () => void;
  onCreate: (type: Exclude<ToolId, "select" | "pan" | "aisle">, x: number, y: number) => void;
  onToggleSeat: (elementId: string, key: string) => void;
  /** Mouse hover entered/left an element (desktop) — drives the on-canvas quick-edit pen. */
  onHoverElement?: (id: string | null) => void;
}

const ADD_TOOLS: ToolId[] = ["seatRows", "table", "zone", "object", "label"];

const DEG = Math.PI / 180;
const HANDLE_VIS_PX = 5.5; // visible handle radius, constant on screen
const HANDLE_HIT_PX = 14; // invisible touch/click target radius
const ROT_OFFSET_PX = 26; // distance from the top edge to the rotation handle

function categoryColor(id: string | null | undefined, categories: PriceCategory[]): string {
  if (!id) return UNPRICED_COLOR;
  return categories.find((c) => c.id === id)?.color ?? UNPRICED_COLOR;
}

/** Rounded-top "chair" outline centred at (cx,cy), mirroring the buyer-side seat shape. */
function seatPath(cx: number, cy: number, r: number): string {
  const s = r * 2;
  const x = cx - r;
  const y = cy - r;
  const rt = s * 0.34;
  const rb = s * 0.14;
  return `M ${x} ${y + rt} Q ${x} ${y} ${x + rt} ${y} L ${x + s - rt} ${y} Q ${x + s} ${y} ${x + s} ${y + rt} L ${x + s} ${y + s - rb} Q ${x + s} ${y + s} ${x + s - rb} ${y + s} L ${x + rb} ${y + s} Q ${x} ${y + s} ${x} ${y + s - rb} Z`;
}

const snap = (v: number, grid: number, on: boolean) => (on && grid > 0 ? Math.round(v / grid) * grid : v);

/* ─────────────────────────── Per-type element views ─────────────────────────── */

interface SeatRowsViewProps {
  el: SeatRowsElement;
  color: string;
  showLabels: boolean;
  aisle: boolean;
  onSeat: (key: string) => void;
}

const SeatRowsView = memo(function SeatRowsView({ el, color, showLabels, aisle, onSeat }: SeatRowsViewProps) {
  const seats = useMemo(() => seatPositions(el), [el]);
  return (
    <g>
      {seats.map((s) =>
        s.skipped ? (
          <path
            key={s.key}
            d={seatPath(s.cx, s.cy, el.seatRadius)}
            fill="none"
            stroke="#3a3a2c"
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
            onPointerDown={aisle ? (e) => { e.stopPropagation(); onSeat(s.key); } : undefined}
            style={{ cursor: aisle ? "cell" : undefined }}
          />
        ) : (
          <g key={s.key}>
            <path
              d={seatPath(s.cx, s.cy, el.seatRadius)}
              fill={color}
              fillOpacity={0.92}
              stroke="#0b0b07"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              onPointerDown={aisle ? (e) => { e.stopPropagation(); onSeat(s.key); } : undefined}
              style={{ cursor: aisle ? "cell" : undefined }}
            />
            {showLabels && (
              <text
                x={s.cx}
                y={s.cy + el.seatRadius * 0.5}
                textAnchor="middle"
                fontSize={el.seatRadius}
                fill="#0b0b07"
                pointerEvents="none"
                style={{ fontWeight: 600 }}
              >
                {s.c + el.seatStart}
              </text>
            )}
          </g>
        )
      )}
      {showLabels &&
        Array.from({ length: el.rows }).map((_, r) => (
          <text
            key={`rl-${r}`}
            x={-el.seatRadius - 10}
            y={r * el.rowSpacing + el.seatRadius * 0.35}
            textAnchor="end"
            fontSize={el.seatRadius * 1.3}
            fill="#C9C9A4"
            pointerEvents="none"
            style={{ fontWeight: 700 }}
          >
            {rowName(el, r)}
          </text>
        ))}
    </g>
  );
});

const TableView = memo(function TableView({ el, color }: { el: TableElement; color: string }) {
  const chairs = useMemo(() => tableChairs(el), [el]);
  return (
    <g>
      {chairs.map((c, i) => (
        <circle key={i} cx={c.cx} cy={c.cy} r={8} fill={color} fillOpacity={0.85} stroke="#0b0b07" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {el.shape === "round" ? (
        <circle cx={0} cy={0} r={el.width / 2} fill="#1a1a12" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      ) : (
        <rect x={-el.width / 2} y={-el.height / 2} width={el.width} height={el.height} rx={6} fill="#1a1a12" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      )}
      <text x={0} y={4} textAnchor="middle" fontSize={16} fill="#F6F6D6" pointerEvents="none" style={{ fontWeight: 600 }}>
        {el.label || ""}
      </text>
    </g>
  );
});

const ZoneView = memo(function ZoneView({ el, color }: { el: ZoneElement; color: string }) {
  const cx = el.width / 2;
  const cy = el.height / 2;
  return (
    <g>
      {el.shape === "ellipse" ? (
        <ellipse cx={cx} cy={cy} rx={el.width / 2} ry={el.height / 2} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />
      ) : (
        <rect x={0} y={0} width={el.width} height={el.height} rx={10} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />
      )}
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={20} fill="#F6F6D6" pointerEvents="none" style={{ fontWeight: 700 }}>
        {el.label || "Zone"}
      </text>
      <text x={cx} y={cy + 20} textAnchor="middle" fontSize={15} fill="#C9C9A4" pointerEvents="none">
        {el.capacity} standing
      </text>
    </g>
  );
});

const OBJECT_FILL = "#1d1d14";

const ObjectView = memo(function ObjectView({ el }: { el: ObjectElement }) {
  const cx = el.width / 2;
  const cy = el.height / 2;
  const isStage = el.kind === "stage" || el.kind === "screen";
  const stroke = el.kind === "wall" ? "#6E6E54" : "#7a7a5c";
  return (
    <g>
      {el.shape === "ellipse" ? (
        <ellipse cx={cx} cy={cy} rx={el.width / 2} ry={el.height / 2} fill={isStage ? "#2a2a1c" : OBJECT_FILL} stroke={stroke} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      ) : (
        <rect x={0} y={0} width={el.width} height={el.height} rx={el.kind === "wall" ? 2 : 8} fill={isStage ? "#2a2a1c" : OBJECT_FILL} stroke={stroke} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      )}
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize={isStage ? 22 : 16} fill="#C9C9A4" pointerEvents="none" style={{ fontWeight: 700, letterSpacing: isStage ? "0.15em" : "0.02em", textTransform: isStage ? "uppercase" : "none" }}>
        {el.label || objectKindLabel(el.kind)}
      </text>
    </g>
  );
});

const LabelView = memo(function LabelView({ el }: { el: TextElement }) {
  return (
    <text x={0} y={0} fontSize={el.fontSize} fill="#F6F6D6" style={{ fontWeight: 600 }} pointerEvents="none">
      {el.text || "Label"}
    </text>
  );
});

/* ─────────────────────────── Element wrapper ─────────────────────────── */

interface ElementViewProps {
  el: SeatMapElement;
  selected: boolean;
  color: string;
  showLabels: boolean;
  tool: ToolId;
  onPointerDown: (el: SeatMapElement, e: ReactPointerEvent) => void;
  onSeat: (elementId: string, key: string) => void;
  onHover?: (id: string | null) => void;
}

const ElementView = memo(function ElementView({ el, selected, color, showLabels, tool, onPointerDown, onSeat, onHover }: ElementViewProps) {
  const transform = `translate(${el.x} ${el.y}) rotate(${el.rotation || 0})`;
  const handleSeat = useCallback((key: string) => onSeat(el.id, key), [el.id, onSeat]);
  const cursor = el.locked ? "not-allowed" : tool === "select" ? "move" : undefined;
  const b = selected ? localBounds(el) : null;
  return (
    <g
      transform={transform}
      onPointerDown={(e) => onPointerDown(el, e)}
      onPointerEnter={onHover ? (e) => { if (e.pointerType === "mouse") onHover(el.id); } : undefined}
      onPointerLeave={onHover ? (e) => { if (e.pointerType === "mouse") onHover(null); } : undefined}
      style={{ cursor }}
    >
      {el.type === "seatRows" && (
        <SeatRowsView el={el} color={color} showLabels={showLabels} aisle={tool === "aisle"} onSeat={handleSeat} />
      )}
      {el.type === "table" && <TableView el={el} color={color} />}
      {el.type === "zone" && <ZoneView el={el} color={color} />}
      {el.type === "object" && <ObjectView el={el} />}
      {el.type === "label" && <LabelView el={el} />}
      {b && (
        <rect
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          rx={6}
          fill="none"
          stroke="#AA2C1F"
          strokeWidth={2}
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}
    </g>
  );
});

/* ─────────────────────────── Selection handles ─────────────────────────── */

/** 8 resize handles + a rotation handle, drawn at a constant on-screen size. */
function SelectionHandles({
  el,
  scale,
  onResizeStart,
  onRotateStart,
}: {
  el: SeatMapElement;
  scale: number;
  onResizeStart: (handle: ResizeHandle, e: ReactPointerEvent) => void;
  onRotateStart: (e: ReactPointerEvent) => void;
}) {
  const rot = el.rotation || 0;
  const pts = handlePoints(el);
  const visR = HANDLE_VIS_PX / scale;
  const hitR = HANDLE_HIT_PX / scale;
  const b = localBounds(el);
  const rotLocal = { x: b.x + b.w / 2, y: b.y - ROT_OFFSET_PX / scale };
  const topMid = { x: b.x + b.w / 2, y: b.y };
  return (
    <g transform={`translate(${el.x} ${el.y}) rotate(${rot})`}>
      {/* rotation tether + knob */}
      <line x1={topMid.x} y1={topMid.y} x2={rotLocal.x} y2={rotLocal.y} stroke="#AA2C1F" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      <circle cx={rotLocal.x} cy={rotLocal.y} r={hitR} fill="transparent" style={{ cursor: "grab" }} onPointerDown={onRotateStart} />
      <circle cx={rotLocal.x} cy={rotLocal.y} r={visR} fill="#0b0b07" stroke="#E5D4CC" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      {/* resize handles */}
      {RESIZE_HANDLES.map((h) => {
        const p = pts[h];
        return (
          <g key={h}>
            <rect
              x={p.x - hitR}
              y={p.y - hitR}
              width={hitR * 2}
              height={hitR * 2}
              fill="transparent"
              style={{ cursor: HANDLE_CURSOR[h] }}
              onPointerDown={(e) => onResizeStart(h, e)}
            />
            <rect
              x={p.x - visR}
              y={p.y - visR}
              width={visR * 2}
              height={visR * 2}
              rx={visR * 0.35}
              fill="#0b0b07"
              stroke="#E5D4CC"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          </g>
        );
      })}
    </g>
  );
}

/* ─────────────────────────── Interaction state ─────────────────────────── */

type DragState =
  | { mode: "pan"; sx: number; sy: number; tx: number; ty: number }
  | { mode: "move"; wx: number; wy: number; origin: Record<string, { x: number; y: number }>; moved: boolean }
  | { mode: "marquee"; wx: number; wy: number; additive: boolean; initial: string[] }
  | { mode: "resize"; handle: ResizeHandle; start: SeatMapElement; moved: boolean }
  | { mode: "rotate"; start: SeatMapElement; startAngle: number; startRot: number; moved: boolean }
  | null;

/* ─────────────────────────── Canvas ─────────────────────────── */

export const SeatMapCanvas = forwardRef<SeatMapCanvasHandle, SeatMapCanvasProps>(function SeatMapCanvas(
  { map, view, tool, selectedIds, snap: snapOn, showGrid, spaceHeld, canEdit, onViewChange, onSelectionChange, onElementsChange, onCommit, onCancelDrag, onCreate, onToggleSeat, onHoverElement },
  ref
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const dragRef = useRef<DragState>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [guides, setGuides] = useState<{ vx: number | null; hy: number | null } | null>(null);
  // Mirror pinchRef into state so the selection handles re-render (hide on pinch start, return on
  // pinch end). A bare ref check wouldn't trigger a render, leaving handles stale on touch.
  const [pinchActive, setPinchActive] = useState(false);
  const uidPrefix = useId().replace(/:/g, "");
  const gridId = `smgrid-${uidPrefix}`;

  // Active touch points, for pinch-zoom / two-finger pan.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midWorld: { x: number; y: number }; scale: number } | null>(null);

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const showSeatLabels = view.scale >= 0.85;

  const singleSel = selectedIds.length === 1 ? map.elements.find((e) => e.id === selectedIds[0]) : undefined;
  const showHandles = canEdit && tool === "select" && !!singleSel && !singleSel.locked && isResizable(singleSel) && !pinchActive;

  /* size tracking */
  useEffect(() => {
    const measure = () => {
      const el = wrapRef.current;
      if (el) sizeRef.current = { w: el.clientWidth, h: el.clientHeight };
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const svgPoint = useCallback((sx: number, sy: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    return { px: sx - (rect?.left ?? 0), py: sy - (rect?.top ?? 0) };
  }, []);

  const screenToWorld = useCallback((sx: number, sy: number) => {
    const { px, py } = svgPoint(sx, sy);
    const v = viewRef.current;
    return { x: (px - v.tx) / v.scale, y: (py - v.ty) / v.scale, px, py };
  }, [svgPoint]);

  const zoomAround = useCallback(
    (factor: number, px: number, py: number) => {
      const v = viewRef.current;
      const next = clampScale(v.scale * factor);
      if (next === v.scale) return;
      const wx = (px - v.tx) / v.scale;
      const wy = (py - v.ty) / v.scale;
      onViewChange({ scale: next, tx: px - wx * next, ty: py - wy * next });
    },
    [onViewChange]
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomAround(1.25, sizeRef.current.w / 2, sizeRef.current.h / 2),
      zoomOut: () => zoomAround(0.8, sizeRef.current.w / 2, sizeRef.current.h / 2),
      resetView: () => onViewChange({ scale: 1, tx: 40, ty: 40 }),
      centerWorld: () => {
        const v = viewRef.current;
        const { w, h } = sizeRef.current;
        return { x: (w / 2 - v.tx) / v.scale, y: (h / 2 - v.ty) / v.scale };
      },
      zoomToFit: () => {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        let bounds: Rect;
        if (map.elements.length === 0) {
          bounds = { x: 0, y: 0, w: map.width, h: map.height };
        } else {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const el of map.elements) {
            const a = worldAABB(el);
            minX = Math.min(minX, a.x);
            minY = Math.min(minY, a.y);
            maxX = Math.max(maxX, a.x + a.w);
            maxY = Math.max(maxY, a.y + a.h);
          }
          bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
        }
        const pad = 60;
        const scale = clampScale(Math.min((w - pad * 2) / Math.max(bounds.w, 1), (h - pad * 2) / Math.max(bounds.h, 1)));
        const tx = (w - bounds.w * scale) / 2 - bounds.x * scale;
        const ty = (h - bounds.h * scale) / 2 - bounds.y * scale;
        onViewChange({ scale, tx, ty });
      },
    }),
    [map.elements, map.width, map.height, onViewChange, zoomAround]
  );

  /* wheel zoom (toward cursor) */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      zoomAround(e.deltaY < 0 ? 1.1 : 0.9, px, py);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  /* ── pointer handlers ── */

  const beginPan = (e: ReactPointerEvent) => {
    dragRef.current = { mode: "pan", sx: e.clientX, sy: e.clientY, tx: viewRef.current.tx, ty: viewRef.current.ty };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  // Finalize an in-progress drag: commit a move/resize/rotate to undo history, or apply a
  // marquee selection. Shared by the normal pointer-up path and the pinch-takeover path so a
  // gesture that's interrupted by a second finger is never silently dropped.
  const finishDrag = (d: DragState, rect: Rect | null) => {
    if (!d) return;
    if (d.mode === "move" || d.mode === "resize" || d.mode === "rotate") {
      // Commit a real change to history; otherwise discard the captured snapshot so a click that
      // didn't move can't orphan a pre-drag snapshot and corrupt a later undo step.
      if (d.moved) onCommit();
      else onCancelDrag();
    } else if (d.mode === "marquee") {
      if (rect && (rect.w > 2 || rect.h > 2)) {
        const hits = map.elements.filter((el) => rectsIntersect(rect, worldAABB(el))).map((el) => el.id);
        // Add to the selection that existed when the marquee began (captured in d.initial),
        // not a possibly-changed live one.
        onSelectionChange(d.additive ? Array.from(new Set([...d.initial, ...hits])) : hits);
      }
    }
  };

  // Capture phase: track every pointer (fires even when element/handle handlers stopPropagation).
  const onPointerDownCapture = (e: ReactPointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      // Second finger down → enter pinch. Commit/apply the single-pointer drag first.
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const midPx = svgPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const v = viewRef.current;
      pinchRef.current = {
        dist,
        midWorld: { x: (midPx.px - v.tx) / v.scale, y: (midPx.py - v.ty) / v.scale },
        scale: v.scale,
      };
      setPinchActive(true);
      const prevDrag = dragRef.current;
      const prevMarquee = marquee;
      dragRef.current = null;
      setMarquee(null);
      setGuides(null);
      finishDrag(prevDrag, prevMarquee);
    }
  };

  const onBgPointerDown = (e: ReactPointerEvent) => {
    if (pointersRef.current.size >= 2) return;
    if (e.button === 1 || spaceHeld || tool === "pan") {
      beginPan(e);
      return;
    }
    const w = screenToWorld(e.clientX, e.clientY);
    if (canEdit && ADD_TOOLS.includes(tool)) {
      onCreate(tool as Exclude<ToolId, "select" | "pan" | "aisle">, snap(w.x, map.gridSize, snapOn), snap(w.y, map.gridSize, snapOn));
      return;
    }
    // select / aisle on empty space → marquee (clears selection unless adding to it)
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    if (!additive) onSelectionChange([]);
    dragRef.current = { mode: "marquee", wx: w.x, wy: w.y, additive, initial: additive ? selectedIds : [] };
    setMarquee({ x: w.x, y: w.y, w: 0, h: 0 });
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onElementPointerDown = useCallback(
    (el: SeatMapElement, e: ReactPointerEvent) => {
      if (pointersRef.current.size >= 2) return;
      if (e.button === 1 || spaceHeld || tool === "pan") {
        beginPan(e);
        return;
      }
      if (tool === "aisle") return; // seat handler owns aisle toggling
      if (tool !== "select") return;
      e.stopPropagation();
      const additive = e.shiftKey || e.metaKey || e.ctrlKey; // Shift, ⌘ (mac) or Ctrl (win) to multi-select
      let nextSel: string[];
      if (additive) {
        nextSel = selected.has(el.id) ? selectedIds.filter((id) => id !== el.id) : [...selectedIds, el.id];
      } else if (selected.has(el.id)) {
        nextSel = selectedIds;
      } else {
        nextSel = [el.id];
      }
      onSelectionChange(nextSel);
      if (!canEdit) return;

      const movable = nextSel.filter((id) => !map.elements.find((x) => x.id === id)?.locked);
      if (movable.length === 0) return;
      const w = screenToWorld(e.clientX, e.clientY);
      const origin: Record<string, { x: number; y: number }> = {};
      for (const id of movable) {
        const m = map.elements.find((x) => x.id === id);
        if (m) origin[id] = { x: m.x, y: m.y };
      }
      dragRef.current = { mode: "move", wx: w.x, wy: w.y, origin, moved: false };
      svgRef.current?.setPointerCapture(e.pointerId);
    },
    [canEdit, map.elements, onSelectionChange, screenToWorld, selected, selectedIds, spaceHeld, tool]
  );

  // Only surface the quick-edit pen while the Select tool is active and nothing is being dragged.
  const handleHover = useCallback(
    (id: string | null) => {
      if (!onHoverElement) return;
      onHoverElement(tool === "select" && !dragRef.current ? id : null);
    },
    [onHoverElement, tool]
  );

  const onResizeStart = useCallback(
    (handle: ResizeHandle, e: ReactPointerEvent) => {
      if (!canEdit || !singleSel || singleSel.locked || pointersRef.current.size >= 2) return;
      e.stopPropagation();
      dragRef.current = { mode: "resize", handle, start: singleSel, moved: false };
      svgRef.current?.setPointerCapture(e.pointerId);
    },
    [canEdit, singleSel]
  );

  const onRotateStart = useCallback(
    (e: ReactPointerEvent) => {
      if (!canEdit || !singleSel || singleSel.locked || pointersRef.current.size >= 2) return;
      e.stopPropagation();
      const w = screenToWorld(e.clientX, e.clientY);
      dragRef.current = {
        mode: "rotate",
        start: singleSel,
        startAngle: Math.atan2(w.y - singleSel.y, w.x - singleSel.x),
        startRot: singleSel.rotation || 0,
        moved: false,
      };
      svgRef.current?.setPointerCapture(e.pointerId);
    },
    [canEdit, screenToWorld, singleSel]
  );

  const onPointerMove = (e: ReactPointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch-zoom + two-finger pan.
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const midPx = svgPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const p = pinchRef.current;
      const next = clampScale(p.scale * (dist / p.dist));
      onViewChange({ scale: next, tx: midPx.px - p.midWorld.x * next, ty: midPx.py - p.midWorld.y * next });
      return;
    }

    const d = dragRef.current;
    if (!d) return;
    if (d.mode === "pan") {
      onViewChange({ scale: viewRef.current.scale, tx: d.tx + (e.clientX - d.sx), ty: d.ty + (e.clientY - d.sy) });
      return;
    }
    const w = screenToWorld(e.clientX, e.clientY);

    if (d.mode === "resize") {
      const s = d.start;
      if (!map.elements.some((el) => el.id === s.id)) return; // element deleted mid-gesture — nothing to resize
      const r = (s.rotation || 0) * DEG;
      const cos = Math.cos(r);
      const sin = Math.sin(r);
      const ddx = w.x - s.x;
      const ddy = w.y - s.y;
      const lx = ddx * cos + ddy * sin; // inverse rotation → element-local point
      const ly = -ddx * sin + ddy * cos;
      const updated = resizeElement(s, d.handle, lx, ly, snapOn ? map.gridSize : 0);
      d.moved = true;
      onElementsChange(map.elements.map((el) => (el.id === s.id ? updated : el)));
      return;
    }

    if (d.mode === "rotate") {
      if (!map.elements.some((el) => el.id === d.start.id)) return; // element deleted mid-gesture
      const a = Math.atan2(w.y - d.start.y, w.x - d.start.x);
      let deg = d.startRot + (a - d.startAngle) / DEG;
      deg = ((deg % 360) + 360) % 360;
      if (!e.altKey) deg = Math.round(deg / 15) * 15; // snap 15°, hold Alt for free
      d.moved = true;
      onElementsChange(map.elements.map((el) => (el.id === d.start.id ? { ...el, rotation: deg } : el)));
      return;
    }

    if (d.mode === "move") {
      const dx = w.x - d.wx;
      const dy = w.y - d.wy;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) d.moved = true;
      let next = map.elements.map((el) => {
        const o = d.origin[el.id];
        if (!o) return el;
        return { ...el, x: snap(o.x + dx, map.gridSize, snapOn), y: snap(o.y + dy, map.gridSize, snapOn) };
      });
      // Smart alignment guides when grid-snap is OFF.
      if (!snapOn) {
        const movedIds = new Set(Object.keys(d.origin));
        const movedEls = next.filter((el) => movedIds.has(el.id));
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const el of movedEls) {
          const a = worldAABB(el);
          minX = Math.min(minX, a.x); minY = Math.min(minY, a.y);
          maxX = Math.max(maxX, a.x + a.w); maxY = Math.max(maxY, a.y + a.h);
        }
        const movingAABB: Rect = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
        const targets: Rect[] = map.elements.filter((el) => !movedIds.has(el.id)).map(worldAABB);
        targets.push({ x: 0, y: 0, w: map.width, h: map.height });
        const g = computeSnap(movingAABB, targets, 7 / viewRef.current.scale);
        if (g.vx !== null || g.hy !== null) {
          next = next.map((el) => (movedIds.has(el.id) ? { ...el, x: el.x + g.dx, y: el.y + g.dy } : el));
          setGuides({ vx: g.vx, hy: g.hy });
        } else {
          setGuides(null);
        }
      }
      onElementsChange(next);
    } else if (d.mode === "marquee") {
      setMarquee({ x: Math.min(d.wx, w.x), y: Math.min(d.wy, w.y), w: Math.abs(w.x - d.wx), h: Math.abs(w.y - d.wy) });
    }
  };

  const endInteraction = (e: ReactPointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
      setPinchActive(false);
    }
    const d = dragRef.current;
    dragRef.current = null;
    setGuides(null);
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!d) return;
    const rect = marquee;
    if (d.mode === "marquee") setMarquee(null);
    finishDrag(d, rect);
  };

  const cursor =
    spaceHeld || tool === "pan"
      ? dragRef.current?.mode === "pan"
        ? "grabbing"
        : "grab"
      : canEdit && ADD_TOOLS.includes(tool)
      ? "crosshair"
      : tool === "aisle"
      ? "cell"
      : "default";

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden">
      <svg
        ref={svgRef}
        className="h-full w-full touch-none select-none"
        style={{ cursor, background: "radial-gradient(circle at 50% 30%, #14140d 0%, #0a0a06 70%)" }}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMove={onPointerMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
      >
        <defs>
          <pattern id={gridId} width={map.gridSize} height={map.gridSize} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            <path d={`M ${map.gridSize} 0 L 0 0 0 ${map.gridSize}`} fill="none" stroke="rgba(246,246,214,0.06)" strokeWidth={1} />
          </pattern>
        </defs>

        {/* Screen-space capture rect — empty clicks / marquee / pan start here. */}
        <rect width="100%" height="100%" fill={showGrid ? `url(#${gridId})` : "transparent"} onPointerDown={onBgPointerDown} />

        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
          {/* Floor area frame */}
          <rect x={0} y={0} width={map.width} height={map.height} fill="rgba(246,246,214,0.015)" stroke="rgba(246,246,214,0.14)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" rx={4} pointerEvents="none" />
          {map.backgroundUrl && (
            <image
              href={map.backgroundUrl}
              x={0}
              y={0}
              width={map.width}
              height={map.height}
              opacity={map.backgroundOpacity ?? 0.5}
              preserveAspectRatio="xMidYMid meet"
              pointerEvents="none"
            />
          )}

          {map.elements.map((el) => (
            <ElementView
              key={el.id}
              el={el}
              selected={selected.has(el.id)}
              color={categoryColor(el.categoryId, map.categories)}
              showLabels={showSeatLabels}
              tool={tool}
              onPointerDown={onElementPointerDown}
              onSeat={onToggleSeat}
              onHover={onHoverElement ? handleHover : undefined}
            />
          ))}

          {/* Alignment guides */}
          {guides?.vx != null && (
            <line x1={guides.vx} y1={-4000} x2={guides.vx} y2={map.height + 4000} stroke="#52B6E8" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
          )}
          {guides?.hy != null && (
            <line x1={-4000} y1={guides.hy} x2={map.width + 4000} y2={guides.hy} stroke="#52B6E8" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
          )}

          {showHandles && singleSel && (
            <SelectionHandles el={singleSel} scale={view.scale} onResizeStart={onResizeStart} onRotateStart={onRotateStart} />
          )}

          {marquee && (
            <rect
              x={marquee.x}
              y={marquee.y}
              width={marquee.w}
              height={marquee.h}
              fill="rgba(170,44,31,0.12)"
              stroke="#AA2C1F"
              strokeWidth={1}
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>
    </div>
  );
});
