/**
 * Organizer vendor area: demo (client-only) vs real API.
 * Default is demo — no backend required. Set VITE_USE_ORGANIZER_API=true to call the server.
 */
export const USE_ORGANIZER_API = import.meta.env.VITE_USE_ORGANIZER_API === 'true';

export const isOrganizerDemoMode = () => !USE_ORGANIZER_API;

export const ORGANIZER_DEMO_EMAIL = 'demo@tazaker.local';
export const ORGANIZER_DEMO_PASSWORD = 'demo123';

/** Session token stored in localStorage when using demo auth (not a JWT). */
export const ORGANIZER_DEMO_SESSION_TOKEN = 'tazaker-org-demo-session';

export function isOrganizerDemoSessionToken(token: string | null): boolean {
  return token === ORGANIZER_DEMO_SESSION_TOKEN;
}
