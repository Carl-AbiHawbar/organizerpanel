/**
 * Seat Map Studio — "describe by chat" layer.
 *
 * Two directions:
 *   1. describeSeatMap(map)  — turn an existing map into a compact, human + AI readable
 *      brief, so the model can understand a map well enough to edit it.
 *   2. MapSpec → buildMapFromSpec — a small, forgiving JSON schema the model emits from a
 *      natural-language request ("a 300-seat theatre with VIP, premium and balcony"), which
 *      we deterministically lay out into a real SeatMap. Positions are optional: anything
 *      without explicit x/y is auto-flowed top-to-bottom and centred, so the model only has
 *      to describe *what* is in the room, not compute pixel coordinates.
 *
 * generateLocalMap() is the offline fallback: a keyword heuristic that produces a sensible
 * starting map with no AI key configured (and in client-only demo mode).
 */
import {
  CATEGORY_PALETTE,
  createBlankMap,
  createElement,
  elementCapacity,
  mapTotals,
  objectKindLabel,
  uid,
  type ObjectElement,
  type ObjectKind,
  type PriceCategory,
  type SeatMap,
  type SeatMapElement,
  type SeatRowsElement,
  type TableElement,
  type ZoneElement,
} from "./seatMap";

/* ───────────────────────────── Spec schema ───────────────────────────── */

export interface SpecTier {
  name: string;
  /** Hex (#RRGGBB) or a colour word: gold, red, blue, green, teal, violet, … */
  color?: string;
  price: number;
}

export type SpecElement =
  | {
      kind: "seats";
      tier?: string;
      rows: number;
      cols: number;
      curve?: boolean | number;
      aisle?: boolean;
      rowStart?: number;
      label?: string;
      x?: number;
      y?: number;
    }
  | {
      kind: "tables";
      tier?: string;
      count?: number;
      gridRows?: number;
      gridCols?: number;
      seats?: number;
      shape?: "round" | "rect";
      labelPrefix?: string;
      x?: number;
      y?: number;
    }
  | {
      kind: "zone";
      tier?: string;
      label?: string;
      capacity: number;
      shape?: "rect" | "ellipse";
      width?: number;
      height?: number;
      x?: number;
      y?: number;
    }
  | {
      kind: "object";
      object: ObjectKind;
      label?: string;
      width?: number;
      height?: number;
      shape?: "rect" | "ellipse";
      x?: number;
      y?: number;
    }
  | { kind: "text"; text: string; fontSize?: number; x?: number; y?: number };

export interface MapSpec {
  name?: string;
  venue?: string;
  width?: number;
  height?: number;
  tiers?: SpecTier[];
  elements: SpecElement[];
}

/** Schema brief handed to the model (kept in sync with coerceSpec/buildMapFromSpec). */
export const MAP_SPEC_GUIDE = `Return ONLY a JSON object, no prose, matching:
{
  "name": string, "venue"?: string, "width"?: number, "height"?: number,
  "tiers": [{ "name": string, "color"?: "gold|red|blue|green|teal|violet|rust|sage|...|#hex", "price": number }],
  "elements": [
    { "kind": "seats", "tier"?: name, "rows": n, "cols": n, "curve"?: bool, "aisle"?: bool, "rowStart"?: n, "label"?: s },
    { "kind": "tables", "tier"?: name, "gridRows"?: n, "gridCols"?: n, "seats"?: n, "shape"?: "round|rect", "labelPrefix"?: "T" },
    { "kind": "zone", "tier"?: name, "label"?: s, "capacity": n, "shape"?: "rect|ellipse" },
    { "kind": "object", "object": "stage|screen|bar|dj|dancefloor|entrance|exit|restroom|wall|decor", "label"?: s },
    { "kind": "text", "text": s }
  ]
}
Rules: omit x/y — elements auto-flow top→bottom, centred, in array order (put the stage first).
"tier" references a tiers[].name. Keep it realistic: rows<=40, cols<=60, tables<=60.`;

/* ───────────────────────────── Colour resolution ───────────────────────────── */

const COLOR_WORDS: Record<string, string> = {
  gold: "#F5AA14", yellow: "#F5AA14", amber: "#F5AA14", vip: "#F5AA14",
  red: "#E7273A", crimson: "#E7273A", premium: "#E7273A",
  blue: "#3080E8", standard: "#3080E8", azure: "#3080E8",
  green: "#2DA96B", balcony: "#2DA96B", emerald: "#2DA96B",
  rust: "#AA2C1F", brand: "#AA2C1F",
  clay: "#C2724B", orange: "#C2724B",
  teal: "#6FA8A0", cyan: "#6FA8A0",
  violet: "#8C7AA8", purple: "#8C7AA8",
  steel: "#5E81AC", navy: "#5E81AC",
  sage: "#A3BE8C", mint: "#A3BE8C",
  mauve: "#B48EAD", pink: "#B48EAD",
  softgold: "#E0C97F", cream: "#E0C97F",
};

