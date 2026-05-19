/** Same path with `.webp` instead of `.png` / `.jpg` / `.jpeg` (query/hash preserved). */
export function toWebpUrl(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return null;
  if (!/\.(png|jpe?g)(\?|#|$)/i.test(u)) return null;
  return u.replace(/\.(png|jpe?g)(\?|#|$)/i, ".webp$2");
}

/**
 * Paths where we actually ship a `.webp` next to the raster (`npm run optimize:media`).
 * Do NOT use `<picture><source type="image/webp">` elsewhere: if the `.webp` 404s, browsers
 * typically show a broken image and do not fall back to the `<img>` — artist gallery assets
 * are often `.jpg` only.
 */
const WEBP_VARIANT_PATH_PREFIXES = [
  "/media/hero-banners/",
  "/media/marketing/featured-artists/",
  "/media/brand/footer-emblem/",
] as const;

/** WebP URL for `<picture>` only when a matching file exists under `public/`. */
export function toWebpCandidateUrl(url: string): string | null {
  const webp = toWebpUrl(url);
  if (!webp) return null;
  const pathOnly = url.trim().split(/[?#]/)[0];
  if (!WEBP_VARIANT_PATH_PREFIXES.some((prefix) => pathOnly.startsWith(prefix))) {
    return null;
  }
  return webp;
}
