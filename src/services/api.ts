import { API_BASE_URL } from '@/config/api';
import {
  isOrganizerDemoMode,
  isOrganizerDemoSessionToken,
  isOrganizerDemoSessionActive,
  isDemoOrganizerEmail,
} from '@/config/organizerDemo';
import { demoOrganizerLogin, demoOrganizerSignup } from '@/services/organizerDemoBackend';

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

  try {
    const response = await fetch(url, config);
    const ct = response.headers.get("content-type") || "";

    if (!response.ok) {
      const errorData = ct.includes("application/json")
        ? await response.json().catch(() => ({}))
        : {};
      throw new Error(errorData.message || `API Error: ${response.status}`);
    }

    if (!ct.includes("application/json")) {
      const snippet = (await response.text()).slice(0, 80).replace(/\s+/g, " ");
      throw new Error(
        snippet.startsWith("<!") || snippet.startsWith("<html")
          ? "API returned HTML instead of JSON (check nginx has location /api/ ΓåÆ Node, see server/nginx-https.conf)."
          : `Expected JSON but got: ${ct || "unknown type"}`,
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    console.error(`API Request failed: ${endpoint}`, error);
    throw error;
  }
}

export const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

export const setAuthToken = (token: string): void => {
  localStorage.setItem('authToken', token);
};

export const removeAuthToken = (): void => {
  localStorage.removeItem('authToken');
};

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

export function getOrganizerSessionValid(): boolean {
  return !!getOrganizerToken() && !isSessionExpired();
}

export function clearOrganizerSession(): void {
  removeOrganizerToken();
  clearSessionExpiry();
  localStorage.removeItem('organizerEmail');
  localStorage.removeItem('organizerName');
  localStorage.removeItem('organizerPhone');
  localStorage.removeItem('organizerCountry');
}

export interface SignupPayload {
  email: string;
  password: string;
  phoneNumber?: string;
  country?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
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

/** Persist token + expiry together after login/signup (avoids race with session guards). */
export function establishOrganizerSession(response: AuthResponse): void {
  clearSessionExpiry();
  removeOrganizerToken();
  const token = response.token.trim();
  localStorage.setItem('organizerToken', token);
  const exp =
    isOrganizerDemoSessionToken(token)
      ? DEMO_SESSION_EXPIRES_AT
      : response.expiresAt || '';
  if (exp) setSessionExpiresAt(exp);
  if (response.email) localStorage.setItem('organizerEmail', response.email.trim().toLowerCase());
  if (response.displayName) localStorage.setItem('organizerName', response.displayName);
  window.dispatchEvent(new Event(ORGANIZER_SESSION_STARTED_EVENT));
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

export async function signupOrganizer(payload: SignupPayload): Promise<AuthResponse> {
  if (isOrganizerDemoMode() || isDemoOrganizerEmail(payload.email)) return demoOrganizerSignup(payload);
  return apiRequest<AuthResponse>('/auth/signup', {
    method: 'POST',
    data: {
      email: payload.email,
      password: payload.password,
      phoneNumber: payload.phoneNumber || undefined,
      country: payload.country || undefined,
    },
  });
}

export async function loginOrganizer(payload: LoginPayload): Promise<AuthResponse> {
  if (isOrganizerDemoMode() || isDemoOrganizerEmail(payload.email)) return demoOrganizerLogin(payload);
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    data: { email: payload.email, password: payload.password },
  });
}

export interface BuyerSignupPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  phoneCountry?: string;
}

export async function signupBuyer(payload: BuyerSignupPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/buyer/signup', {
    method: 'POST',
    data: {
      email: payload.email,
      password: payload.password,
      firstName: payload.firstName,
      lastName: payload.lastName,
      phone: payload.phone || undefined,
      phoneCountry: payload.phoneCountry || undefined,
    },
  });
}

export async function loginBuyer(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/buyer/login', {
    method: 'POST',
    data: { email: payload.email, password: payload.password },
  });
}

export const getBuyerToken = (): string | null => {
  return localStorage.getItem('buyerToken');
};

export const setBuyerToken = (token: string): void => {
  localStorage.setItem('buyerToken', token);
};

export const removeBuyerToken = (): void => {
  localStorage.removeItem('buyerToken');
};

export const BUYER_SESSION_EXPIRED_EVENT = 'tazaker-buyer-session-expired';
export const BUYER_SESSION_STARTED_EVENT = 'tazaker-buyer-session-started';

const BUYER_SESSION_EXPIRY_KEY = 'buyerSessionExpiresAt';

export function getBuyerSessionExpiresAt(): string | null {
  return localStorage.getItem(BUYER_SESSION_EXPIRY_KEY);
}

export function setBuyerSessionExpiresAt(isoString: string): void {
  localStorage.setItem(BUYER_SESSION_EXPIRY_KEY, isoString);
}

export function clearBuyerSessionExpiry(): void {
  localStorage.removeItem(BUYER_SESSION_EXPIRY_KEY);
}

export function isBuyerSessionExpired(): boolean {
  const expiresAt = getBuyerSessionExpiresAt();
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() <= Date.now();
}

export function getBuyerSessionValid(): boolean {
  return !!getBuyerToken() && !isBuyerSessionExpired();
}

export function clearBuyerSession(): void {
  removeBuyerToken();
  clearBuyerSessionExpiry();
  localStorage.removeItem('buyerEmail');
  localStorage.removeItem('buyerName');
  localStorage.removeItem('buyerFirstName');
  localStorage.removeItem('buyerLastName');
  localStorage.removeItem('buyerPhone');
  localStorage.removeItem('buyerCountry');
}
