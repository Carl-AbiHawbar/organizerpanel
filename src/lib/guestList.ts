/**
 * Smart guestlist parser — turns messy, free-form guest input into a clean
 * { name, type } table without any paid API or subscription.
 *
 * It runs entirely in the browser (guest names never leave the device) and is
 * the "smart system" the organizer panel uses to reorganize unstructured lists
 * pasted, typed, or imported from Excel/CSV. When no type is specified it
 * defaults to "normal", exactly as an organizer would expect.
 *
 * The single public entry point is `parseGuestList(raw)`. It is intentionally a
 * pure function so a hosted LLM could later be slotted in front of it (same
 * input/output shape) without touching the callers.
 */

export interface GuestEntry {
  name: string;
  email?: string;
  /** Canonical type key, lowercase (e.g. "vip", "normal", or a custom label). */
  type?: string;
}

/** Built-in types we recognize, with the aliases people actually type. */
const TYPE_ALIASES: Record<string, string> = {
  // normal / general admission
  normal: "normal",
  reg: "normal",
  regular: "normal",
  standard: "normal",
  std: "normal",
  general: "normal",
  ga: "normal",
  basic: "normal",
  // vip tiers
  vip: "vip",
  vvip: "vvip",
  platinum: "vvip",
  gold: "vip",
  // working roles
  staff: "staff",
  crew: "staff",
  team: "staff",
  security: "staff",
  press: "press",
  media: "press",
  photographer: "press",
  artist: "artist",
  performer: "artist",
  dj: "artist",
  speaker: "speaker",
  host: "host",
  sponsor: "sponsor",
  // free / list roles
  guest: "guest",
  comp: "comp",
  complimentary: "comp",
  free: "comp",
  invite: "guest",
  invited: "guest",
  table: "table",
  booth: "table",
  backstage: "backstage",
};

/** Order matters: longer aliases first so "vvip" wins over "vip" in scans. */
const ALIAS_KEYS = Object.keys(TYPE_ALIASES).sort((a, b) => b.length - a.length);

export const DEFAULT_GUEST_TYPE = "normal";

/** Suggestions offered in the type dropdown (canonical, de-duped, default first). */
export const GUEST_TYPE_SUGGESTIONS = Array.from(
  new Set([DEFAULT_GUEST_TYPE, ...Object.values(TYPE_ALIASES)])
);

/** Map any raw token to a canonical type key, or null if it isn't a known type. */
function aliasToType(raw: string): string | null {
  const key = raw.trim().toLowerCase().replace(/[._]/g, "");
  return TYPE_ALIASES[key] ?? null;
}

/** Normalize any user-entered type into a stored value (known → canonical, else cleaned custom). */
export function normalizeGuestType(raw: string | undefined | null): string {
  if (!raw) return DEFAULT_GUEST_TYPE;
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_GUEST_TYPE;
  return aliasToType(trimmed) ?? trimmed.toLowerCase();
}

