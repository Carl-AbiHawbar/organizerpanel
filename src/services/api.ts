import { API_BASE_URL } from '@/config/api';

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
          ? "API returned HTML instead of JSON (check nginx has location /api/ → Node, see server/nginx-https.conf)."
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
  return localStorage.getItem('organizerToken');
};

export const setOrganizerToken = (token: string): void => {
  localStorage.setItem('organizerToken', token);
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
  firstName: string;
  lastName: string;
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
}

const SESSION_EXPIRY_KEY = 'organizerSessionExpiresAt';

export function getSessionExpiresAt(): string | null {
  return localStorage.getItem(SESSION_EXPIRY_KEY);
}

export function setSessionExpiresAt(isoString: string): void {
  localStorage.setItem(SESSION_EXPIRY_KEY, isoString);
}

export function clearSessionExpiry(): void {
  localStorage.removeItem(SESSION_EXPIRY_KEY);
}

export function isSessionExpired(): boolean {
  const expiresAt = getSessionExpiresAt();
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() <= Date.now();
}

export async function signupOrganizer(payload: SignupPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/signup', {
    method: 'POST',
    data: {
      email: payload.email,
      password: payload.password,
      firstName: payload.firstName,
      lastName: payload.lastName,
      phoneNumber: payload.phoneNumber || undefined,
      country: payload.country || undefined,
    },
  });
}

export async function loginOrganizer(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    data: { email: payload.email, password: payload.password },
  });
}
