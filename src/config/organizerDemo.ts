/**
 * Organizer vendor area: demo (client-only) vs real API.
 * Default is demo — no backend required. Set VITE_USE_ORGANIZER_API=true to call the server.
 */
export const USE_ORGANIZER_API = import.meta.env.VITE_USE_ORGANIZER_API === 'true';

export const isOrganizerDemoMode = () => !USE_ORGANIZER_API;

/**
 * Single sign-in credential for the gated panel.
 * Per-deployment override (e.g. a different staging/prod domain) via env:
 *   VITE_ORG_LOGIN_EMAIL=...  VITE_ORG_LOGIN_PASSWORD=...
 *
 * SECURITY: this is a CLIENT-SIDE demo gate — the password is bundled into the
 * frontend and is therefore NOT a real secret. Before production, switch the
 * login page to the real backend (`POST /auth/login`) and seed real accounts.
 */
export const ORGANIZER_DEMO_EMAIL = (import.meta.env.VITE_ORG_LOGIN_EMAIL ?? 'eliomerhej1@hotmail.com')
  .trim()
  .toLowerCase();
/** @deprecated legacy demo address — still accepted in demo mode */
export const ORGANIZER_DEMO_EMAIL_LEGACY = 'demo@tazaker.local';
export const ORGANIZER_DEMO_PASSWORD = import.meta.env.VITE_ORG_LOGIN_PASSWORD ?? '2NN8722ER7';

/** Route that hosts the organizer sign-in page. */
export const ORGANIZER_AUTH_PATH = '/organizer/auth';

/** Where the panel lands after a successful sign-in (the "control room"). */
export const ORGANIZER_HOME_PATH = '/vendor/dashboard';

export function isDemoOrganizerEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return e === ORGANIZER_DEMO_EMAIL || e === ORGANIZER_DEMO_EMAIL_LEGACY;
}

/** True only when the supplied credentials match the configured organizer login. */
export function verifyOrganizerCredentials(email: string, password: string): boolean {
  return isDemoOrganizerEmail(email) && password === ORGANIZER_DEMO_PASSWORD;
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
