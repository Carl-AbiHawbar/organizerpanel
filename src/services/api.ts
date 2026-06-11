import { API_BASE_URL } from '@/config/api';
import {
  isOrganizerDemoMode,
  isOrganizerDemoSessionToken,
  isOrganizerDemoSessionActive,
  ORGANIZER_DEMO_SESSION_TOKEN,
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

/* ---------------- No-login auto session ---------------- */

let inflightAuto: Promise<boolean> | null = null;

/**
 * No-login panel: make sure a usable organizer session exists.
 * - Demo mode (VITE_USE_ORGANIZER_API unset): seeds the demo token.
 * - Real mode: POST /auth/auto issues a session for the default root organizer.
 * Returns true when a session is available.
 */
export function ensureOrganizerSession(force = false): Promise<boolean> {
  if (isOrganizerDemoMode()) {
    if (!getOrganizerToken()) setOrganizerToken(ORGANIZER_DEMO_SESSION_TOKEN);
    return Promise.resolve(true);
  }
  if (!force) {
    const token = getOrganizerToken();
    if (token && !isOrganizerDemoSessionToken(token) && !isSessionExpired()) {
      return Promise.resolve(true);
    }
  }
  if (!inflightAuto) {
    inflightAuto = (async () => {
      try {
        const stale = getOrganizerToken();
        if (stale && isOrganizerDemoSessionToken(stale)) clearOrganizerSession();
        const resp = await apiRequest<AuthResponse>('/auth/auto', { method: 'POST' });
        establishOrganizerSession(resp);
        return true;
      } catch (e) {
        console.error('Organizer auto-login failed:', e);
        return false;
      } finally {
        inflightAuto = null;
      }
    })();
  }
  return inflightAuto;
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