function resolveColor(input: string | undefined, index: number): string {
  if (input) {
    const s = input.trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    const word = COLOR_WORDS[s.toLowerCase().replace(/[^a-z]/g, "")];
    if (word) return word;
  }
  return CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
}

/* ───────────────────────────── Validation / coercion ───────────────────────────── */

const num = (v: unknown, dflt: number) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : dflt;
};
const clampInt = (v: unknown, min: number, max: number, dflt: number) =>
  Math.max(min, Math.min(max, Math.round(num(v, dflt))));
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Parse a model reply into a validated MapSpec. Tolerates ```json fences / surrounding prose. */
export function parseSpec(raw: string | object): MapSpec {
  let data: unknown = raw;
  if (typeof raw === "string") {
    let txt = raw.trim();
    const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) txt = fence[1].trim();
    if (!txt.startsWith("{")) {
      const start = txt.indexOf("{");
      const end = txt.lastIndexOf("}");
      if (start >= 0 && end > start) txt = txt.slice(start, end + 1);
    }
    data = JSON.parse(txt);
  }
  return coerceSpec(data);
}

export function coerceSpec(data: unknown): MapSpec {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const tiersIn = Array.isArray(d.tiers) ? d.tiers : [];
  const tiers: SpecTier[] = tiersIn
    .map((t) => {
      const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
      const name = str(o.name);
      if (!name) return null;
      return { name, color: str(o.color) || undefined, price: Math.max(0, num(o.price, 0)) };
    })
    .filter(Boolean)
    .slice(0, 12) as SpecTier[];

  // Resolve canvas size up front so any explicit coordinates can be clamped onto/near it
  // (a misbehaving model that emits huge x/y would otherwise place elements unreachably far,
  // invisible even after zoom-to-fit because of the minimum zoom). The guide tells the model
  // to omit x/y and auto-flow, but we defend against it anyway.
  const width = d.width != null ? clampInt(d.width, 400, 8000, 1400) : 1400;
  const height = d.height != null ? clampInt(d.height, 400, 8000, 900) : 900;
  const clampX = (v: unknown) => Math.max(-width, Math.min(width * 2, num(v, 0)));
  const clampY = (v: unknown) => Math.max(-height, Math.min(height * 2, num(v, 0)));

  const elsIn = Array.isArray(d.elements) ? d.elements : [];
  const elements: SpecElement[] = [];
  for (const raw of elsIn.slice(0, 400)) {
    const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const kind = str(o.kind).toLowerCase();
    const pos = { x: o.x != null ? clampX(o.x) : undefined, y: o.y != null ? clampY(o.y) : undefined };
    const tier = str(o.tier) || undefined;
    if (kind === "seats") {
      elements.push({
        kind: "seats", tier,
        rows: clampInt(o.rows, 1, 40, 6),
        cols: clampInt(o.cols, 1, 60, 12),
        curve: typeof o.curve === "number" ? o.curve : Boolean(o.curve),
        aisle: Boolean(o.aisle),
        rowStart: o.rowStart != null ? clampInt(o.rowStart, 0, 200, 0) : undefined,
        label: str(o.label) || undefined,
        ...pos,
      });
    } else if (kind === "tables" || kind === "table") {
      const gridRows = o.gridRows != null ? clampInt(o.gridRows, 1, 12, 1) : undefined;
      const gridCols = o.gridCols != null ? clampInt(o.gridCols, 1, 12, 1) : undefined;
      elements.push({
        kind: "tables", tier,
        count: o.count != null ? clampInt(o.count, 1, 60, 1) : undefined,
        gridRows, gridCols,
        seats: clampInt(o.seats, 1, 24, 8),
        shape: o.shape === "rect" ? "rect" : "round",
        labelPrefix: str(o.labelPrefix) || undefined,
        ...pos,
      });
    } else if (kind === "zone") {
      elements.push({
        kind: "zone", tier,
        label: str(o.label) || undefined,
        capacity: clampInt(o.capacity, 0, 100000, 100),
        shape: o.shape === "ellipse" ? "ellipse" : "rect",
        width: o.width != null ? clampInt(o.width, 40, 4000, 320) : undefined,
        height: o.height != null ? clampInt(o.height, 40, 4000, 200) : undefined,
        ...pos,
      });
    } else if (kind === "object") {
      const objWord = str(o.object).toLowerCase() as ObjectKind;
      const known: ObjectKind[] = ["stage", "screen", "bar", "dj", "dancefloor", "entrance", "exit", "restroom", "wall", "decor"];
      elements.push({
        kind: "object",
        object: known.includes(objWord) ? objWord : "decor",
        label: str(o.label) || undefined,
        width: o.width != null ? clampInt(o.width, 20, 4000, 420) : undefined,
        height: o.height != null ? clampInt(o.height, 20, 4000, 90) : undefined,
        shape: o.shape === "ellipse" ? "ellipse" : "rect",
        ...pos,
      });
    } else if (kind === "text" || kind === "label") {
      const text = str(o.text) || str(o.label);
      if (text) elements.push({ kind: "text", text, fontSize: clampInt(o.fontSize, 8, 160, 28), ...pos });
    }
  }

  return {
    name: str(d.name) || undefined,
    venue: str(d.venue) || undefined,
    width: d.width != null ? clampInt(d.width, 400, 8000, 1400) : undefined,
    height: d.height != null ? clampInt(d.height, 400, 8000, 900) : undefined,
    tiers,
    elements,
  };
}

/* ───────────────────────────── Build a map from a spec ───────────────────────────── */

const SEAT_SP = 26;
const ROW_SP = 30;
const TABLE_GAP_X = 190;
const TABLE_GAP_Y = 160;

export function buildMapFromSpec(spec: MapSpec, baseName?: string): SeatMap {
  const map = createBlankMap(spec.name || baseName || "AI seat map");
  if (spec.venue) map.venueName = spec.venue;
  map.width = spec.width ?? 1400;
  map.height = spec.height ?? 900;

  const tiers: PriceCategory[] = (spec.tiers && spec.tiers.length ? spec.tiers : []).map((t, i) => ({
    id: uid("cat"),
    name: t.name,
    color: resolveColor(t.color, i),
    price: Math.max(0, Math.round(t.price)),
  }));
  if (tiers.length) map.categories = tiers;
  const tierId = (name?: string): string | null => {
    if (!name) return null;
    const found = tiers.find((t) => t.name.toLowerCase() === name.toLowerCase());
    // Unknown tier name → leave it unpriced (surfaced by the "no pricing tier" warning) rather
    // than silently assigning the first tier's price, which would mis-price a whole section.
    return found ? found.id : null;
  };

  const centerX = map.width / 2;
  let cursorY = 60;
  const els: SeatMapElement[] = [];

  // cursorY is the running "place the next auto-flowed element below here" line. Every element
  // (auto OR explicitly positioned) advances it past its own footprint, so a tall element with an
  // explicit y can't be overlapped by a later auto-flowed one.
  for (const s of spec.elements) {
    if (s.kind === "seats") {
      const el = createElement("seatRows", 0, 0) as SeatRowsElement;
      el.rows = s.rows;
      el.cols = s.cols;
      el.seatSpacing = SEAT_SP;
      el.rowSpacing = ROW_SP;
      el.seatRadius = 8;
      el.curve = typeof s.curve === "number" ? s.curve : s.curve ? 18 : 0;
      el.aisles = s.aisle ? [Math.ceil(s.cols / 2)] : [];
      el.rowStart = s.rowStart ?? 0;
      el.categoryId = tierId(s.tier);
      const w = (s.cols - 1) * SEAT_SP;
      el.x = s.x ?? Math.round(centerX - w / 2);
      el.y = s.y ?? cursorY;
      els.push(el);
      cursorY = Math.max(cursorY, el.y + s.rows * ROW_SP + 60);
    } else if (s.kind === "tables") {
      const total = s.count ?? (s.gridRows ?? 1) * (s.gridCols ?? 1);
      const cols = s.gridCols ?? Math.ceil(Math.sqrt(total));
      // Always fit every table: if an explicit gridRows is too small for `count`, grow it.
      const rows = Math.max(s.gridRows ?? 1, Math.ceil(total / cols));
      const gridW = (cols - 1) * TABLE_GAP_X;
      const startX = s.x ?? Math.round(centerX - gridW / 2);
      const startY = s.y ?? cursorY;
      let n = 1;
      for (let r = 0; r < rows && n <= total; r++) {
        for (let c = 0; c < cols && n <= total; c++) {
          const t = createElement("table", startX + c * TABLE_GAP_X, startY + r * TABLE_GAP_Y) as TableElement;
          t.seats = s.seats ?? 8;
          t.shape = s.shape ?? "round";
          if (t.shape === "rect") t.height = 60;
          t.label = `${s.labelPrefix ?? "T"}${n++}`;
          t.categoryId = tierId(s.tier);
          els.push(t);
        }
      }
      cursorY = Math.max(cursorY, startY + (rows - 1) * TABLE_GAP_Y + 130);
    } else if (s.kind === "zone") {
      const el = createElement("zone", 0, 0) as ZoneElement;
      el.width = s.width ?? 360;
      el.height = s.height ?? 220;
      el.shape = s.shape ?? "rect";
      el.capacity = s.capacity;
      el.categoryId = tierId(s.tier);
      if (s.label) el.label = s.label;
      el.x = s.x ?? Math.round(centerX - el.width / 2);
      el.y = s.y ?? cursorY;
      els.push(el);
      cursorY = Math.max(cursorY, el.y + el.height + 60);
    } else if (s.kind === "object") {
      const el = createElement("object", 0, 0) as ObjectElement;
      el.kind = s.object;
      el.width = s.width ?? (s.object === "stage" || s.object === "screen" ? 460 : 220);
      el.height = s.height ?? (s.object === "stage" || s.object === "screen" ? 90 : 120);
      el.shape = s.shape ?? "rect";
      el.label = s.label ?? objectKindLabel(s.object);
      el.x = s.x ?? Math.round(centerX - el.width / 2);
      el.y = s.y ?? cursorY;
      els.push(el);
      cursorY = Math.max(cursorY, el.y + el.height + 60);
    } else if (s.kind === "text") {
      const el = createElement("label", s.x ?? Math.round(centerX - 40), s.y ?? cursorY);
      if (el.type === "label") {
        el.text = s.text;
        el.fontSize = s.fontSize ?? 28;
      }
      els.push(el);
      cursorY = Math.max(cursorY, (s.y ?? cursorY) + (s.fontSize ?? 28) + 40);
    }
  }

  map.elements = els;
  map.height = Math.max(map.height, Math.round(cursorY + 60));
  return map;
}

/* ───────────────────────────── Describe an existing map ───────────────────────────── */

/** Compact natural-language + numbers brief of a map, for display and as AI edit context. */
export function describeSeatMap(map: SeatMap): string {
  const t = mapTotals(map);
  const lines: string[] = [];
  lines.push(`"${map.name || "Untitled"}"${map.venueName ? ` at ${map.venueName}` : ""} — ${map.width}×${map.height} floor.`);
  lines.push(`Capacity ${t.total} (${t.seated} seated, ${t.tableSeats} table seats, ${t.standing} standing) across ${t.elements} items.`);
  if (map.categories.length) {
    lines.push(
      "Tiers: " +
        map.categories
          .map((c) => {
            const cap = t.byCategory.find((b) => b.category.id === c.id)?.capacity ?? 0;
            return `${c.name} ($${c.price}, ${cap} seats)`;
          })
          .join(", ") +
        "."
    );
  }
  const counts: Record<string, number> = {};
  for (const el of map.elements) {
    const key =
      el.type === "object" ? objectKindLabel(el.kind) : el.type === "seatRows" ? "seat section" : el.type === "label" ? "text" : el.type;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  lines.push("Contains: " + (Object.entries(counts).map(([k, n]) => `${n} ${k}${n > 1 ? "s" : ""}`).join(", ") || "nothing yet") + ".");

  const detail = map.elements.slice(0, 24).map((el) => {
    const cat = el.categoryId ? map.categories.find((c) => c.id === el.categoryId)?.name : null;
    const tierTxt = cat ? ` [${cat}]` : "";
    if (el.type === "seatRows") return `• ${el.rows}×${el.cols} seats${tierTxt}, ${elementCapacity(el)} cap`;
    if (el.type === "table") return `• table ${el.label || ""} (${el.seats} seats)${tierTxt}`;
    if (el.type === "zone") return `• zone "${el.label || "GA"}" ${el.capacity} standing${tierTxt}`;
    if (el.type === "object") return `• ${el.label || objectKindLabel(el.kind)}`;
    return `• text "${el.text}"`;
  });
  if (detail.length) lines.push(detail.join("\n"));
  return lines.join("\n");
}

/* ───────────────────────────── Offline keyword generator ───────────────────────────── */

function firstNumberAfter(text: string, words: string[]): number | null {
  for (const w of words) {
    const re = new RegExp(`(\\d{1,5})\\s*${w}|${w}\\D{0,12}(\\d{1,5})`, "i");
    const m = text.match(re);
    if (m) {
      const n = Number(m[1] ?? m[2]);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

function titleFromPrompt(p: string): string {
  const clean = p.replace(/\s+/g, " ").trim();
  const short = clean.length > 42 ? clean.slice(0, 42).trim() + "…" : clean;
  return short ? short[0].toUpperCase() + short.slice(1) : "New seat map";
}

/**
 * No-AI fallback: read a few keywords and produce a believable starting map. Always returns
 * something usable so "describe with chat" works even with no key / in demo mode.
 */
export function generateLocalMap(prompt: string): SeatMap {
  const p = ` ${prompt.toLowerCase()} `;
  const name = titleFromPrompt(prompt);
  const has = (...ks: string[]) => ks.some((k) => p.includes(k));

  // Gala / banquet — round tables.
  if (has("gala", "banquet", "dinner", "wedding", "table")) {
    const tableCount = firstNumberAfter(p, ["table", "tables"]) ?? 18;
    const cols = Math.min(6, Math.ceil(Math.sqrt(tableCount)));
    const rows = Math.ceil(tableCount / cols);
    return buildMapFromSpec({
      name,
      tiers: [{ name: "Table seat", color: "gold", price: 120 }],
      elements: [
        { kind: "object", object: "stage", label: "Stage" },
        { kind: "object", object: "dancefloor", label: "Dance floor", width: 280, height: 180 },
        { kind: "tables", tier: "Table seat", count: tableCount, gridRows: rows, gridCols: cols, seats: 10, labelPrefix: "T" },
      ],
    });
  }

  // Club / GA night — standing zones.
  if (has("club", "nightclub", "rave", "ga", "general admission", "standing", "festival", " dj")) {
    const cap = firstNumberAfter(p, ["capacity", "people", "guests", "pax", "standing"]) ?? 400;
    return buildMapFromSpec({
      name,
      tiers: [{ name: "VIP", color: "gold", price: 60 }, { name: "General", color: "blue", price: 25 }],
      elements: [
        { kind: "object", object: "dj", label: "DJ booth", width: 320, height: 80 },
        { kind: "object", object: "dancefloor", label: "Dance floor", width: 440, height: 240 },
        { kind: "zone", tier: "General", label: "General Admission", capacity: Math.round(cap * 0.8) },
        { kind: "zone", tier: "VIP", label: "VIP", capacity: Math.max(20, Math.round(cap * 0.2)), width: 300, height: 150 },
      ],
    });
  }

  // Conference / classroom — plain block of seats.
  if (has("conference", "seminar", "classroom", "lecture", "meeting")) {
    const seats = firstNumberAfter(p, ["seat", "seats", "people", "capacity", "attendees"]) ?? 200;
    const cols = 20;
    const rows = Math.max(4, Math.ceil(seats / cols));
    return buildMapFromSpec({
      name,
      tiers: [{ name: "Admission", color: "blue", price: 50 }],
      elements: [
        { kind: "object", object: "stage", label: "Stage / Podium", width: 380, height: 80 },
        { kind: "seats", tier: "Admission", rows, cols, aisle: true },
      ],
    });
  }

  // Default → theatre / concert with tiers.
  const total = firstNumberAfter(p, ["seat", "seats", "capacity", "people"]) ?? 480;
  const per = 22;
  const tierRows = Math.max(2, Math.round(total / per / 4));
  return buildMapFromSpec({
    name,
    tiers: [
      { name: "VIP", color: "gold", price: 200 },
      { name: "Premium", color: "red", price: 140 },
      { name: "Standard", color: "blue", price: 90 },
      { name: "Balcony", color: "green", price: 60 },
    ],
    elements: [
      { kind: "object", object: "stage", label: "Stage" },
      { kind: "seats", tier: "VIP", rows: Math.max(2, tierRows - 1), cols: per - 4, curve: true, aisle: true, rowStart: 0 },
      { kind: "seats", tier: "Premium", rows: tierRows, cols: per, curve: true, aisle: true, rowStart: tierRows - 1 },
      { kind: "seats", tier: "Standard", rows: tierRows + 1, cols: per, curve: true, aisle: true, rowStart: 2 * tierRows - 1 },
      { kind: "seats", tier: "Balcony", rows: tierRows, cols: per - 2, curve: true, aisle: true, rowStart: 3 * tierRows },
    ],
  });
}
