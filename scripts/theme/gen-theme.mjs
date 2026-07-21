// ─────────────────────────────────────────────────────────────────────────────
// gen-theme.mjs — builds the light-theme layer for org-panel.
//
// The app hardcodes ~76 hex colors across ~1665 Tailwind arbitrary classes
// (`bg-[#F6F6D6]`, `hover:text-[#E8E8C4]/40`, gradient stops, …) plus the default
// `black`/`white` palette. A runtime CSS-var flip alone can't touch those because
// the color is baked into the class name.
//
// Strategy: register every distinct hex as a theme-var-backed Tailwind color
// (`tzc-<hex>` -> `rgb(var(--tz-<hex>) / <alpha-value>)`). A codemod rewrites
// `X-[#hex]` -> `X-tzc-<hex>`, so opacity modifiers AND hover:/focus: variants
// keep working. `--tz-*` is defined twice: `:root` = the ORIGINAL hex (dark theme
// stays pixel-identical) and `html.light` = the mapped cream-palette value.
//
// This script scans src for every hex actually used, cross-checks it against the
// MAP below (warns on anything unmapped), then emits:
//   - src/styles/theme-vars.generated.css   (:root + html.light var blocks)
//   - scripts/theme/tzc-colors.generated.cjs (Tailwind colors object)
// Run: `node scripts/theme/gen-theme.mjs`  (idempotent)
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const SRC = join(ROOT, "src");

// ── The light-theme color map ────────────────────────────────────────────────
// key = normalized 6-digit lowercase dark hex; value = light-mode hex.
// Principle: dark theme = cream ink on black; light theme = dark ink on cream.
// So the ROLE inverts: cream inks -> dark inks, near-black surfaces -> cream
// surfaces, brand red / maroon / blush stay (they read on both), warm peach and
// chart accents deepen for contrast on cream, Google brand colors stay exact.
const MAP = {
  // ── Cream inks (bright→dim) → dark inks (dark→soft) — contrast ladder preserved
  f6f6d6: "171008", // primary ink / cream buttons -> warm near-black
  f8f1cc: "1c1610",
  f6efcb: "1c1610",
  f0e4dd: "241c14",
  ececc2: "262013",
  e9e9c4: "262013",
  e9e9c9: "262013",
  e8e8c4: "2a2416",
  e8e8c0: "2a2416",
  e6e2bd: "322c1a",
  e2e2b4: "322c1a", // amber.600 remap value
  dcdcb0: "34301e",
  d8d8b4: "3c3722",
  d9d9ac: "3c3722", // red.200 remap value
  c9c9a4: "46412a",
  c9c99b: "46412a", // red.300 remap value
  c8c8a0: "46412a",
  cfcf9e: "46412a", // emerald.500 remap value
  b9b98c: "555038", // red.400 remap value
  b5b592: "555038", // zinc.400 remap value
  a9a983: "5e5940",
  "9c9c78": "6b6549", // muted text
  "9a9a78": "6b6549", // zinc.500 remap value
  "7c7c5c": "837c5c",
  "7a7a5c": "837c5c",
  "7b7b60": "837c5c", // zinc.600 remap value
  "6f6f52": "918a68",
  "6e6e54": "928b69", // dim / placeholder
  "5a5a44": "a49c78",

  // ── Near-black surfaces → cream surfaces (darkest base → lighter cards)
  "000000": "f6f6d6", // base canvas (also default `black`)
  "050503": "f6f6d6",
  "080805": "f6f6d6",
  "0a0a06": "f4f4d2",
  "0b0a09": "f4f4d2",
  "0b0b07": "f4f4d2",
  "0e0e09": "f0f0d0",
  "11110a": "eeeece",
  "12120a": "eeeece",
  "13130d": "ececcb", // card surface
  "140e0b": "ececcb",
  "14140d": "ececcb",
  "161311": "e8e6c6",
  "1a1a12": "e6e4c2",
  "1a1a10": "e6e4c2",
  "1a1410": "e6e2c0",
  "1d1d14": "e2e0bc",
  "22221a": "dcdab6",
  "222219": "dcdab6",
  "23231a": "dcdab6",
  "26261a": "d6d4b0",
  "26261c": "d6d4b0", // amber.100 dark chip
  "2a2a1c": "d0cea8",
  "2a2a20": "d0cea8",
  "2e2e22": "cac8a0",
  "3a3a2c": "beba90",

  // ── Pure neutral grays → inverted light grays (Google button chrome etc.)
  "1a1a1a": "e6e6e6",
  "161616": "eaeaea",
  "232323": "dcdcdc",
  "2a2a2a": "d4d4d4",
  "474747": "b0b0b0",
  "828282": "8a8a8a",

  // ── Brand red / danger reds → keep (read on cream)
  aa2c1f: "aa2c1f",
  "791f16": "791f16",
  "7a201a": "7a201a",
  "9e2618": "9e2618",
  "4a120e": "4a120e",
  "2a0806": "2a0806",
  e04a2f: "e04a2f",

  // ── Maroon / blush inks → keep (foreground on red/maroon, and on cream)
  "3a0d0a": "3a0d0a",
  e5d4cc: "e5d4cc",

  // ── Warm peach / tan accents (E2C7AF family) → deepen terracotta for cream
  e5b8a0: "8a5a38",
  ffc58f: "b5713a",
  d98a4e: "9a5a28",
  e5907f: "b8493c",
  e7857b: "b8493c",

  // ── Chart / status accents → deepen so they read on cream
  f5aa14: "b8770a",
  facc15: "a67e08",
  "52b6e8": "2a7fb0",
  "6e9e6e": "3e7a3e",
  "63df64": "2f9a38",
  "16553c": "16553c",

  // ── Google brand — MUST stay exact
  "4285f4": "4285f4",
  "34a853": "34a853",
  ea4335: "ea4335",
  fbbc05: "fbbc05",

  // ── White ink/highlight on dark → dark ink/inset on cream (also default `white`)
  ffffff: "171008",

  // ── ThemeToggle control — intentionally FIXED (identity) in both themes so the
  // iOS-style switch looks the same regardless of theme (see ThemeToggle.tsx).
  "34c759": "34c759", // green "on" track
  "1c1c17": "1c1c17", // dark "off" track
  b8770a: "b8770a", // sun glyph
};

