import { API_BASE_URL } from '@/config/api';
import { isOrganizerDemoMode } from '@/config/organizerDemo';
import { demoOrganizerLogin, demoOrganizerSignup } from '@/services/organizerDemoBackend';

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

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `API Error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`API Request failed: ${endpoint}`, error);
    throw error;
  }
}

// Auth token management
export const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

export const setAuthToken = (token: string): void => {
  localStorage.setItem('authToken', token);
};

export const removeAuthToken = (): void => {
  localStorage.removeItem('authToken');
};

// Organizer token management
export const getOrganizerToken = (): string | null => {
  return localStorage.getItem('organizerToken');
};

export const setOrganizerToken = (token: string): void => {
  localStorage.setItem('organizerToken', token);
};

export const removeOrganizerToken = (): void => {
  localStorage.removeItem('organizerToken');
};

// Auth API: signup creates account in DB; login only succeeds if account exists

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
  if (isOrganizerDemoMode()) return demoOrganizerSignup(payload);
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
  if (isOrganizerDemoMode()) return demoOrganizerLogin(payload);
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    data: { email: payload.email, password: payload.password },
  });
}
