/**
 * One-time backfill for Q401 (roadmap.tazaker.co questionnaire, seospeed category, 2026-07-21):
 * writes `<name>-800w.webp` / `<name>-400w.webp` next to every existing file in uploads/ that
 * doesn't already have them, so pre-existing organizer uploads get the same responsive-width
 * siblings that saveUploadedImage() in server/src/organizerRoutes.js now generates for every
 * NEW upload. Safe to re-run (skips files whose variants already exist) and never touches or
 * deletes an original file — only adds new sibling files alongside it.
 *
 * Run once: node scripts/backfill-upload-variants.mjs
 */
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');
const RESPONSIVE_WIDTHS = [800, 400];
// Same convention as saveUploadedImage: skip anything that's already a variant or an animated gif.
const VARIANT_RE = /-(?:800|400)w\.webp$/i;

async function main() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    console.log('No uploads/ dir yet, nothing to backfill.');
    return;
  }
  const files = fs.readdirSync(UPLOADS_DIR).filter((f) => {
    if (VARIANT_RE.test(f)) return false;
    const ext = path.extname(f).toLowerCase();
    return ['.png', '.jpg', '.jpeg', '.webp'].includes(ext); // gif left alone, matches upload pipeline
  });
  let written = 0;
  let skipped = 0;
  for (const file of files) {
    const ext = path.extname(file);
    const base = file.slice(0, -ext.length);
    const srcPath = path.join(UPLOADS_DIR, file);
    for (const w of RESPONSIVE_WIDTHS) {
      const outPath = path.join(UPLOADS_DIR, `${base}-${w}w.webp`);
      if (fs.existsSync(outPath)) {
        skipped++;
        continue;
      }
      try {
        const buf = await sharp(srcPath).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
        fs.writeFileSync(outPath, buf);
        written++;
        console.log(`wrote ${base}-${w}w.webp`);
      } catch (e) {
        console.error(`FAILED ${file} @ ${w}w:`, e.message);
      }
    }
  }
  console.log(`Done. ${written} variant(s) written, ${skipped} already existed.`);
}

main();
