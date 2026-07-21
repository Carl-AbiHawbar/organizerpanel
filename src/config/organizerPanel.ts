/**
 * Cross-origin handoff to the organizer PANEL (a separate app on its own origin,
 * e.g. organizer.tazaker.co / dev007io.tazaker.co).
 *
 * The panel sends the browser here with `?redirect=<panel return url>`. After a
 * successful ORGANIZER sign-in, `/organizer/auth` bounces the browser back to
 * that URL with the session in the hash (`#token=...&expiresAt=...&email=...`),
 * which the panel adopts on boot (`consumeSessionFromUrl`). This is the ONLY
 * thing that should consume an organizer login — buyers are a separate account
 * system (`/user/auth`, `buyerToken`) and are never touched by this flow.
 *
 * Redirecting to an external origin is an open-redirect risk, so the target is
 * allowlisted: every Tazaker app lives under *.tazaker.co, and localhost is
 * allowed for dev. Add more exact origins via `VITE_ORGANIZER_PANEL_ORIGINS`
 * (comma-separated, e.g. "https://panel.example.com").
 */

const EXTRA_ORIGINS = ((import.meta.env.VITE_ORGANIZER_PANEL_ORIGINS as string | undefined) ?? "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

function isLocalhostHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
}

export function isAllowedPanelOrigin(origin: string): boolean {
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return false;
  }
  if (EXTRA_ORIGINS.includes(`${u.protocol}//${u.host}`)) return true;
  if (isLocalhostHost(u.hostname)) return true; // any port/proto on localhost (dev)
  if (u.protocol !== "https:") return false; // non-localhost must be https
  return u.hostname === "tazaker.co" || u.hostname.endsWith(".tazaker.co");
}

/** Validate a raw `redirect` param and return a safe ABSOLUTE panel URL, or null. */
export function resolvePanelHandoffUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    /* fall back to the raw value */
  }
  let u: URL;
  try {
    u = new URL(decoded); // must be absolute (cross-origin panel URL)
  } catch {
    return null;
  }
  if (!isAllowedPanelOrigin(u.origin)) return null;
  return u.toString();
}

/** Append the session to a panel URL's hash for the boot-time handoff. */
export function buildPanelHandoffUrl(
  panelUrl: string,
  session: { token: string; expiresAt: string; email?: string | null },
): string {
  const u = new URL(panelUrl);
  const p = new URLSearchParams();
  p.set("token", session.token);
  p.set("expiresAt", session.expiresAt);
  if (session.email) p.set("email", session.email);
  u.hash = p.toString();
  return u.toString();
}

/** sessionStorage key used to carry the panel redirect across an OAuth round-trip. */
export const PANEL_REDIRECT_SS_KEY = "tz-organizer-panel-redirect";

/** localStorage key: the last panel origin we were handed (used as the default
 *  destination when an organizer signs in WITHOUT an explicit `?redirect=`). */
const PANEL_ORIGIN_LS_KEY = "tz-organizer-panel-origin";

/**
 * Default organizer panel (control room) URL — where a plain `/organizer/auth`
 * sign-in (e.g. from the "Login as organizer" button, no `?redirect=`) should
 * land. `/organizer/auth` is organizer-only, so it ALWAYS hands off to the panel
 * rather than logging in on this public site. Override per deployment with
 * `VITE_ORGANIZER_PANEL_URL` (the panel domain WILL change).
 */
const CONFIGURED_PANEL_URL = (
  (import.meta.env.VITE_ORGANIZER_PANEL_URL as string | undefined) ?? "https://organizer.tazaker.co"
)
  .trim()
  .replace(/\/$/, "");

/** T03/T04: the organizer product (org-panel) home — organizer onboarding/login/admin lives THERE,
 *  not on this buyer site. Used to send any organizer-facing CTA off to the panel. */
export function getOrganizerPanelUrl(): string {
  return CONFIGURED_PANEL_URL;
}

/** Remember the panel origin we were just handed, so a later plain login finds it. */
export function rememberPanelOrigin(panelUrl: string | null | undefined): void {
  if (!panelUrl) return;
  try {
    const origin = new URL(panelUrl).origin;
    if (isAllowedPanelOrigin(origin)) localStorage.setItem(PANEL_ORIGIN_LS_KEY, origin);
  } catch {
    /* ignore */
  }
}

/**
 * Destination for an organizer sign-in that arrived WITHOUT a `?redirect=`:
 * the last panel origin we saw on this browser, else the configured/default
 * panel URL. Returns null only if neither resolves to an allowed origin.
 */
export function defaultPanelHandoffUrl(): string | null {
  try {
    const saved = localStorage.getItem(PANEL_ORIGIN_LS_KEY);
    if (saved && isAllowedPanelOrigin(saved)) return saved;
  } catch {
    /* ignore */
  }
  return resolvePanelHandoffUrl(CONFIGURED_PANEL_URL);
}
