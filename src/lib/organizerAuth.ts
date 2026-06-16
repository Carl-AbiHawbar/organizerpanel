import {
  establishOrganizerSession,
  getOrganizerToken,
  type AuthResponse,
} from "@/services/api";
import { ORGANIZER_AUTH_URL, ORGANIZER_HOME_PATH } from "@/config/organizerDemo";

/**
 * Cross-origin sign-in handoff.
 *
 * The panel (e.g. organizer.tazaker.co) and the sign-in page (the public Tazaker
 * site) live on DIFFERENT origins, so they can't share localStorage. The flow is:
 *
 *   1. No session  → `redirectToOrganizerAuth()` sends the browser to
 *      `ORGANIZER_AUTH_URL?redirect=<panel return url>`.
 *   2. The sign-in page authenticates, then redirects back to that return url
 *      with the session token appended, e.g. `<return>#token=<JWT>&expiresAt=<ISO>`.
 *   3. `consumeSessionFromUrl()` (run on boot) reads the token, stores the
 *      session, and cleans the address bar.
 *
 * A short-lived guard prevents an endless redirect loop if the handoff is ever
 * misconfigured (token never comes back).
 */

const REDIRECT_GUARD_KEY = "tazaker-org-auth-redirect-at";
const REDIRECT_GUARD_WINDOW_MS = 20_000;
const TOKEN_KEYS = ["token", "access_token", "organizerToken", "t"];
const EXPIRY_KEYS = ["expiresAt", "expires_at", "exp"];
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readParam(params: URLSearchParams, keys: string[]): string | null {
  for (const k of keys) {
    const v = params.get(k);
    if (v) return v;
  }
  return null;
}

/** Pull `exp` out of a JWT payload (best effort) so sessions don't look expired. */
function decodeJwtExpiry(token: string): string | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const json = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json) as { exp?: number };
    if (typeof payload.exp === "number") return new Date(payload.exp * 1000).toISOString();
  } catch {
    /* not a JWT we can read — fall through */
  }
  return null;
}

function normalizeExpiry(raw: string | null, token: string): string {
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) {
      const ms = n < 1e12 ? n * 1000 : n; // unix seconds vs ms
      return new Date(ms).toISOString();
    }
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return decodeJwtExpiry(token) ?? new Date(Date.now() + DEFAULT_TTL_MS).toISOString();
}

/** Remove handoff params from the address bar without reloading the page. */
function cleanUrl(): void {
  try {
    const url = new URL(window.location.href);
    for (const k of [...TOKEN_KEYS, ...EXPIRY_KEYS, "email"]) url.searchParams.delete(k);
    url.hash = "";
    window.history.replaceState({}, document.title, url.pathname + url.search);
  } catch {
    /* ignore */
  }
}

export function clearRedirectGuard(): void {
  try {
    sessionStorage.removeItem(REDIRECT_GUARD_KEY);
  } catch {
    /* ignore */
  }
}

function recentlyRedirected(): boolean {
  try {
    const last = Number(sessionStorage.getItem(REDIRECT_GUARD_KEY) || 0);
    return Date.now() - last < REDIRECT_GUARD_WINDOW_MS;
  } catch {
    return false;
  }
}

/** Build the external sign-in URL, asking it to return to `returnTo` afterwards. */
export function buildOrganizerAuthUrl(returnTo?: string): string {
  const back =
    returnTo ||
    (typeof window !== "undefined"
      ? `${window.location.origin}${ORGANIZER_HOME_PATH}`
      : ORGANIZER_HOME_PATH);
  try {
    const url = new URL(ORGANIZER_AUTH_URL);
    url.searchParams.set("redirect", back);
    return url.toString();
  } catch {
    return ORGANIZER_AUTH_URL;
  }
}

/**
 * If the sign-in page handed back a session in the URL (hash preferred, query
 * accepted), adopt it and clean the address bar. Returns true when a session
 * was established.
 */
export function consumeSessionFromUrl(): boolean {
  if (typeof window === "undefined") return false;
  const hashParams = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
  const queryParams = new URLSearchParams(window.location.search);

  const token = readParam(hashParams, TOKEN_KEYS) ?? readParam(queryParams, TOKEN_KEYS);
  if (!token) return false;

  const expiresAt = normalizeExpiry(
    readParam(hashParams, EXPIRY_KEYS) ?? readParam(queryParams, EXPIRY_KEYS),
    token
  );
  const email = hashParams.get("email") ?? queryParams.get("email") ?? "";

  const session: AuthResponse = { token, email, expiresAt };
  establishOrganizerSession(session);
  clearRedirectGuard();
  cleanUrl();
  return true;
}

/**
 * Send the browser to the external sign-in page. Guarded against redirect loops:
 * returns false (does nothing) if we already bounced within the guard window or
 * a session already exists.
 */
export function redirectToOrganizerAuth(returnTo?: string): boolean {
  if (typeof window === "undefined") return false;
  if (getOrganizerToken()) return false;
  if (recentlyRedirected()) return false;

  try {
    sessionStorage.setItem(REDIRECT_GUARD_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
  window.location.replace(buildOrganizerAuthUrl(returnTo));
  return true;
}