/** Human label for a stored type ("vip" → "VIP", "backstage" → "Backstage"). */
export function guestTypeLabel(type: string | undefined | null): string {
  const t = (type || DEFAULT_GUEST_TYPE).trim();
  if (!t) return "Normal";
  if (t === "vip" || t === "vvip" || t === "ga" || t === "dj") return t.toUpperCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Tailwind classes for a type badge — VIP/VVIP read as "premium", roles get their own hue. */
export function guestTypeBadgeClass(type: string | undefined | null): string {
  switch ((type || DEFAULT_GUEST_TYPE).toLowerCase()) {
    case "vvip":
      return "bg-amber-400/15 text-amber-300 border-amber-400/30";
    case "vip":
      return "bg-amber-500/10 text-amber-400 border-amber-500/25";
    case "staff":
      return "bg-sky-500/10 text-sky-300 border-sky-500/25";
    case "press":
      return "bg-violet-500/10 text-violet-300 border-violet-500/25";
    case "artist":
    case "speaker":
      return "bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/25";
    case "comp":
      return "bg-emerald-500/10 text-emerald-300 border-emerald-500/25";
    case "sponsor":
    case "host":
      return "bg-rose-500/10 text-rose-300 border-rose-500/25";
    case "table":
    case "backstage":
      return "bg-cyan-500/10 text-cyan-300 border-cyan-500/25";
    case "normal":
    default:
      return "bg-[#F6F6D6]/8 text-[#C9C9A4] border-[#F6F6D6]/15";
  }
}

const EMAIL_RE = /[^\s,;|<>()]+@[^\s,;|<>()]+\.[^\s,;|<>()]+/;
/** Strong column separators: commas/semicolons/tabs/pipes. */
const COLUMN_SPLIT_RE = /[,;\t|]+/;
/** Separators that are *always* structured columns (Excel/exports), never a name list. */
const HARD_COLUMN_RE = /[\t|]/;
/** Header-row cell labels we skip on import ("Name, Email, Type"). */
const HEADER_CELL_RE =
  /^(no\.?|#|name|full ?name|guest|guest ?name|first ?name|last ?name|e-?mail|email|type|category|tier|role|phone|mobile|number|notes?)$/i;
/** Type written after a separator: "Sara - vip", "Sara: vip", "Sara = vip", "Sara / vip". */
const TRAILING_SEP_RE = /\s*[-–—:=/]\s*([A-Za-z][A-Za-z._\s]*)$/;
/** Type in brackets at the end: "Sara (VIP)" or "Sara [staff]". */
const TRAILING_BRACKET_RE = /[([{]\s*([A-Za-z][A-Za-z._\s]*?)\s*[)\]}]\s*$/;

/** Pull a trailing type off a single name token. Hyphen only counts for *known* types. */
function extractType(token: string): { name: string; type: string | null } {
  const name = token.trim();
  if (!name) return { name: "", type: null };

  // 1) Brackets — always treated as a type (custom allowed): "Lara (backstage)".
  const bracket = name.match(TRAILING_BRACKET_RE);
  if (bracket) {
    const inner = bracket[1].trim();
    const candidate = aliasToType(inner) ?? inner.toLowerCase();
    return { name: name.slice(0, bracket.index).trim(), type: candidate };
  }

  // 2) Separator + word. For "-" / "–" / "—" we only split when the trailing word
  //    is a *known* type, so hyphenated names ("Anne-Marie", "Al-Sayed") survive.
  const sep = name.match(TRAILING_SEP_RE);
  if (sep) {
    const inner = sep[1].trim();
    const known = aliasToType(inner);
    const isHyphen = /[-–—]/.test(name.slice(sep.index, (sep.index ?? 0) + 2));
    if (known || !isHyphen) {
      // ":" / "=" / "/" allow custom types; "-" requires a recognized one.
      return { name: name.slice(0, sep.index).trim(), type: known ?? inner.toLowerCase() };
    }
  }

  // 3) Bare trailing known type with just a space: "Sara VIP", "Joe staff".
  const words = name.split(/\s+/);
  if (words.length >= 2) {
    const last = aliasToType(words[words.length - 1]);
    if (last) return { name: words.slice(0, -1).join(" ").trim(), type: last };
  }

  return { name, type: null };
}

/** Does a token clearly carry its own embedded type? Used to detect many-per-line lists. */
function hasEmbeddedType(token: string): boolean {
  const t = token.trim();
  if (!t) return false;
  if (TRAILING_BRACKET_RE.test(t)) return true;
  const m = t.match(/[-–—:=/]\s*([A-Za-z][A-Za-z._]*)$/);
  return !!(m && aliasToType(m[1]));
}

/** Is this whole line a section header like "VIP:", "— VIP —", "## Staff"? */
function sectionType(line: string): string | null {
  const cleaned = line.replace(/^[#\-–—*\s]+|[:\-–—*\s]+$/g, "").trim();
  if (!cleaned || cleaned.includes("@")) return null;
  // A header is short and is (or maps to) a known type.
  if (cleaned.split(/\s+/).length > 2) return null;
  return aliasToType(cleaned);
}

/** Interpret one set of fields as a single guest's columns: name + optional email/type. */
function guestFromFields(fields: string[], fallbackType: string | null): GuestEntry | null {
  const parts = fields.map((f) => f.trim()).filter(Boolean);
  if (!parts.length) return null;

  let email: string | undefined;
  let type: string | null = null;
  const rest: string[] = [];

  for (const p of parts) {
    const mail = p.match(EMAIL_RE);
    if (mail && p.replace(EMAIL_RE, "").replace(/[<>]/g, "").trim() === "") {
      email = mail[0];
      continue;
    }
    if (!type && aliasToType(p)) {
      type = aliasToType(p);
      continue;
    }
    rest.push(p);
  }

  // First leftover field is the name; mine a trailing type from it if we still need one.
  let name = rest.shift() ?? "";
  const mined = extractType(name);
  name = mined.name;
  if (!type && mined.type) type = mined.type;
  // A leftover column AFTER an email is the type ("name, email, type"). With no email
  // we can't tell a second name from a type ("Doe, Jane"), so we keep it in the name.
  if (rest.length) {
    if (!type && email) type = normalizeGuestType(rest[0]);
    else name = [name, ...rest].join(" ").trim();
  }
  // Name might still contain an inline email ("Sara <s@x.com>").
  if (!email) {
    const mail = name.match(EMAIL_RE);
    if (mail) {
      email = mail[0];
      name = name.replace(EMAIL_RE, "").replace(/[<>]/g, "").trim();
    }
  }
  if (!name) return null;
  return { name, email, type: type || fallbackType || DEFAULT_GUEST_TYPE };
}

/** Lowercased identity for dedupe — same person if name (and email, if present) match. */
export function guestKey(g: GuestEntry): string {
  return `${g.name.trim().toLowerCase()}|${(g.email || "").trim().toLowerCase()}`;
}

/**
 * Parse any blob of guest text into structured entries.
 * Handles: one-per-line, "name,email", "name,email,type", "Name - vip",
 * "Name (VIP)", "Name: staff", many-per-line ("ely-normal pamela-vip"),
 * comma-separated name lists, and "VIP:" section headers. Unknown/empty type
 * becomes "normal". Order is preserved; duplicates within the input are merged.
 */
export function parseGuestList(raw: string): GuestEntry[] {
  if (!raw || !raw.trim()) return [];
  const out: GuestEntry[] = [];
  const seen = new Set<string>();
  let currentSection: string | null = null;

  const push = (g: GuestEntry | null) => {
    if (!g || !g.name) return;
    const entry: GuestEntry = {
      name: g.name.trim(),
      email: g.email?.trim() || undefined,
      type: normalizeGuestType(g.type),
    };
    if (HEADER_CELL_RE.test(entry.name) && !entry.email) return; // stray header label
    const key = guestKey(entry);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(entry);
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    // Section header → applies its type to following lines.
    const header = sectionType(line);
    if (header && !COLUMN_SPLIT_RE.test(line.replace(/[:\-–—]/g, ""))) {
      currentSection = header;
      continue;
    }

    const columns = line.split(COLUMN_SPLIT_RE).map((c) => c.trim()).filter(Boolean);

    // Skip a spreadsheet/CSV header row ("Name, Email, Type").
    if (columns.length > 1 && columns.every((c) => HEADER_CELL_RE.test(c))) continue;

    if (columns.length > 1) {
      const hardColumns = HARD_COLUMN_RE.test(line);
      const anyEmail = columns.some((c) => EMAIL_RE.test(c));
      const anyEmbedded = columns.some(hasEmbeddedType);
      const allBareNames = !anyEmail && !columns.some((c) => aliasToType(c));
      // Tabs/pipes are structured columns → one guest (Excel exports). Commas/semicolons
      // are ambiguous: "ely-normal, pamela-vip" or "ely, pamela, joe" are separate guests.
      if (!hardColumns && (anyEmbedded || (allBareNames && columns.length >= 3))) {
        for (const c of columns) push(guestFromFields([c], currentSection));
      } else {
        // Columns of a single guest: name + email + optional type.
        push(guestFromFields(columns, currentSection));
      }
      continue;
    }

    // Single field. Handle the space-separated many-per-line case the user described
    // ("ely-normal pamela-vip") only when *every* token carries its own type — that
    // keeps ordinary first/last names ("John Smith") as one guest.
    const spaceTokens = line.split(/\s+/).filter(Boolean);
    if (spaceTokens.length >= 2 && spaceTokens.every(hasEmbeddedType)) {
      for (const tok of spaceTokens) push(guestFromFields([tok], currentSection));
      continue;
    }

    push(guestFromFields([line], currentSection));
  }

  return out;
}

/** A short, human summary of a parse result for previews ("12 guests · 3 VIP, 9 normal"). */
export function summarizeGuestTypes(guests: GuestEntry[]): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const g of guests) {
    const t = normalizeGuestType(g.type);
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Merge freshly parsed guests into an existing list, skipping anyone already there.
 * Returns the additions plus how many duplicates were dropped.
 */
export function dedupeAgainst(
  existing: GuestEntry[],
  incoming: GuestEntry[]
): { added: GuestEntry[]; duplicates: number } {
  const seen = new Set(existing.map(guestKey));
  const added: GuestEntry[] = [];
  let duplicates = 0;
  for (const g of incoming) {
    const key = guestKey(g);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    added.push(g);
  }
  return { added, duplicates };
}