// Hexes that ONLY appear via the tailwind.config remap / default palette / inline
// styles (not as `-[#hex]` classes) but still need a var defined so their refs
// resolve. (The scanner catches class-based ones; these are the extras.)
const EXTRA_VARS = [
  "000000", "ffffff", // default black / white
  "26261c", "e2e2b4", "e8e8c0", "d9d9ac", "c9c99b", "b9b98c",
  "b5b592", "9a9a78", "7b7b60", "e9e9c9", "cfcf9e", "d8d8b4",
  "1a1410", "14140d", "0a0a06", // seatmap canvas + login inline styles
];

// ── helpers ──────────────────────────────────────────────────────────────────
const norm = (h) => {
  h = h.replace(/^#/, "").toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return h;
};
const toChannels = (h) => {
  const n = norm(h);
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)).join(" ");
};

// ── walk src for every `<letter>-[#hex]` class token ──────────────────────────
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, acc);
    else if (/\.(tsx?|jsx?)$/.test(name)) acc.push(p);
  }
  return acc;
}

const files = walk(SRC);
const used = new Set(EXTRA_VARS.map(norm));
const CLASS_HEX = /[a-z]-\[#([0-9a-fA-F]{3,6})\]/g;
for (const f of files) {
  const txt = readFileSync(f, "utf8");
  for (const m of txt.matchAll(CLASS_HEX)) used.add(norm(m[1]));
}

// ── validate against MAP ──────────────────────────────────────────────────────
const unmapped = [...used].filter((h) => !(h in MAP));
if (unmapped.length) {
  console.warn("WARN hexes used but NOT in MAP (defaulting to identity — no flip):");
  console.warn("  " + unmapped.join(", "));
  for (const h of unmapped) MAP[h] = h; // safe default: identity
}

const all = [...new Set([...used, ...Object.keys(MAP).map(norm)])].sort();

// ── emit theme-vars.generated.css ─────────────────────────────────────────────
const rootLines = all.map((h) => `  --tz-${h}: ${toChannels(h)};`);
const lightLines = all
  .filter((h) => norm(MAP[h]) !== h) // only vars that actually change
  .map((h) => `  --tz-${h}: ${toChannels(MAP[h])};`);

const css = `/* AUTO-GENERATED by scripts/theme/gen-theme.mjs — do not edit by hand.
 * --tz-<hex> channel triplets. :root = dark (original hex, theme unchanged);
 * html.light = mapped cream-palette light theme. */
:root {
${rootLines.join("\n")}
}

html.light {
${lightLines.join("\n")}
}
`;
writeFileSync(join(SRC, "styles", "theme-vars.generated.css"), css);

// ── emit tzc-colors.generated.ts (Tailwind colors object) ─────────────────────
const colorEntries = all
  .map((h) => `  "tzc-${h}": "rgb(var(--tz-${h}) / <alpha-value>)",`)
  .join("\n");
const ts = `// AUTO-GENERATED by scripts/theme/gen-theme.mjs — do not edit by hand.
// Theme-var-backed Tailwind colors; see tailwind.config.ts + theme-vars.generated.css.
export default {
${colorEntries}
} as const;
`;
writeFileSync(join(HERE, "tzc-colors.generated.ts"), ts);

console.log(
  `OK ${all.length} theme colors (${lightLines.length} flip in light) across ${files.length} files scanned`
);
