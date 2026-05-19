import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Encode each path segment so `&`, spaces, parens, etc. work in `<img src>` / `<video src>`.
 * Query (`?v=…`) and hash are left on the URL unchanged (not encoded into the filename).
 * Skips full `http(s)://` URLs.
 */
/**
 * Older DB rows used `/artist-listV2/filename.webp` (files next to the SPA). Current assets live under
 * `public/media/artists/list/`. Without this, `/artist-listV2/*` hits SPA `try_files` → HTML → broken `<img>`.
 */
export function normalizeArtistImagePath(path: string): string {
  if (!path?.trim()) return path;
  let u = path.trim();
  if (/^https?:\/\//i.test(u)) {
    try {
      const parsed = new URL(u);
      if (parsed.hostname === "dev007io.tazaker.co") {
        u = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      } else {
        return u;
      }
    } catch {
      return u;
    }
  }
  if (u.startsWith("/artist-listV2/")) {
    return `/media/artists/list/${u.slice("/artist-listV2/".length)}`;
  }
  return u;
}

export function encodeMediaPath(path: string): string {
  if (!path || /^https?:\/\//i.test(path)) return path;
  const q = path.indexOf("?");
  const h = path.indexOf("#");
  let cut = path.length;
  if (q >= 0) cut = Math.min(cut, q);
  if (h >= 0) cut = Math.min(cut, h);
  const pathname = path.slice(0, cut);
  const rest = path.slice(cut);
  const encoded =
    pathname.split("/").map((segment) => (segment ? encodeURIComponent(segment) : "")).join("/") || "/";
  return encoded + rest;
}
