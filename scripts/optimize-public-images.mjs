/**
 * Writes `.webp` next to selected PNG/JPEG files under `public/`.
 * Run after adding large raster assets: `npm run optimize:media`
 */
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const hero = [1, 2, 3, 4, 5].map((n) =>
  path.join(root, "public", "media", "hero-banners", `hero-banner-${n}.png`)
);
const featured = ["KeineMusic01.jpg", "anyma01.jpg", "hugelThug01.jpg", "peggyGou01.jpg", "tiesto01.jpg"].map((f) =>
  path.join(root, "public", "media", "marketing", "featured-artists", f)
);
const brandFooter = path.join(
  root,
  "public",
  "media",
  "brand",
  "footer-emblem",
  "TAZAKER_Logo-03-emblem-red-widgetBlurred.png"
);

const inputs = [...hero, ...featured, brandFooter];

async function main() {
  for (const abs of inputs) {
    const buf = await readFile(abs);
    const webpPath = abs.replace(/\.(png|jpe?g)$/i, ".webp");
    await sharp(buf).webp({ quality: 82, effort: 4, smartSubsample: true }).toFile(webpPath);
    const inKb = (buf.length / 1024).toFixed(1);
    const { stat } = await import("node:fs/promises");
    const outStat = await stat(webpPath);
    const outKb = (outStat.size / 1024).toFixed(1);
    console.log(`${path.relative(root, abs)} → ${path.relative(root, webpPath)} (${inKb} KiB → ${outKb} KiB)`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
