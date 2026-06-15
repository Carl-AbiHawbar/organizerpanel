/**
 * Seat Map Studio — data model, geometry helpers, persistence and templates.
 *
 * A "seat map" is an organizer-drawn floor plan that covers every event shape we
 * support: assigned-seating rows (theatre/concert), tables (gala/dinner), general
 * admission zones (club/festival), plus stage/decor objects and free text. Maps are
 * priced via colour-coded categories and persisted locally so an organizer can build
 * a reusable library independent of any single event (a "playground").
 *
 * Everything here is pure + serialisable: the editor keeps the live map in React
 * state, and `saveSeatMap` snapshots it to localStorage. No backend endpoint exists
 * for seat maps yet, so the library lives in the browser (see STORAGE_KEY).
 */

export type ToolId =
  | "select"
  | "pan"
  | "seatRows"
  | "table"
  | "zone"
  | "object"
  | "label"
  | "aisle";

export type ElementType = "seatRows" | "table" | "zone" | "object" | "label";

export type ObjectKind =
  | "stage"
  | "screen"
  | "bar"
  | "dj"
  | "dancefloor"
  | "entrance"
  | "exit"
  | "restroom"
  | "wall"
  | "decor";

export interface PriceCategory {
  id: string;
  name: string;
  /** Hex colour used to tint seats/areas in this tier. */
  color: string;
  price: number;
}

interface BaseElement {
  id: string;
  type: ElementType;
  /** World position of the element's local origin. */
  x: number;
  y: number;
  /** Degrees, clockwise, around the local origin. */
  rotation: number;
  label?: string;
  /** Pricing category id; null/undefined = unpriced. */
  categoryId?: string | null;
  locked?: boolean;
}

export interface SeatRowsElement extends BaseElement {
  type: "seatRows";
  rows: number;
  cols: number;
  rowSpacing: number;
  seatSpacing: number;
  seatRadius: number;
  rowLabel: "alpha" | "numeric";
  /** Theatre convention: skip the row letters I and O so they're never confused with 1/0. */
  skipIO: boolean;
  /** Offset added to the first row's label index (e.g. start at row "C" or row 5). */
  rowStart: number;
  /** First seat number in every row. */
  seatStart: number;
  /** Bow amount in world units; positive bends row ends away from row 0 (a "smile" toward the stage). */
  curve: number;
  /** Walkway gaps: each value is the seat count to the gap's left (e.g. 8 → aisle after seat 8). */
  aisles: number[];
  /** Removed/blocked seats as `${r}:${c}` — broken seats, pillars, irregular edges. */
  skip: string[];
}

export interface TableElement extends BaseElement {
  type: "table";
  shape: "round" | "rect";
  seats: number;
  /** Diameter for round; width for rect. */
  width: number;
  /** Height for rect (ignored for round). */
  height: number;
}

export interface ZoneElement extends BaseElement {
  type: "zone";
  shape: "rect" | "ellipse";
  width: number;
  height: number;
  /** Standing capacity for this general-admission area. */
  capacity: number;
}

export interface ObjectElement extends BaseElement {
  type: "object";
  kind: ObjectKind;
  shape: "rect" | "ellipse";
  width: number;
  height: number;
}

export interface TextElement extends BaseElement {
  type: "label";
  text: string;
  fontSize: number;
}

export type SeatMapElement =
  | SeatRowsElement
  | TableElement
  | ZoneElement
  | ObjectElement
  | TextElement;

export interface SeatMap {
  id: string;
  name: string;
  venueName?: string;
  /** In-progress draft — autosaved but not yet finalized into the saved library. */
  draft?: boolean;
  /** World canvas size — the drawable floor area. */
  width: number;
  height: number;
  gridSize: number;
  backgroundUrl?: string;
  backgroundOpacity?: number;
  categories: PriceCategory[];
  elements: SeatMapElement[];
  createdAt: number;
  updatedAt: number;
}

