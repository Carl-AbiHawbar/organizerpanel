#!/usr/bin/env node
/**
 * Converts raster images in public/media/artists/list to WebP (quality 82), deletes sources,
 * then updates server/src/seed.js image_url paths (.png/.jpg/.jpeg/.avif -> .webp).
 *
 * Run from repo root: node scripts/convert-artist-list-to-webp.mjs
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ARTIST_DIR = path.join(ROOT, "public", "media", "artists", "list");
const SEED_PATH = path.join(ROOT, "server", "src", "seed.js");

const RASTER_EXT = new Set([".png", ".jpg", ".jpeg", ".avif"]);

function convertFile(inPath) {
  const ext = path.extname(inPath).toLowerCase();
  if (!RASTER_EXT.has(ext)) return false;
  const dir = path.dirname(inPath);
  let base = path.basename(inPath, ext);
  // e.g. jomnterry.png.jpeg → basename jomnterry.png → strip trailing .png/.jpeg
  if (/\.(png|jpe?g)$/i.test(base)) {
    base = base.replace(/\.(png|jpe?g)$/i, "");
  }
  const outPath = path.join(dir, `${base}.webp`);
  try {
    execFileSync("convert", [inPath, "-quality", "82", "-define", "webp:method=6", outPath], {
      stdio: "inherit",
    });
    const inStat = fs.statSync(inPath);
    const outStat = fs.statSync(outPath);
    if (outStat.size < 100) {
      fs.unlinkSync(outPath);
      throw new Error(`Output too small: ${outPath}`);
    }
    fs.unlinkSync(inPath);
    console.log(`OK ${path.relative(ROOT, inPath)} (${inStat.size} -> ${outStat.size} bytes)`);
    return true;
  } catch (e) {
    console.error(`FAIL ${inPath}:`, e.message);
    return false;
  }
}

function walk(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const all = walk(ARTIST_DIR);
const rasters = all.filter((p) => RASTER_EXT.has(path.extname(p).toLowerCase()));

console.log(`Found ${rasters.length} raster files to convert in public/media/artists/list`);
for (const p of rasters) {
  convertFile(p);
}

let seed = fs.readFileSync(SEED_PATH, "utf8");
const before = seed;
seed = seed.replace(
  /(\$\{ARTISTS_LIST\}\/.+?)\.(png|jpg|jpeg|avif)(\?[^`]*)?/g,
  (_, base, _ext, query = "") => `${base}.webp${query}`
);
if (seed === before) {
  console.warn("Warning: seed.js had no matching image_url patterns to update.");
} else {
  fs.writeFileSync(SEED_PATH, seed);
  console.log("Updated server/src/seed.js image_url extensions -> .webp");
}
