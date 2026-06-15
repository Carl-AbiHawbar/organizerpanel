import { API_BASE_URL } from '@/config/api';
import {
  isOrganizerDemoSessionToken,
  isOrganizerDemoSessionActive,
} from '@/config/organizerDemo';

const DEMO_SESSION_EXPIRES_AT = '2099-12-31T23:59:59.000Z';

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  data?: unknown;
  headers?: Record<string, string>;
  token?: string;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = 'GET', data, headers = {}, token } = options;

  const config: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  };

  if (data && method !== 'GET') {
    config.body = JSON.stringify(data);
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, config);
  const ct = response.headers.get('content-type') || '';

  if (!response.ok) {
    const errorData = ct.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {};
    throw new Error((errorData as { message?: string }).message || `API Error: ${response.status}`);
  }

  if (!ct.includes('application/json')) {
    const snippet = (await response.text()).slice(0, 80).replace(/\s+/g, ' ');
    throw new Error(
      snippet.startsWith('<!') || snippet.startsWith('<html')
        ? 'API returned HTML instead of JSON (check nginx has location /api/ → Node).'
        : `Expected JSON but got: ${ct || 'unknown type'}`
    );
  }

  return (await response.json()) as T;
}

/* ---------------- Organizer token + session storage ---------------- */

export const getOrganizerToken = (): string | null => {
  const t = localStorage.getItem('organizerToken');
  return t?.trim() || null;
};

export const setOrganizerToken = (token: string): void => {
  const normalized = token.trim();
  localStorage.setItem('organizerToken', normalized);
  if (isOrganizerDemoSessionToken(normalized)) {
    setSessionExpiresAt(DEMO_SESSION_EXPIRES_AT);
  }
};

export const removeOrganizerToken = (): void => {
  localStorage.removeItem('organizerToken');
};

export const ORGANIZER_SESSION_EXPIRED_EVENT = 'tazaker-organizer-session-expired';
export const ORGANIZER_SESSION_STARTED_EVENT = 'tazaker-organizer-session-started';

export function clearOrganizerSession(): void {
  removeOrganizerToken();
  clearSessionExpiry();
  localStorage.removeItem('organizerEmail');
  localStorage.removeItem('organizerName');
}

export interface AuthResponse {
  token: string;
  email: string;
  expiresAt: string;
  userId?: string;
  orgId?: string;
  displayName?: string;
  isRoot?: boolean;
  existingAccount?: boolean;
}

const SESSION_EXPIRY_KEY = 'organizerSessionExpiresAt';

export function getSessionExpiresAt(): string | null {
  return localStorage.getItem(SESSION_EXPIRY_KEY);
}

export function setSessionExpiresAt(isoString: string): void {
  if (!isoString || isoString === 'undefined') return;
  localStorage.setItem(SESSION_EXPIRY_KEY, isoString);
}

export function clearSessionExpiry(): void {
  localStorage.removeItem(SESSION_EXPIRY_KEY);
}

export function isSessionExpired(): boolean {
  if (isOrganizerDemoSessionActive()) return false;
  const token = getOrganizerToken();
  if (!token) return false;
  const expiresAt = getSessionExpiresAt();
  if (!expiresAt) return true;
  const ms = new Date(expiresAt).getTime();
  if (Number.isNaN(ms)) return true;
  return ms <= Date.now();
}

/** Persist token + expiry together after a session is granted. */
export function establishOrganizerSession(response: AuthResponse): void {
  clearSessionExpiry();
  removeOrganizerToken();
  const token = response.token.trim();
  localStorage.setItem('organizerToken', token);
  const exp = isOrganizerDemoSessionToken(token) ? DEMO_SESSION_EXPIRES_AT : response.expiresAt || '';
  if (exp) setSessionExpiresAt(exp);
  if (response.email) localStorage.setItem('organizerEmail', response.email.trim().toLowerCase());
  if (response.displayName) localStorage.setItem('organizerName', response.displayName);
  window.dispatchEvent(new Event(ORGANIZER_SESSION_STARTED_EVENT));
}

/* ---------------- Session presence (gated panel) ---------------- */

/**
 * Gated panel: a session only exists after the user signs in at the organizer
 * auth page. This intentionally NO LONGER auto-creates a session (no `/auth/auto`,
 * no silent demo seeding) — issuing a session is the login page's job.
 *
 * Kept async + `force` arg so existing callers (e.g. `organizerFetch`) need no
 * change. Resolves true only when a usable, unexpired token is already present.
 */
export function ensureOrganizerSession(_force = false): Promise<boolean> {
  const token = getOrganizerToken();
  if (!token) return Promise.resolve(false);
  if (isOrganizerDemoSessionToken(token)) return Promise.resolve(true);
  return Promise.resolve(!isSessionExpired());
}

/* ---------------- Credential auth (kept for completeness) ---------------- */

export interface LoginPayload {
  email: string;
  password: string;
}

export async function loginOrganizer(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    data: { email: payload.email, password: payload.password },
  });
}
