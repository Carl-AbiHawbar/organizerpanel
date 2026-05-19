/** All media lives in public/. DB stores only paths. Use this when no image path is set. */
export const DEFAULT_EVENT_IMAGE = "/media/images/events/placeholder.svg";

const LEGACY_FRONTEND_HOSTS = new Set(["dev007io.tazaker.co"]);

/**
 * Keeps current deployments resilient when DB rows still contain old absolute URLs or pre-migration paths.
 * This is intentionally conservative: known legacy prefixes only.
 */
export function normalizeMediaPath(path: string | null | undefined): string {
  if (!path || !path.trim()) return "";
  let value = path.trim();

  if (/^https?:\/\//i.test(value)) {
    try {
      const u = new URL(value);
      if (LEGACY_FRONTEND_HOSTS.has(u.hostname)) {
        value = `${u.pathname}${u.search}${u.hash}`;
      } else {
        return value;
      }
    } catch {
      return value;
    }
  }

  if (value.startsWith("/artist-listV2/")) {
    return `/media/artists/list/${value.slice("/artist-listV2/".length)}`;
  }
  if (value.startsWith("/Hero-Banners-all/")) {
    return `/media/hero-banners/${value.slice("/Hero-Banners-all/".length)}`;
  }
  if (value.startsWith("/explore-drop-down/")) {
    return `/media/navigation/explore-dropdown/${value.slice("/explore-drop-down/".length)}`;
  }
  if (value.startsWith("/images/events/")) {
    return `/media/images/events/${value.slice("/images/events/".length)}`;
  }

  return value;
}

export function getEventImage(path: string | null | undefined): string {
  const normalized = normalizeMediaPath(path);
  return normalized || DEFAULT_EVENT_IMAGE;
}
