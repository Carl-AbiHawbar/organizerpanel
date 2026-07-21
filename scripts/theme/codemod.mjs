// ─────────────────────────────────────────────────────────────────────────────
// codemod.mjs — rewrites Tailwind arbitrary hex color classes to the theme-var-
// backed `tzc-<hex>` colors registered in tailwind.config.
//
//   bg-[#F6F6D6]              -> bg-tzc-f6f6d6
//   hover:text-[#E8E8C4]/40   -> hover:text-tzc-e8e8c4/40      (variant + opacity kept)
//   from-[#AA2C1F]/[0.06]     -> from-tzc-aa2c1f/[0.06]
//
// Only matches a hex that directly follows `<letter>-[#` (i.e. a real utility like
// bg-/text-/border-/from-/…). Hexes INSIDE arbitrary gradient/mask values
// (`bg-[radial-gradient(...,#7A201A...)]`, `[mask-image:...#000...]`) are preceded
// by `,`/`(` and are intentionally left alone.
// Run AFTER gen-theme.mjs. Idempotent (already-converted `-tzc-` isn't re-matched).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(resolve(HERE, "..", ".."), "src");

const norm = (h) => {
  h = h.toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return h;
};

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(tsx?|jsx?)$/.test(name)) acc.push(p);
  }
  return acc;
}

const RE = /([a-z])-\[#([0-9a-fA-F]{3,6})\]/g;
let totalFiles = 0;
let totalSubs = 0;
for (const f of walk(SRC)) {
  const txt = readFileSync(f, "utf8");
  let n = 0;
  const out = txt.replace(RE, (_m, lead, hex) => {
    n++;
    return `${lead}-tzc-${norm(hex)}`;
  });
  if (n > 0) {
    writeFileSync(f, out);
    totalFiles++;
    totalSubs += n;
  }
}
console.log(`OK codemod: ${totalSubs} class rewrites across ${totalFiles} files`);
