/**
 * Organizer vendor area: demo (client-only) vs real API.
 * Default is demo — no backend required. Set VITE_USE_ORGANIZER_API=true to call the server.
 */
export const USE_ORGANIZER_API = import.meta.env.VITE_USE_ORGANIZER_API === 'true';

export const isOrganizerDemoMode = () => !USE_ORGANIZER_API;

export const ORGANIZER_DEMO_EMAIL = 'demo@tazaker.com';
/** @deprecated Use {@link ORGANIZER_DEMO_EMAIL} — still accepted in demo mode */
export const ORGANIZER_DEMO_EMAIL_LEGACY = 'demo@tazaker.local';
export const ORGANIZER_DEMO_PASSWORD = 'demo123';

/**
 * External sign-in page (the public Tazaker site, a separate origin). When the
 * panel has no session it sends the browser here; after signing in, that page
 * redirects back to the panel with the session token (see `lib/organizerAuth`).
 *
 * Override per deployment with `VITE_ORGANIZER_AUTH_URL` (the domain WILL change).
 */
export const ORGANIZER_AUTH_URL =
  import.meta.env.VITE_ORGANIZER_AUTH_URL ?? 'https://stage009.tazaker.co/organizer/auth';

/** Where the panel lands after a session is established (the "control room"). */
export const ORGANIZER_HOME_PATH = '/vendor/dashboard';

export function isDemoOrganizerEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return e === ORGANIZER_DEMO_EMAIL || e === ORGANIZER_DEMO_EMAIL_LEGACY;
}

/** Session token stored in localStorage when using demo auth (not a JWT). */
export const ORGANIZER_DEMO_SESSION_TOKEN = 'tazaker-org-demo-session';

export function isOrganizerDemoSessionToken(token: string | null): boolean {
  return (token ?? '').trim() === ORGANIZER_DEMO_SESSION_TOKEN;
}

/** True when organizer area should use client demo data (env or active demo token). */
export function isOrganizerDemoSessionActive(): boolean {
  if (isOrganizerDemoMode()) return true;
  if (typeof localStorage === 'undefined') return false;
  return isOrganizerDemoSessionToken(localStorage.getItem('organizerToken'));
}

/** Demo API when env is demo-only OR the stored session is the demo token. */
export function shouldUseDemoBackend(token?: string | null): boolean {
  if (!USE_ORGANIZER_API) return true;
  if (token !== undefined) return isOrganizerDemoSessionToken(token);
  if (typeof localStorage === 'undefined') return false;
  return isOrganizerDemoSessionToken(localStorage.getItem('organizerToken'));
}
