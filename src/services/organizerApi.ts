import { API_BASE_URL } from '@/config/api';
import { useOrganizerDemoBackend } from '@/config/organizerDemo';
import { getOrganizerToken } from '@/services/api';
import * as organizerDemo from '@/services/organizerDemoBackend';

export type PermissionLevel = 'none' | 'view' | 'edit';

export interface OrganizerMeResponse {
  user: {
    id: string;
    email: string;
    displayName: string;
    isRoot: boolean;
    role: string;
    twoFactorEnabled: boolean;
  };
  org: { id: string; name: string };
  permissions: Record<string, PermissionLevel>;
}

async function organizerFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getOrganizerToken();
  if (!token) throw new Error('Not signed in');
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { message?: string }).message || res.statusText;
    const err = new Error(msg) as Error & { code?: string; status?: number };
    err.code = (data as { code?: string }).code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function fetchOrganizerMe(): Promise<OrganizerMeResponse> {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerMe();
  return organizerFetch('/organizer/me');
}

export function fetchOrganizerDashboard() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerDashboard();
  return organizerFetch<{
    grossRevenue: number;
    netRevenue: number;
    ticketsSold: number;
    checkins: number;
    salesToday: number;
    salesYesterday: number;
    salesTodayAmount: number;
    upcomingEvents: { id: string; title: string; date: string; ticketsSold: number; capacity: number }[];
    recentOrders: { id: string; buyer: string; event: string; amount: number; date: string }[];
  }>('/organizer/dashboard');
}

export function fetchOrganizerEvents() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerEvents();
  return organizerFetch<
    {
      id: string;
      title: string;
      pendingNote?: string;
      date: string;
      time: string;
      venue: string;
      city: string;
      status: string;
      rejectionNote?: string;
      ticketingMode: string;
      ticketsSold: number;
      capacity: number;
      grossRevenue: number;
      checkins: number;
      lastUpdated: string;
      wizard?: Record<string, unknown>;
    }[]
  >('/organizer/events');
}

export function fetchOrganizerEvent(id: string) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerEvent(id);
  return organizerFetch<{
    id: string;
    title: string;
    pendingNote?: string;
    date: string;
    time: string;
    venue: string;
    city: string;
    status: string;
    rejectionNote?: string;
    ticketingMode: string;
    ticketsSold?: number;
    capacity?: number;
    grossRevenue?: number;
    checkins?: number;
    lastUpdated?: string;
    wizard?: Record<string, unknown>;
  }>(`/organizer/events/${encodeURIComponent(id)}`);
}

export function createOrganizerEvent(body: { title?: string; wizard: Record<string, unknown> }) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoCreateOrganizerEvent(body);
  return organizerFetch<{ id: string }>('/organizer/events', { method: 'POST', body: JSON.stringify(body) });
}

export function updateOrganizerEvent(id: string, body: Record<string, unknown>) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoUpdateOrganizerEvent(id, body);
  return organizerFetch<{ ok: boolean }>(`/organizer/events/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function organizerEventsBulk(ids: string[], action: string) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoOrganizerEventsBulk(ids, action);
  return organizerFetch<{ results: { id: string; newId?: string; status?: string; error?: string }[] }>(
    '/organizer/events/bulk',
    { method: 'POST', body: JSON.stringify({ ids, action }) }
  );
}

export function organizerPublishFlow(id: string, action: string, extra?: Record<string, unknown>) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoOrganizerPublishFlow(id, action, extra);
  return organizerFetch<{ status: string }>(`/organizer/events/${encodeURIComponent(id)}/publish-flow`, {
    method: 'POST',
    body: JSON.stringify({ action, ...extra }),
  });
}

export function fetchOrganizerAudit(userId?: string) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerAudit(userId);
  const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  return organizerFetch<{ id: number; userId: string | null; action: string; detail: string | null; createdAt: string }[]>(
    `/organizer/audit${q}`
  );
}

export function fetchOrganizerTeam() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerTeam();
  return organizerFetch<
    { id: string; email: string; displayName: string; isRoot: boolean; role: string; permissions: Record<string, PermissionLevel> }[]
  >('/organizer/team');
}

export function createOrganizerTeamMember(body: {
  email: string;
  password: string;
  displayName?: string;
  permissions: Record<string, PermissionLevel>;
}) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoCreateOrganizerTeamMember(body);
  return organizerFetch<{ id: string }>('/organizer/team', { method: 'POST', body: JSON.stringify(body) });
}

export function patchOrganizerTeamMember(userId: string, permissions: Record<string, PermissionLevel>) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoPatchOrganizerTeamMember(userId, permissions);
  return organizerFetch<{ ok: boolean }>(`/organizer/team/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ permissions }),
  });
}

export function fetchOrganizerWallet() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerWallet();
  return organizerFetch<{ balance: number; balanceCents: number }>('/organizer/finance/wallet');
}

export function fetchOrganizerOrders(eventId?: string) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerOrders(eventId);
  const q = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
  return organizerFetch<
    { id: string; buyerName: string; email?: string; amount: number; eventId: string; status: string; date: string }[]
  >(`/organizer/orders${q}`);
}

export function fetchOrganizerVenues() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoFetchOrganizerVenues();
  return organizerFetch<{ id: string; name: string; address?: string; city?: string; lat?: number; lng?: number }[]>(
    '/organizer/venues'
  );
}

export function createOrganizerVenue(body: { name: string; address?: string; city?: string; lat?: number; lng?: number }) {
  if (useOrganizerDemoBackend()) return organizerDemo.demoCreateOrganizerVenue(body);
  return organizerFetch<{ id: string }>('/organizer/venues', { method: 'POST', body: JSON.stringify(body) });
}

export function logoutOrganizerSession() {
  if (useOrganizerDemoBackend()) return organizerDemo.demoLogoutOrganizerSession();
  return organizerFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}