export interface View {
  scale: number;
  tx: number;
  ty: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/* ───────────────────────────── Constants ───────────────────────────── */

export const STORAGE_KEY = "orgpanel:seatmaps";

export const DEFAULT_MAP_WIDTH = 1400;
export const DEFAULT_MAP_HEIGHT = 900;
export const DEFAULT_GRID = 20;
export const MIN_SCALE = 0.12;
export const MAX_SCALE = 6;

/** Distinguishable tier colours that still read on the near-black console. The first
 *  four mirror the public buyer-side zones (gold VIP, red Premium, blue Standard,
 *  green Balcony) so a studio design matches what attendees see on the event page. */
export const CATEGORY_PALETTE = [
  "#F5AA14", // VIP gold       (hsl 40 92 52)
  "#E7273A", // Premium red    (hsl 354 80 53)
  "#3080E8", // Standard blue  (hsl 214 80 55)
  "#2DA96B", // Balcony green  (hsl 150 58 42)
  "#AA2C1F", // brand rust
  "#E0C97F", // soft gold
  "#6FA8A0", // teal
  "#8C7AA8", // violet
  "#C2724B", // clay
  "#5E81AC", // steel blue
  "#A3BE8C", // sage
  "#B48EAD", // mauve
];

/** Fill used for seats/areas with no category assigned. */
export const UNPRICED_COLOR = "#9C9C78";

export const OBJECT_KINDS: { value: ObjectKind; label: string }[] = [
  { value: "stage", label: "Stage" },
  { value: "screen", label: "Screen" },
  { value: "bar", label: "Bar" },
  { value: "dj", label: "DJ booth" },
  { value: "dancefloor", label: "Dance floor" },
  { value: "entrance", label: "Entrance" },
  { value: "exit", label: "Exit" },
  { value: "restroom", label: "Restrooms" },
  { value: "wall", label: "Wall / barrier" },
  { value: "decor", label: "Decor" },
];

const OBJECT_LABELS: Record<ObjectKind, string> = OBJECT_KINDS.reduce(
  (acc, k) => ({ ...acc, [k.value]: k.label }),
  {} as Record<ObjectKind, string>
);

/* ───────────────────────────── Ids & misc ───────────────────────────── */

export function uid(prefix = "el"): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rnd}`;
}

/** 0-based index → spreadsheet-style label: 0→A, 25→Z, 26→AA. */
export function alphaLabel(n: number): string {
  let s = "";
  let i = n + 1;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
}

/** Like alphaLabel but skips the single letters I and O (theatre seating convention). */
export function theatreAlpha(n: number): string {
  let count = 0;
  for (let idx = 0; ; idx++) {
    const label = alphaLabel(idx);
    if (label === "I" || label === "O") continue;
    if (count === n) return label;
    count++;
  }
}

export function clampScale(s: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
}

const DEG = Math.PI / 180;

/* ───────────────────────────── Seat geometry ───────────────────────────── */

export interface SeatPoint {
  r: number;
  c: number;
  key: string;
  cx: number;
  cy: number;
  label: string;
  skipped: boolean;
}

function curveOffset(el: SeatRowsElement, c: number): number {
  if (!el.curve || el.cols <= 1) return 0;
  const center = (el.cols - 1) / 2;
  const d = (c - center) / center;
  return el.curve * d * d;
}

export function rowName(el: SeatRowsElement, r: number): string {
  const idx = r + (el.rowStart || 0);
  if (el.rowLabel === "numeric") return String(idx);
  return el.skipIO ?? true ? theatreAlpha(idx) : alphaLabel(idx);
}

/** All seat centres for a seat block, in the element's local space (origin = seat 0,0). */
export function seatPositions(el: SeatRowsElement): SeatPoint[] {
  const out: SeatPoint[] = [];
  const skip = new Set(el.skip);
  const aisles = el.aisles ?? [];
  const aisleGap = el.seatSpacing; // each walkway is one seat-width wide
  const extra = (c: number) => aisles.reduce((sum, a) => sum + (c >= a ? aisleGap : 0), 0);
  for (let r = 0; r < el.rows; r++) {
    const rn = rowName(el, r);
    for (let c = 0; c < el.cols; c++) {
      const key = `${r}:${c}`;
      out.push({
        r,
        c,
        key,
        cx: c * el.seatSpacing + extra(c),
        cy: r * el.rowSpacing + curveOffset(el, c),
        label: `${rn}${c + el.seatStart}`,
        skipped: skip.has(key),
      });
    }
  }
  return out;
}

export interface ChairPoint {
  cx: number;
  cy: number;
}

/** Chair centres around a table, in local space (origin = table centre). */
export function tableChairs(el: TableElement): ChairPoint[] {
  const out: ChairPoint[] = [];
  const n = Math.max(0, Math.floor(el.seats));
  if (n === 0) return out;
  if (el.shape === "round") {
    const radius = el.width / 2 + 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      out.push({ cx: Math.cos(a) * radius, cy: Math.sin(a) * radius });
    }
    return out;
  }
  // Rect/banquet: split across the long (top/bottom) edges.
  const half = el.width / 2;
  const top = Math.ceil(n / 2);
  const bottom = n - top;
  const gap = 18;
  const place = (count: number, y: number) => {
    if (count <= 0) return;
    const step = el.width / (count + 1);
    for (let i = 0; i < count; i++) out.push({ cx: -half + step * (i + 1), cy: y });
  };
  place(top, -el.height / 2 - gap);
  place(bottom, el.height / 2 + gap);
  return out;
}

/* ───────────────────────────── Bounds ───────────────────────────── */

/** Local (pre-rotation) bounds of an element, origin-relative. */
export function localBounds(el: SeatMapElement): Rect {
  switch (el.type) {
    case "seatRows": {
      const pts = seatPositions(el);
      if (pts.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of pts) {
        minX = Math.min(minX, p.cx);
        minY = Math.min(minY, p.cy);
        maxX = Math.max(maxX, p.cx);
        maxY = Math.max(maxY, p.cy);
      }
      const pad = el.seatRadius + 6;
      return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
    }
    case "table": {
      if (el.shape === "round") {
        const ext = el.width / 2 + 32;
        return { x: -ext, y: -ext, w: ext * 2, h: ext * 2 };
      }
      const padX = el.width / 2 + 12;
      const padY = el.height / 2 + 34;
      return { x: -padX, y: -padY, w: padX * 2, h: padY * 2 };
    }
    case "zone":
    case "object":
      return { x: 0, y: 0, w: el.width, h: el.height };
    case "label":
      return { x: 0, y: -el.fontSize, w: Math.max(40, (el.text.length || 1) * el.fontSize * 0.6), h: el.fontSize * 1.4 };
  }
}

/** World-space axis-aligned bounding box (accounts for rotation). */
export function worldAABB(el: SeatMapElement): Rect {
  const b = localBounds(el);
  const rot = (el.rotation || 0) * DEG;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const corners = [
    { x: b.x, y: b.y },
    { x: b.x + b.w, y: b.y },
    { x: b.x + b.w, y: b.y + b.h },
    { x: b.x, y: b.y + b.h },
  ];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of corners) {
    const wx = el.x + c.x * cos - c.y * sin;
    const wy = el.y + c.x * sin + c.y * cos;
    minX = Math.min(minX, wx);
    minY = Math.min(minY, wy);
    maxX = Math.max(maxX, wx);
    maxY = Math.max(maxY, wy);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/* ───────────────────────────── Direct manipulation ───────────────────────────── */

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const RESIZE_HANDLES: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** Fractional position of each handle within an element's local bounding box. */
const HANDLE_VEC: Record<ResizeHandle, { hx: 0 | 0.5 | 1; hy: 0 | 0.5 | 1 }> = {
  nw: { hx: 0, hy: 0 },
  n: { hx: 0.5, hy: 0 },
  ne: { hx: 1, hy: 0 },
  e: { hx: 1, hy: 0.5 },
  se: { hx: 1, hy: 1 },
  s: { hx: 0.5, hy: 1 },
  sw: { hx: 0, hy: 1 },
  w: { hx: 0, hy: 0.5 },
};

/** CSS cursor for each handle (rotated to match the element's orientation by the canvas). */
export const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
};

/** Local-space centre of each resize handle, derived from the element's local bounds. */
export function handlePoints(el: SeatMapElement): Record<ResizeHandle, { x: number; y: number }> {
  const b = localBounds(el);
  const out = {} as Record<ResizeHandle, { x: number; y: number }>;
  for (const h of RESIZE_HANDLES) {
    const { hx, hy } = HANDLE_VEC[h];
    out[h] = { x: b.x + hx * b.w, y: b.y + hy * b.h };
  }
  return out;
}

/** Whether an element type can be resized on-canvas by dragging a handle. */
export function isResizable(el: SeatMapElement): boolean {
  return el.type === "seatRows" || el.type === "table" || el.type === "zone" || el.type === "object" || el.type === "label";
}

/**
 * Resize an element by dragging `handle` to local-space point (`localX`,`localY`).
 * The opposite edge/corner stays fixed in world space; size params are re-derived per
 * type (seat blocks add/remove seats, tables/zones/objects change dimensions, labels
 * scale their font). Returns a new element — callers replace the old one.
 */
export function resizeElement(
  start: SeatMapElement,
  handle: ResizeHandle,
  localX: number,
  localY: number,
  grid = 0,
): SeatMapElement {
  const b = localBounds(start);
  const { hx, hy } = HANDLE_VEC[handle];
  const right = b.x + b.w;
  const bottom = b.y + b.h;
  const MIN = 24;
  const snap = (v: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

  let nx = b.x;
  let ny = b.y;
  let nw = b.w;
  let nh = b.h;
  if (hx === 0) {
    const nl = Math.min(snap(localX), right - MIN);
    nx = nl;
    nw = right - nl;
  } else if (hx === 1) {
    const nr = Math.max(snap(localX), b.x + MIN);
    nw = nr - b.x;
  }
  if (hy === 0) {
    const nt = Math.min(snap(localY), bottom - MIN);
    ny = nt;
    nh = bottom - nt;
  } else if (hy === 1) {
    const nb = Math.max(snap(localY), b.y + MIN);
    nh = nb - b.y;
  }

  // Re-anchor: move the origin so the chosen point of the start frame stays put in world.
  const rot = (start.rotation || 0) * DEG;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const worldOf = (lx: number, ly: number) => ({ x: start.x + lx * cos - ly * sin, y: start.y + lx * sin + ly * cos });

  switch (start.type) {
    case "object":
    case "zone": {
      const o = worldOf(nx, ny); // shape local box is (0,0,w,h) → new top-left is (nx,ny)
      return { ...start, x: o.x, y: o.y, width: Math.max(MIN, Math.round(nw)), height: Math.max(MIN, Math.round(nh)) };
    }
    case "table": {
      if (start.shape === "round") {
        // A round table must stay circular. Drive the diameter from whichever axis the handle
        // actually drags (an edge handle only moves one of nw/nh), then re-anchor so the point
        // opposite the handle stays put in world. Re-using the box centre here — as the rect
        // branch does — would teleport the table sideways on edge-handle drags, because that
        // centre shifts while min(nw,nh) leaves the diameter unchanged.
        const changedX = hx !== 0.5;
        const changedY = hy !== 0.5;
        const side = changedX && changedY ? Math.min(nw, nh) : changedX ? nw : nh;
        const width = Math.max(40, Math.round(side - 64));
        const boxSide = width + 64;
        const fixed = worldOf(b.x + (1 - hx) * b.w, b.y + (1 - hy) * b.h); // handle's opposite point, world
        const flx = boxSide * (0.5 - hx); // that point inside the new centred square box
        const fly = boxSide * (0.5 - hy);
        return { ...start, x: fixed.x - (flx * cos - fly * sin), y: fixed.y - (flx * sin + fly * cos), width, height: width };
      }
      const o = worldOf(nx + nw / 2, ny + nh / 2); // rect: shape is centred on the origin
      return { ...start, x: o.x, y: o.y, width: Math.max(40, Math.round(nw - 24)), height: Math.max(30, Math.round(nh - 68)) };
    }
    case "label": {
      const scale = b.h > 0 ? nh / b.h : 1;
      const fontSize = Math.max(8, Math.min(160, Math.round(start.fontSize * scale)));
      // Re-anchor so the dragged edge stays put: label bounds' local top-left is (0, -fontSize).
      const tl = worldOf(nx, ny);
      return { ...start, x: tl.x - fontSize * sin, y: tl.y + fontSize * cos, fontSize };
    }
    case "seatRows": {
      const pad = start.seatRadius + 6;
      const aisleN = start.aisles?.length ?? 0; // each walkway widens the box by one seat
      const curveExtra = Math.abs(start.curve || 0); // a bow (either direction) deepens the box vertically
      const ss = Math.max(1, start.seatSpacing); // guard ÷0 from a hand-cleared / legacy spacing
      const rs = Math.max(1, start.rowSpacing);
      const cols = Math.max(1, Math.min(120, Math.round((nw - 2 * pad) / ss) - aisleN + 1));
      const rows = Math.max(1, Math.min(100, Math.round((nh - 2 * pad - curveExtra) / rs) + 1));
      const next = { ...start, rows, cols };
      // Re-anchor so the point opposite the grabbed handle stays put in world — same as the
      // shape branches above. Without this every handle would grow the block from its origin
      // (top-left), so dragging the top/left edge would extend the block the wrong direction.
      const nb = localBounds(next);
      const fixed = worldOf(b.x + (1 - hx) * b.w, b.y + (1 - hy) * b.h);
      const flx = nb.x + (1 - hx) * nb.w;
      const fly = nb.y + (1 - hy) * nb.h;
      return { ...next, x: fixed.x - (flx * cos - fly * sin), y: fixed.y - (flx * sin + fly * cos) };
    }
  }
}

export interface SnapGuides {
  dx: number;
  dy: number;
  /** World X of a vertical alignment guide to draw (null = none). */
  vx: number | null;
  /** World Y of a horizontal alignment guide to draw (null = none). */
  hy: number | null;
}

/**
 * Nudge a moving AABB so one of its edges/centre lines up with another element's
 * edge/centre (or the floor centre), within `threshold` world units. Pure — the canvas
 * applies the returned dx/dy and draws guide lines at vx/hy.
 */
export function computeSnap(moving: Rect, targets: Rect[], threshold: number): SnapGuides {
  const movX = [moving.x, moving.x + moving.w / 2, moving.x + moving.w];
  const movY = [moving.y, moving.y + moving.h / 2, moving.y + moving.h];
  let bestX: { d: number; at: number } | null = null;
  let bestY: { d: number; at: number } | null = null;
  for (const t of targets) {
    const tX = [t.x, t.x + t.w / 2, t.x + t.w];
    const tY = [t.y, t.y + t.h / 2, t.y + t.h];
    for (const me of movX) for (const ta of tX) {
      const d = ta - me;
      if (Math.abs(d) <= threshold && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, at: ta };
    }
    for (const me of movY) for (const ta of tY) {
      const d = ta - me;
      if (Math.abs(d) <= threshold && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, at: ta };
    }
  }
  return { dx: bestX?.d ?? 0, dy: bestY?.d ?? 0, vx: bestX?.at ?? null, hy: bestY?.at ?? null };
}

/* ───────────────────────────── Capacity & totals ───────────────────────────── */

export function elementCapacity(el: SeatMapElement): number {
  switch (el.type) {
    case "seatRows":
      return Math.max(0, el.rows * el.cols - el.skip.length);
    case "table":
      return Math.max(0, Math.floor(el.seats));
    case "zone":
      return Math.max(0, Math.floor(el.capacity));
    default:
      return 0;
  }
}

export interface MapTotals {
  seated: number;
  tableSeats: number;
  standing: number;
  total: number;
  elements: number;
  revenue: number;
  byCategory: { category: PriceCategory; capacity: number; revenue: number }[];
  uncategorized: number;
}

export function mapTotals(map: SeatMap): MapTotals {
  let seated = 0;
  let tableSeats = 0;
  let standing = 0;
  let revenue = 0;
  let uncategorized = 0;
  const catCap = new Map<string, number>();
  const validCat = new Set(map.categories.map((c) => c.id));

  for (const el of map.elements) {
    const cap = elementCapacity(el);
    if (el.type === "seatRows") seated += cap;
    else if (el.type === "table") tableSeats += cap;
    else if (el.type === "zone") standing += cap;
    if (cap === 0) continue;
    // A categoryId that no longer maps to a tier (dangling/legacy import) counts as unpriced,
    // so its capacity never disappears from the breakdown the way it would if bucketed by a ghost id.
    if (el.categoryId && validCat.has(el.categoryId)) catCap.set(el.categoryId, (catCap.get(el.categoryId) ?? 0) + cap);
    else uncategorized += cap;
  }

  const byCategory = map.categories.map((category) => {
    const capacity = catCap.get(category.id) ?? 0;
    const rev = capacity * category.price;
    revenue += rev;
    return { category, capacity, revenue: rev };
  });

  return {
    seated,
    tableSeats,
    standing,
    total: seated + tableSeats + standing,
    elements: map.elements.length,
    revenue,
    byCategory,
    uncategorized,
  };
}

/* ───────────────────────────── Element factories ───────────────────────────── */

const snapTo = (v: number, grid: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

export function createElement(type: Exclude<ToolId, "select" | "pan" | "aisle">, x: number, y: number): SeatMapElement {
  switch (type) {
    case "seatRows":
      return {
        id: uid("seats"),
        type: "seatRows",
        x,
        y,
        rotation: 0,
        categoryId: null,
        rows: 6,
        cols: 12,
        rowSpacing: 30,
        seatSpacing: 26,
        seatRadius: 9,
        rowLabel: "alpha",
        skipIO: true,
        rowStart: 0,
        seatStart: 1,
        curve: 0,
        aisles: [],
        skip: [],
      };
    case "table":
      return {
        id: uid("table"),
        type: "table",
        x,
        y,
        rotation: 0,
        categoryId: null,
        label: "Table",
        shape: "round",
        seats: 8,
        width: 90,
        height: 90,
      };
    case "zone":
      return {
        id: uid("zone"),
        type: "zone",
        x,
        y,
        rotation: 0,
        categoryId: null,
        label: "General Admission",
        shape: "rect",
        width: 320,
        height: 200,
        capacity: 150,
      };
    case "object":
      return {
        id: uid("obj"),
        type: "object",
        x,
        y,
        rotation: 0,
        kind: "stage",
        label: "Stage",
        shape: "rect",
        width: 420,
        height: 90,
      };
    case "label":
      return {
        id: uid("text"),
        type: "label",
        x,
        y,
        rotation: 0,
        text: "Label",
        fontSize: 28,
      };
  }
}

export function objectKindLabel(kind: ObjectKind): string {
  return OBJECT_LABELS[kind] ?? "Object";
}

export function defaultCategory(index: number, price = 50): PriceCategory {
  return {
    id: uid("cat"),
    name: `Tier ${index + 1}`,
    color: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length],
    price,
  };
}

/** Apply grid snapping to an element's origin (used while dragging/placing). */
export function snapElement<T extends SeatMapElement>(el: T, grid: number): T {
  return { ...el, x: snapTo(el.x, grid), y: snapTo(el.y, grid) };
}

/* ───────────────────────────── Maps ───────────────────────────── */

export function createBlankMap(name = "Untitled map"): SeatMap {
  const now = Date.now();
  return {
    id: uid("map"),
    name,
    width: DEFAULT_MAP_WIDTH,
    height: DEFAULT_MAP_HEIGHT,
    gridSize: DEFAULT_GRID,
    backgroundOpacity: 0.5,
    categories: [defaultCategory(0)],
    elements: [],
    createdAt: now,
    updatedAt: now,
    // New maps begin life as drafts — autosaved + recoverable until the organizer
    // explicitly finalizes them into the saved library (see finalizeSeatMap).
    draft: true,
  };
}

/* ───────────────────────────── Templates ───────────────────────────── */

/** Gallery grouping + filter chip for the template picker. */
export type SeatMapTemplateCategory = "Blank" | "Seated" | "Tables" | "Standing" | "Conference";

export const SEAT_MAP_TEMPLATE_CATEGORIES: SeatMapTemplateCategory[] = [
  "Seated",
  "Tables",
  "Standing",
  "Conference",
  "Blank",
];

export interface SeatMapTemplate {
  id: string;
  name: string;
  description: string;
  /** Gallery grouping + filter chip. */
  category: SeatMapTemplateCategory;
  /** Extra search terms beyond name/description. */
  keywords?: string[];
  build: () => SeatMap;
}

/* Builder helpers — keep each template's `build()` short and consistent. They wrap
   createElement() with the few overrides a template needs (size, kind, category). */
function tCat(name: string, color: string, price: number): PriceCategory {
  return { id: uid("cat"), name, color, price };
}

function tStage(x: number, y: number, w: number, label = "Stage", kind: ObjectKind = "stage", h = 90): ObjectElement {
  const o = createElement("object", x, y) as ObjectElement;
  o.kind = kind;
  o.label = label;
  o.width = w;
  o.height = h;
  return o;
}

function tObject(kind: ObjectKind, x: number, y: number, w: number, h: number, label?: string): ObjectElement {
  const o = createElement("object", x, y) as ObjectElement;
  o.kind = kind;
  o.width = w;
  o.height = h;
  o.label = label ?? objectKindLabel(kind);
  return o;
}

function tRows(
  x: number,
  y: number,
  opts: Partial<SeatRowsElement> & { rows: number; cols: number },
  categoryId?: string | null,
): SeatRowsElement {
  const s = createElement("seatRows", x, y) as SeatRowsElement;
  Object.assign(s, opts);
  if (categoryId !== undefined) s.categoryId = categoryId;
  return s;
}

function tRound(x: number, y: number, seats: number, categoryId?: string | null, label?: string, diameter = 90): TableElement {
  const t = createElement("table", x, y) as TableElement;
  t.shape = "round";
  t.seats = seats;
  t.width = diameter;
  t.height = diameter;
  if (label !== undefined) t.label = label;
  if (categoryId !== undefined) t.categoryId = categoryId;
  return t;
}

function tRect(x: number, y: number, w: number, h: number, seats: number, categoryId?: string | null, label?: string): TableElement {
  const t = createElement("table", x, y) as TableElement;
  t.shape = "rect";
  t.seats = seats;
  t.width = w;
  t.height = h;
  if (label !== undefined) t.label = label;
  if (categoryId !== undefined) t.categoryId = categoryId;
  return t;
}

function tZone(
  x: number,
  y: number,
  w: number,
  h: number,
  capacity: number,
  categoryId?: string | null,
  label?: string,
  shape: "rect" | "ellipse" = "rect",
): ZoneElement {
  const z = createElement("zone", x, y) as ZoneElement;
  z.width = w;
  z.height = h;
  z.capacity = capacity;
  z.shape = shape;
  if (label !== undefined) z.label = label;
  if (categoryId !== undefined) z.categoryId = categoryId;
  return z;
}

/** A rectangular grid of identical round tables, auto-labelled T1, T2, … */
function tableGrid(
  startX: number,
  startY: number,
  rows: number,
  cols: number,
  opts: { seats: number; gapX: number; gapY: number; categoryId?: string | null; prefix?: string; diameter?: number; startNum?: number },
): TableElement[] {
  const out: TableElement[] = [];
  let n = opts.startNum ?? 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push(tRound(startX + c * opts.gapX, startY + r * opts.gapY, opts.seats, opts.categoryId, `${opts.prefix ?? "T"}${n++}`, opts.diameter));
    }
  }
  return out;
}

export const SEAT_MAP_TEMPLATES: SeatMapTemplate[] = [
  {
    id: "blank",
    name: "Blank canvas",
    description: "Start from nothing.",
    category: "Blank",
    keywords: ["empty", "scratch", "custom"],
    build: () => createBlankMap("New seat map"),
  },
  {
    id: "theatre",
    name: "Theatre / Concert",
    description: "Stage + curved VIP / Premium / Standard / Balcony tiers with a centre aisle.",
    category: "Seated",
    keywords: ["concert", "performance", "auditorium", "playhouse", "tiers"],
    build: () => {
      const base = createBlankMap("Theatre");
      // Mirror the buyer-side zones: name, colour, price, rows, seats/row, first row index.
      const tiers = [
        { name: "VIP Front", color: "#F5AA14", price: 250, rows: 3, cols: 16, rowStart: 0 },
        { name: "Premium", color: "#E7273A", price: 180, rows: 4, cols: 20, rowStart: 3 },
        { name: "Standard", color: "#3080E8", price: 120, rows: 5, cols: 22, rowStart: 7 },
        { name: "Balcony", color: "#2DA96B", price: 75, rows: 4, cols: 20, rowStart: 12 },
      ];
      const categories = tiers.map((t) => ({ id: uid("cat"), name: t.name, color: t.color, price: t.price }));
      base.categories = categories;

      const stage = createElement("object", 490, 40) as ObjectElement;
      stage.width = 420;
      stage.label = "Stage";

      const seatSpacing = 24;
      const rowSpacing = 30;
      const centerX = base.width / 2;
      const elements: SeatMapElement[] = [stage];
      let y = 200;
      tiers.forEach((t, i) => {
        const aisle = Math.ceil(t.cols / 2);
        const width = (t.cols - 1) * seatSpacing + seatSpacing; // includes the one aisle gap
        const s = createElement("seatRows", Math.round(centerX - width / 2), y) as SeatRowsElement;
        s.rows = t.rows;
        s.cols = t.cols;
        s.rowSpacing = rowSpacing;
        s.seatSpacing = seatSpacing;
        s.seatRadius = 8;
        s.curve = 18;
        s.rowStart = t.rowStart;
        s.aisles = [aisle];
        s.categoryId = categories[i].id;
        elements.push(s);
        y += t.rows * rowSpacing + 50;
      });
      base.elements = elements;
      return base;
    },
  },
  {
    id: "club",
    name: "Club / GA night",
    description: "Standing zones, dance floor, bar and DJ booth.",
    category: "Standing",
    keywords: ["nightclub", "rave", "dj", "dancefloor", "general admission"],
    build: () => {
      const vip = defaultCategory(0, 60);
      const ga = defaultCategory(1, 25);
      const base = createBlankMap("Club night");
      base.categories = [vip, ga];
      const stage = createElement("object", 470, 70) as ObjectElement;
      stage.kind = "dj";
      stage.label = "DJ booth";
      stage.width = 320;
      const floor = createElement("object", 430, 220) as ObjectElement;
      floor.kind = "dancefloor";
      floor.label = "Dance floor";
      floor.width = 420;
      floor.height = 260;
      const bar = createElement("object", 60, 220) as ObjectElement;
      bar.kind = "bar";
      bar.label = "Bar";
      bar.width = 110;
      bar.height = 300;
      const gaZone = createElement("zone", 380, 540) as ZoneElement;
      gaZone.width = 520;
      gaZone.height = 220;
      gaZone.capacity = 400;
      gaZone.categoryId = ga.id;
      gaZone.label = "General Admission";
      const vipZone = createElement("zone", 960, 200) as ZoneElement;
      vipZone.width = 260;
      vipZone.height = 360;
      vipZone.capacity = 80;
      vipZone.categoryId = vip.id;
      vipZone.label = "VIP";
      base.elements = [stage, floor, bar, gaZone, vipZone];
      return base;
    },
  },
  {
    id: "banquet",
    name: "Gala / Banquet",
    description: "Round tables around a stage and dance floor.",
    category: "Tables",
    keywords: ["gala", "dinner", "fundraiser", "awards", "round tables"],
    build: () => {
      const table = defaultCategory(0, 900);
      const base = createBlankMap("Banquet");
      base.categories = [table];
      const stage = createElement("object", 510, 60) as ObjectElement;
      stage.label = "Stage";
      stage.width = 380;
      const floor = createElement("object", 560, 210) as ObjectElement;
      floor.kind = "dancefloor";
      floor.label = "Dance floor";
      floor.width = 260;
      floor.height = 180;
      const tables: SeatMapElement[] = [];
      let n = 1;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 6; col++) {
          const t = createElement("table", 250 + col * 200, 460 + row * 150) as TableElement;
          t.label = `T${n++}`;
          t.categoryId = table.id;
          tables.push(t);
        }
      }
      base.elements = [stage, floor, ...tables];
      return base;
    },
  },

  /* ── Seated ─────────────────────────────────────────────────────── */
  {
    id: "cinema",
    name: "Cinema / Screening",
    description: "Screen up front with curved standard rows and a recliner tier behind.",
    category: "Seated",
    keywords: ["movie", "film", "screening", "screen", "recliner"],
    build: () => {
      const base = createBlankMap("Cinema");
      const std = tCat("Standard", "#3080E8", 60);
      const prem = tCat("Recliner", "#F5AA14", 95);
      base.categories = [std, prem];
      const screen = tObject("screen", 400, 60, 600, 40, "Screen");
      const front = tRows(412, 200, { rows: 7, cols: 24, curve: 30, seatSpacing: 24, rowSpacing: 30, aisles: [12] }, std.id);
      const back = tRows(412, 470, { rows: 3, cols: 24, curve: 30, seatSpacing: 26, rowSpacing: 36, rowStart: 7, aisles: [12] }, prem.id);
      base.elements = [screen, front, back];
      return base;
    },
  },
  {
    id: "arena",
    name: "Arena (end stage)",
    description: "Big stage with a VIP floor, a curved lower bowl and angled upper wings.",
    category: "Seated",
    keywords: ["concert", "tour", "bowl", "stadium", "end stage"],
    build: () => {
      const base = createBlankMap("Arena");
      base.width = 1600;
      base.height = 1100;
      const vip = tCat("Floor VIP", "#F5AA14", 200);
      const lower = tCat("Lower bowl", "#E7273A", 130);
      const upper = tCat("Upper bowl", "#3080E8", 80);
      base.categories = [vip, lower, upper];
      const stage = tStage(580, 60, 440, "Stage");
      const floor = tRows(560, 230, { rows: 6, cols: 18, curve: 12, aisles: [9] }, vip.id);
      const center = tRows(500, 470, { rows: 9, cols: 24, curve: 22, aisles: [8, 16] }, lower.id);
      const left = tRows(150, 360, { rows: 11, cols: 8 }, upper.id);
      left.rotation = 26;
      const right = tRows(1300, 360, { rows: 11, cols: 8 }, upper.id);
      right.rotation = -26;
      base.elements = [stage, floor, center, left, right];
      return base;
    },
  },
  {
    id: "stadium",
    name: "Stadium bowl",
    description: "Central pitch ringed by north, south and end stands.",
    category: "Seated",
    keywords: ["sport", "football", "soccer", "pitch", "stands", "bowl"],
    build: () => {
      const base = createBlankMap("Stadium");
      base.width = 1600;
      base.height = 1200;
      const north = tCat("North stand", "#E7273A", 90);
      const south = tCat("South stand", "#3080E8", 70);
      const ends = tCat("End stands", "#2DA96B", 50);
      base.categories = [north, south, ends];
      const pitch = tObject("dancefloor", 560, 470, 480, 260, "Pitch");
      const top = tRows(540, 120, { rows: 5, cols: 24 }, north.id);
      const bottom = tRows(540, 840, { rows: 5, cols: 24 }, south.id);
      const left = tRows(170, 470, { rows: 8, cols: 5 }, ends.id);
      const right = tRows(1320, 470, { rows: 8, cols: 5 }, ends.id);
      base.elements = [pitch, top, bottom, left, right];
      return base;
    },
  },
  {
    id: "lecture",
    name: "Lecture hall",
    description: "Steeply curved tiered seating facing a podium and screen.",
    category: "Seated",
    keywords: ["university", "college", "academic", "auditorium", "talk"],
    build: () => {
      const base = createBlankMap("Lecture hall");
      const seat = tCat("Seats", "#6FA8A0", 0);
      base.categories = [seat];
      const screen = tObject("screen", 480, 50, 440, 36, "Screen");
      const podium = tObject("stage", 660, 110, 120, 50, "Podium");
      const block = tRows(330, 230, { rows: 12, cols: 30, curve: 44, seatSpacing: 22, rowSpacing: 30, aisles: [10, 20] }, seat.id);
      base.elements = [screen, podium, block];
      return base;
    },
  },
  {
    id: "worship",
    name: "Church / Worship",
    description: "Altar with a central nave and two side pew blocks.",
    category: "Seated",
    keywords: ["church", "chapel", "mosque", "temple", "service", "pews"],
    build: () => {
      const base = createBlankMap("Worship hall");
      const seat = tCat("Pews", "#E0C97F", 0);
      base.categories = [seat];
      const altar = tStage(560, 60, 360, "Altar");
      const center = tRows(520, 230, { rows: 11, cols: 16, aisles: [8] }, seat.id);
      const left = tRows(170, 250, { rows: 11, cols: 6 }, seat.id);
      const right = tRows(1080, 250, { rows: 11, cols: 6 }, seat.id);
      base.elements = [altar, center, left, right];
      return base;
    },
  },
  {
    id: "blackbox",
    name: "Black box theatre",
    description: "Intimate central stage wrapped by seating on three sides.",
    category: "Seated",
    keywords: ["studio", "fringe", "thrust", "in the round", "intimate"],
    build: () => {
      const base = createBlankMap("Black box");
      const seat = tCat("Seating", "#E7273A", 40);
      base.categories = [seat];
      const stage = tObject("stage", 580, 400, 280, 180, "Stage");
      const north = tRows(560, 180, { rows: 3, cols: 14 }, seat.id);
      const south = tRows(560, 640, { rows: 3, cols: 14 }, seat.id);
      south.rotation = 180;
      const west = tRows(300, 360, { rows: 3, cols: 7 }, seat.id);
      west.rotation = 90;
      base.elements = [stage, north, south, west];
      return base;
    },
  },

  /* ── Tables ─────────────────────────────────────────────────────── */
  {
    id: "wedding",
    name: "Wedding reception",
    description: "Head table and a dance floor surrounded by round guest tables.",
    category: "Tables",
    keywords: ["wedding", "marriage", "reception", "celebration", "guests"],
    build: () => {
      const base = createBlankMap("Wedding");
      const head = tCat("Head table", "#F5AA14", 0);
      const guest = tCat("Guest tables", "#E0C97F", 0);
      base.categories = [head, guest];
      const headTable = tRect(520, 90, 360, 80, 12, head.id, "Head table");
      const floor = tObject("dancefloor", 560, 250, 260, 180, "Dance floor");
      const tables = tableGrid(260, 510, 2, 6, { seats: 10, gapX: 190, gapY: 180, categoryId: guest.id });
      base.elements = [headTable, floor, ...tables];
      return base;
    },
  },
  {
    id: "cabaret",
    name: "Cabaret",
    description: "Small round tables clustered around an intimate stage.",
    category: "Tables",
    keywords: ["cabaret", "supper club", "jazz", "lounge", "dinner show"],
    build: () => {
      const base = createBlankMap("Cabaret");
      const seat = tCat("Cabaret tables", "#8C7AA8", 55);
      base.categories = [seat];
      const stage = tStage(520, 60, 360, "Stage");
      const tables = tableGrid(330, 250, 3, 6, { seats: 6, gapX: 150, gapY: 160, categoryId: seat.id, diameter: 80 });
      base.elements = [stage, ...tables];
      return base;
    },
  },
  {
    id: "comedy",
    name: "Comedy club",
    description: "Stage with front cabaret tables and general rows behind.",
    category: "Tables",
    keywords: ["comedy", "standup", "open mic", "show", "club"],
    build: () => {
      const base = createBlankMap("Comedy club");
      const front = tCat("Front tables", "#F5AA14", 45);
      const gen = tCat("General", "#3080E8", 25);
      base.categories = [front, gen];
      const stage = tStage(540, 60, 320, "Stage");
      const tables = tableGrid(360, 230, 2, 5, { seats: 4, gapX: 150, gapY: 150, categoryId: front.id, diameter: 80 });
      const back = tRows(380, 580, { rows: 4, cols: 18, curve: 16, aisles: [9] }, gen.id);
      base.elements = [stage, ...tables, back];
      return base;
    },
  },
  {
    id: "restaurant",
    name: "Restaurant / Dinner",
    description: "Mixed round and booth tables with a bar along one wall.",
    category: "Tables",
    keywords: ["restaurant", "dining", "pop-up", "supper", "food"],
    build: () => {
      const base = createBlankMap("Restaurant");
      const main = tCat("Dining", "#6FA8A0", 0);
      base.categories = [main];
      const bar = tObject("bar", 70, 130, 90, 420, "Bar");
      const entrance = tObject("entrance", 640, 800, 160, 50, "Entrance");
      const rounds = tableGrid(320, 180, 3, 4, { seats: 4, gapX: 180, gapY: 180, categoryId: main.id, diameter: 80 });
      const booths = [
        tRect(1120, 200, 150, 80, 4, main.id, "B1"),
        tRect(1120, 360, 150, 80, 4, main.id, "B2"),
        tRect(1120, 520, 150, 80, 6, main.id, "B3"),
      ];
      base.elements = [bar, entrance, ...rounds, ...booths];
      return base;
    },
  },

  /* ── Standing ───────────────────────────────────────────────────── */
  {
    id: "standing_concert",
    name: "Standing concert",
    description: "Stage with a GA pit and raised VIP risers on each side.",
    category: "Standing",
    keywords: ["concert", "gig", "pit", "general admission", "vip"],
    build: () => {
      const base = createBlankMap("Standing concert");
      const ga = tCat("GA pit", "#3080E8", 80);
      const vip = tCat("VIP riser", "#F5AA14", 160);
      base.categories = [ga, vip];
      const stage = tStage(490, 60, 420, "Stage");
      const pit = tZone(440, 220, 520, 380, 1800, ga.id, "GA pit");
      const vipL = tZone(120, 260, 250, 340, 200, vip.id, "VIP left");
      const vipR = tZone(1030, 260, 250, 340, 200, vip.id, "VIP right");
      const barL = tObject("bar", 130, 660, 220, 70, "Bar");
      const barR = tObject("bar", 1050, 660, 220, 70, "Bar");
      base.elements = [stage, pit, vipL, vipR, barL, barR];
      return base;
    },
  },
  {
    id: "festival",
    name: "Festival (multi-stage)",
    description: "Two stages, big GA fields, a VIP deck, bars and food court.",
    category: "Standing",
    keywords: ["festival", "outdoor", "fields", "multi stage", "camp"],
    build: () => {
      const base = createBlankMap("Festival");
      base.width = 1700;
      base.height = 1150;
      const ga = tCat("General Admission", "#3080E8", 60);
      const vip = tCat("VIP", "#F5AA14", 150);
      base.categories = [ga, vip];
      const mainStage = tStage(520, 60, 540, "Main stage");
      const secondStage = tStage(120, 660, 320, "Second stage");
      const mainGA = tZone(360, 260, 860, 320, 5000, ga.id, "Main GA");
      const vipDeck = tZone(1280, 260, 300, 320, 400, vip.id, "VIP deck");
      const secondGA = tZone(120, 780, 580, 240, 1800, ga.id, "Second stage GA");
      const bar = tObject("bar", 1320, 660, 90, 320, "Bar");
      const food = tObject("decor", 760, 800, 240, 130, "Food court");
      const entrance = tObject("entrance", 800, 1070, 180, 50, "Entrance");
      base.elements = [mainStage, secondStage, mainGA, vipDeck, secondGA, bar, food, entrance];
      return base;
    },
  },
  {
    id: "reception",
    name: "Networking reception",
    description: "Open mingling floor with scattered cocktail tables and a bar.",
    category: "Standing",
    keywords: ["networking", "cocktail", "mixer", "launch", "mingle"],
    build: () => {
      const base = createBlankMap("Reception");
      const mingle = tCat("Reception", "#B48EAD", 0);
      base.categories = [mingle];
      const floor = tZone(360, 220, 700, 380, 500, mingle.id, "Reception floor");
      const bar = tObject("bar", 130, 240, 90, 340, "Bar");
      const entrance = tObject("entrance", 640, 800, 160, 50, "Entrance");
      const tables = tableGrid(430, 300, 2, 4, { seats: 2, gapX: 170, gapY: 200, categoryId: mingle.id, diameter: 56, prefix: "C" });
      base.elements = [floor, bar, entrance, ...tables];
      return base;
    },
  },
  {
    id: "expo",
    name: "Exhibition / Expo",
    description: "Grid of exhibitor booths with aisles and an entrance.",
    category: "Standing",
    keywords: ["expo", "trade show", "exhibition", "booths", "fair", "convention"],
    build: () => {
      const base = createBlankMap("Expo hall");
      base.width = 1600;
      base.height = 1100;
      const booth = tCat("Exhibitor booths", "#6FA8A0", 0);
      base.categories = [booth];
      const booths: SeatMapElement[] = [];
      let n = 1;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          booths.push(tZone(180 + c * 210, 180 + r * 200, 140, 120, 0, booth.id, `B${n++}`));
        }
      }
      const entrance = tObject("entrance", 720, 1000, 180, 50, "Entrance");
      base.elements = [...booths, entrance];
      return base;
    },
  },

  /* ── Conference ─────────────────────────────────────────────────── */
  {
    id: "boardroom",
    name: "Boardroom",
    description: "One long table with a screen for executive meetings.",
    category: "Conference",
    keywords: ["meeting", "executive", "board", "AGM", "office"],
    build: () => {
      const base = createBlankMap("Boardroom");
      const seat = tCat("Seats", "#5E81AC", 0);
      base.categories = [seat];
      const screen = tObject("screen", 560, 70, 320, 36, "Screen");
      const table = tRect(450, 270, 520, 260, 18, seat.id, "Boardroom table");
      base.elements = [screen, table];
      return base;
    },
  },
  {
    id: "conference_u",
    name: "Conference (U-shape)",
    description: "Tables arranged in a U facing a presentation screen.",
    category: "Conference",
    keywords: ["workshop", "training", "seminar", "u-shape", "meeting"],
    build: () => {
      const base = createBlankMap("Conference U-shape");
      const seat = tCat("Seats", "#5E81AC", 0);
      base.categories = [seat];
      const screen = tObject("screen", 560, 60, 320, 36, "Screen");
      const top = tRect(490, 220, 420, 70, 8, seat.id, "Head");
      const left = tRect(320, 470, 70, 320, 8, seat.id, "Left");
      left.rotation = 90;
      const right = tRect(1010, 470, 70, 320, 8, seat.id, "Right");
      right.rotation = 90;
      base.elements = [screen, top, left, right];
      return base;
    },
  },
  {
    id: "workshop",
    name: "Workshop pods",
    description: "Clustered round tables for breakout groups facing a screen.",
    category: "Conference",
    keywords: ["workshop", "breakout", "training", "pods", "groups", "hackathon"],
    build: () => {
      const base = createBlankMap("Workshop");
      const seat = tCat("Pods", "#A3BE8C", 0);
      base.categories = [seat];
      const screen = tObject("screen", 560, 60, 320, 36, "Screen");
      const pods = tableGrid(330, 250, 2, 3, { seats: 8, gapX: 320, gapY: 280, categoryId: seat.id, prefix: "Pod " });
      base.elements = [screen, ...pods];
      return base;
    },
  },
  {
    id: "classroom",
    name: "Classroom",
    description: "Numbered desk rows facing a whiteboard and teacher's desk.",
    category: "Conference",
    keywords: ["school", "exam", "training", "desks", "class", "course"],
    build: () => {
      const base = createBlankMap("Classroom");
      const seat = tCat("Desks", "#6FA8A0", 0);
      base.categories = [seat];
      const board = tObject("screen", 520, 60, 360, 36, "Whiteboard");
      const teacher = tObject("stage", 620, 120, 160, 50, "Teacher desk");
      const desks = tRows(420, 250, { rows: 5, cols: 8, rowLabel: "numeric", seatSpacing: 42, rowSpacing: 62, aisles: [4] }, seat.id);
      base.elements = [board, teacher, desks];
      return base;
    },
  },
];

/* ───────────────────────────── Persistence ───────────────────────────── */

const numOr = (v: unknown, dflt: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : dflt;
};
const strOr = (v: unknown, dflt = ""): string => (typeof v === "string" ? v : dflt);
const OBJECT_KIND_SET = new Set<string>(OBJECT_KINDS.map((k) => k.value));

/**
 * Coerce one untrusted element (legacy localStorage / hand-edited or foreign import JSON)
 * into a valid SeatMapElement, filling missing fields with sane defaults. Returns null for
 * an unknown/garbage shape so callers can drop it. This is the guard that stops a seatRows
 * missing `skip`, or NaN numerics, from crashing elementCapacity/seatPositions/the renderer.
 */
function normalizeElement(raw: unknown): SeatMapElement | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const base = {
    id: typeof o.id === "string" ? o.id : uid("el"),
    x: numOr(o.x, 0),
    y: numOr(o.y, 0),
    rotation: numOr(o.rotation, 0),
    label: typeof o.label === "string" ? o.label : undefined,
    categoryId: typeof o.categoryId === "string" ? o.categoryId : null,
    locked: o.locked === true ? true : undefined,
  };
  switch (o.type) {
    case "seatRows":
      return {
        ...base,
        type: "seatRows",
        rows: Math.max(1, Math.round(numOr(o.rows, 6))),
        cols: Math.max(1, Math.round(numOr(o.cols, 12))),
        rowSpacing: numOr(o.rowSpacing, 30),
        seatSpacing: numOr(o.seatSpacing, 26),
        seatRadius: numOr(o.seatRadius, 9),
        rowLabel: o.rowLabel === "numeric" ? "numeric" : "alpha",
        skipIO: o.skipIO !== false,
        rowStart: Math.round(numOr(o.rowStart, 0)),
        seatStart: Math.round(numOr(o.seatStart, 1)),
        curve: numOr(o.curve, 0),
        aisles: Array.isArray(o.aisles) ? o.aisles.map((a) => numOr(a, 0)).filter((a) => a > 0) : [],
        skip: Array.isArray(o.skip) ? o.skip.filter((k): k is string => typeof k === "string") : [],
      };
    case "table":
      return {
        ...base,
        type: "table",
        shape: o.shape === "rect" ? "rect" : "round",
        seats: Math.max(0, Math.round(numOr(o.seats, 8))),
        width: numOr(o.width, 90),
        height: numOr(o.height, 90),
      };
    case "zone":
      return {
        ...base,
        type: "zone",
        shape: o.shape === "ellipse" ? "ellipse" : "rect",
        width: numOr(o.width, 320),
        height: numOr(o.height, 200),
        capacity: Math.max(0, Math.round(numOr(o.capacity, 0))),
      };
    case "object":
      return {
        ...base,
        type: "object",
        kind: (OBJECT_KIND_SET.has(o.kind as string) ? o.kind : "decor") as ObjectKind,
        shape: o.shape === "ellipse" ? "ellipse" : "rect",
        width: numOr(o.width, 420),
        height: numOr(o.height, 90),
      };
    case "label":
      return {
        ...base,
        type: "label",
        text: strOr(o.text, "Label"),
        fontSize: numOr(o.fontSize, 28),
      };
    default:
      return null;
  }
}

function normalizeCategories(raw: unknown): PriceCategory[] {
  if (!Array.isArray(raw)) return [defaultCategory(0)];
  const cats = raw
    .map((c, i): PriceCategory | null => {
      if (!c || typeof c !== "object") return null;
      const o = c as Record<string, unknown>;
      return {
        id: typeof o.id === "string" ? o.id : uid("cat"),
        name: typeof o.name === "string" ? o.name : `Tier ${i + 1}`,
        color: typeof o.color === "string" ? o.color : CATEGORY_PALETTE[i % CATEGORY_PALETTE.length],
        price: Math.max(0, numOr(o.price, 0)),
      };
    })
    .filter((c): c is PriceCategory => c !== null);
  return cats.length ? cats : [defaultCategory(0)];
}

/** Coerce an untrusted map (raw localStorage row or imported JSON) into a renderable SeatMap, or null. */
function normalizeMap(raw: unknown, opts?: { freshId?: boolean; fallbackName?: string }): SeatMap | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (!opts?.freshId && (typeof m.id !== "string" || !Array.isArray(m.elements))) return null;
  if (!Array.isArray(m.elements)) return null;
  const now = Date.now();
  const categories = normalizeCategories(m.categories);
  const valid = new Set(categories.map((c) => c.id));
  const elements = (m.elements as unknown[])
    .map(normalizeElement)
    .filter((e): e is SeatMapElement => e !== null)
    // Drop a categoryId that no tier owns so it reads as unpriced rather than a ghost reference.
    .map((e) => (e.categoryId && !valid.has(e.categoryId) ? { ...e, categoryId: null } : e));
  return {
    id: opts?.freshId || typeof m.id !== "string" ? uid("map") : m.id,
    name: typeof m.name === "string" ? m.name : opts?.fallbackName ?? "Untitled map",
    venueName: typeof m.venueName === "string" ? m.venueName : undefined,
    width: Math.max(400, numOr(m.width, DEFAULT_MAP_WIDTH)),
    height: Math.max(400, numOr(m.height, DEFAULT_MAP_HEIGHT)),
    gridSize: Math.max(5, numOr(m.gridSize, DEFAULT_GRID)),
    backgroundUrl: typeof m.backgroundUrl === "string" ? m.backgroundUrl : undefined,
    backgroundOpacity: typeof m.backgroundOpacity === "number" ? m.backgroundOpacity : 0.5,
    categories,
    elements,
    createdAt: opts?.freshId ? now : numOr(m.createdAt, now),
    updatedAt: opts?.freshId ? now : numOr(m.updatedAt, now),
    // Preserve draft status through read/normalize so autosaved drafts survive a reload.
    draft: m.draft === true ? true : undefined,
  };
}

function readAll(): SeatMap[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((m) => normalizeMap(m)).filter((m): m is SeatMap => m !== null);
  } catch {
    return [];
  }
}

/** Persist all maps. Returns false on quota/private-mode failure so callers can warn instead of silently losing the save. */
function writeAll(maps: SeatMap[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(maps));
    return true;
  } catch {
    return false;
  }
}

export function loadSeatMaps(): SeatMap[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSeatMap(id: string): SeatMap | null {
  return readAll().find((m) => m.id === id) ?? null;
}

export function saveSeatMap(map: SeatMap): SeatMap {
  const stamped = { ...map, updatedAt: Date.now() };
  const all = readAll();
  const idx = all.findIndex((m) => m.id === map.id);
  if (idx >= 0) all[idx] = stamped;
  else all.push(stamped);
  if (!writeAll(all)) {
    throw new Error("Browser storage is full — could not save. Remove a reference image or delete an old map.");
  }
  return stamped;
}

export function deleteSeatMap(id: string): void {
  writeAll(readAll().filter((m) => m.id !== id));
}

export function duplicateSeatMap(id: string): SeatMap | null {
  const src = getSeatMap(id);
  if (!src) return null;
  const now = Date.now();
  const copy: SeatMap = {
    ...structuredCloneSafe(src),
    id: uid("map"),
    name: `${src.name} (copy)`,
    createdAt: now,
    updatedAt: now,
  };
  try {
    return saveSeatMap(copy);
  } catch {
    return null; // storage full — surfaced to the user by the caller's null check
  }
}

function structuredCloneSafe<T>(value: T): T {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

export function exportSeatMapJson(map: SeatMap): string {
  return JSON.stringify(map, null, 2);
}

/**
 * Parse an imported map, regenerating its id so imports never clobber an existing map.
 * Every field/element is validated + coerced (foreign or hand-edited JSON can carry missing
 * `skip`/`categories`, NaN numerics or dangling category ids that would otherwise crash the renderer).
 */
export function parseSeatMapJson(json: string): SeatMap {
  const data = JSON.parse(json);
  if (!data || !Array.isArray(data.elements)) throw new Error("Not a valid seat map file");
  const map = normalizeMap(data, { freshId: true, fallbackName: "Imported map" });
  if (!map) throw new Error("Not a valid seat map file");
  return map;
}
