import { API_BASE_URL } from '@/config/api';
import { shouldUseDemoBackend } from '@/config/organizerDemo';
import { ensureOrganizerSession, getOrganizerToken } from '@/services/api';
/**
 * Demo backend is only reachable in demo mode (env or demo token), so load it on
 * demand — keeps the 600-line demo dataset out of the real-API bundle. import()
 * memoizes its module promise, so repeat calls cost nothing.
 */
const loadDemoBackend = () => import('@/services/organizerDemoBackend');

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
  org: { id: string; name: string; logoUrl: string | null; publicProfileUrl: string | null };
  permissions: Record<string, PermissionLevel>;
}

async function organizerFetch<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  let token = getOrganizerToken();
  if (!token) {
    await ensureOrganizerSession();
    token = getOrganizerToken();
    if (!token) throw new Error('Not signed in');
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  if (res.status === 401 && !retried) {
    // Session revoked/expired server-side — re-establish (no-login panel) and retry once.
    const ok = await ensureOrganizerSession(true);
    if (ok) return organizerFetch<T>(path, init, true);
  }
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

/* ================= Me / dashboard ================= */

export function fetchOrganizerMe(): Promise<OrganizerMeResponse> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerMe());
  return organizerFetch('/organizer/me');
}

export interface DashboardResponse {
  grossRevenue: number;
  netRevenue: number;
  ticketsSold: number;
  checkins: number;
  salesToday: number;
  salesYesterday: number;
  salesTodayAmount: number;
  pendingRefunds?: number;
  upcomingEvents: { id: string; title: string; date: string; ticketsSold: number; capacity: number }[];
  recentOrders: { id: string; buyer: string; event: string; amount: number; date: string }[];
}

export function fetchOrganizerDashboard(): Promise<DashboardResponse> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerDashboard()) as Promise<DashboardResponse>;
  return organizerFetch<DashboardResponse>('/organizer/dashboard');
}

/* ================= Events ================= */

export interface OrganizerEventRow {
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
  tags?: string[];
  ticketsSold: number;
  capacity: number;
  grossRevenue: number;
  netRevenue?: number;
  checkins: number;
  lastUpdated: string;
  publicUrl?: string;
  wizard?: Record<string, unknown>;
}

export interface EventTicketTypeStat {
  id: string;
  name: string;
  price: number;
  capacity: number;
  visibility: string;
  sold: number;
  holds: number;
}

export function fetchOrganizerEvents(): Promise<OrganizerEventRow[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerEvents()) as Promise<OrganizerEventRow[]>;
  return organizerFetch<OrganizerEventRow[]>('/organizer/events');
}

export function fetchOrganizerEvent(id: string): Promise<OrganizerEventRow & { ticketTypes?: EventTicketTypeStat[] }> {
  if (shouldUseDemoBackend()) {
    return loadDemoBackend().then((demo) => demo.demoFetchOrganizerEvent(id)) as Promise<OrganizerEventRow & { ticketTypes?: EventTicketTypeStat[] }>;
  }
  return organizerFetch(`/organizer/events/${encodeURIComponent(id)}`);
}

export function createOrganizerEvent(body: { title?: string; wizard: Record<string, unknown> }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoCreateOrganizerEvent(body));
  return organizerFetch<{ id: string }>('/organizer/events', { method: 'POST', body: JSON.stringify(body) });
}

export function updateOrganizerEvent(id: string, body: Record<string, unknown>) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoUpdateOrganizerEvent(id, body));
  return organizerFetch<{ ok: boolean }>(`/organizer/events/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function deleteOrganizerEvent(id: string, force = false) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoDeleteOrganizerEvent(id, force)) as Promise<{ ok: boolean }>;
  return organizerFetch<{ ok: boolean }>(
    `/organizer/events/${encodeURIComponent(id)}${force ? '?force=1' : ''}`,
    { method: 'DELETE' }
  );
}

export function organizerEventsBulk(ids: string[], action: string) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoOrganizerEventsBulk(ids, action));
  return organizerFetch<{ results: { id: string; newId?: string; status?: string; error?: string }[] }>(
    '/organizer/events/bulk',
    { method: 'POST', body: JSON.stringify({ ids, action }) }
  );
}

export function organizerPublishFlow(id: string, action: string, extra?: Record<string, unknown>) {
  if (shouldUseDemoBackend()) {
    return loadDemoBackend().then((demo) => demo.demoOrganizerPublishFlow(id, action, extra)) as Promise<{ status: string; publicUrl?: string }>;
  }
  return organizerFetch<{ status: string; publicUrl?: string }>(
    `/organizer/events/${encodeURIComponent(id)}/publish-flow`,
    { method: 'POST', body: JSON.stringify({ action, ...extra }) }
  );
}

/* ================= Media uploads ================= */

export async function uploadMedia(file: File): Promise<{ url: string; path: string }> {
  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
  return organizerFetch<{ url: string; path: string }>('/organizer/uploads', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataBase64 }),
  });
}

/* ================= Orders & refunds ================= */

export interface OrganizerOrder {
  id: string;
  eventId: string;
  eventTitle: string;
  buyerName: string;
  email?: string;
  phone?: string;
  amount: number;
  subtotal: number;
  fees: number;
  currency: string;
  status: string;
  ticketCode?: string;
  quantity: number;
  ticketType: string;
  zone: string;
  items: { id?: string; name: string; quantity: number; price: number; seat?: string }[];
  date: string;
}

export function fetchOrganizerOrders(eventId?: string): Promise<OrganizerOrder[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerOrders(eventId)) as Promise<OrganizerOrder[]>;
  const q = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
  return organizerFetch<OrganizerOrder[]>(`/organizer/orders${q}`);
}

export interface RefundRequest {
  id: string;
  orderId: string;
  eventId: string;
  eventTitle: string;
  buyerName: string;
  buyerEmail?: string;
  amount: number;
  currency?: string;
  quantity?: number;
  ticketType?: string;
  ticketCode?: string;
  orderStatus?: string;
  orderDate?: string;
  reason: string;
  status: string;
  createdAt: string;
  decidedAt?: string | null;
  decidedBy?: string | null;
}

export function fetchRefundRequests(): Promise<RefundRequest[]> {
  if (shouldUseDemoBackend()) {
    return loadDemoBackend().then((demo) => demo.demoFetchRefundRequests()) as Promise<RefundRequest[]>;
  }
  return organizerFetch<RefundRequest[]>('/organizer/refunds');
}

export function decideRefund(id: string, action: 'approve' | 'deny') {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoDecideRefund(id, action));
  return organizerFetch<{ ok: boolean; status: string }>(`/organizer/refunds/${encodeURIComponent(id)}/decision`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

/* ================= Attendees & check-in ================= */

export interface OrganizerAttendee {
  id: string;
  orderId: string;
  name: string;
  email: string;
  phone: string;
  eventId: string;
  eventTitle: string;
  ticketType: string;
  quantity: number;
  ticketCode?: string;
  checkedIn: boolean;
  checkInTime: string | null;
}

export function fetchOrganizerAttendees(eventId?: string): Promise<OrganizerAttendee[]> {
  const q = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
  return organizerFetch<OrganizerAttendee[]>(`/organizer/attendees${q}`);
}

export function setAttendeeCheckin(orderId: string, checked: boolean) {
  return organizerFetch<{ ok: boolean; checkedIn: boolean; duplicate?: boolean }>(
    `/organizer/attendees/${encodeURIComponent(orderId)}/checkin`,
    { method: 'POST', body: JSON.stringify({ checked }) }
  );
}

export interface CheckinResult {
  ok: boolean;
  duplicate: boolean;
  order: { id: string; buyerName: string; eventTitle: string; ticketType: string; quantity: number; status: string };
}

export function checkinByCode(code: string, scannerId?: string): Promise<CheckinResult> {
  return organizerFetch<CheckinResult>('/organizer/checkin', {
    method: 'POST',
    body: JSON.stringify({ code, scannerId }),
  });
}

export interface RecentCheckin {
  id: string;
  orderId: string;
  eventId: string;
  eventTitle: string;
  buyerName: string;
  qty: number;
  source: string;
  time: string;
}

export function fetchRecentCheckins(): Promise<RecentCheckin[]> {
  return organizerFetch<RecentCheckin[]>('/organizer/checkin/recent');
}

export interface ScannerAccount {
  id: string;
  name: string;
  eventId?: string;
  event: string;
  tag: string;
  status: string;
  scans: number;
  lastActive: string | null;
}

export function fetchScanners(): Promise<ScannerAccount[]> {
  return organizerFetch<ScannerAccount[]>('/organizer/checkin/scanners');
}

export function createScanner(body: { name: string; eventId?: string; tag?: string }) {
  return organizerFetch<{ id: string }>('/organizer/checkin/scanners', { method: 'POST', body: JSON.stringify(body) });
}

export function deleteScanner(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/checkin/scanners/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* ================= PR ================= */

export interface PrAccount {
  id: string;
  name: string;
  email: string;
  activeLinks: number;
  ticketsAllocated: number;
  ticketsSold: number;
  commissionOwed: number;
  topEvent: string;
  status: string;
  tags: string[];
}

export function fetchPrAccounts(): Promise<PrAccount[]> {
  return organizerFetch<PrAccount[]>('/organizer/pr');
}

export function createPrAccount(body: { name: string; email?: string; tags?: string[] }) {
  return organizerFetch<{ id: string }>('/organizer/pr', { method: 'POST', body: JSON.stringify(body) });
}

export function patchPrAccount(id: string, body: { status?: string; tags?: string[] }) {
  return organizerFetch<{ ok: boolean }>(`/organizer/pr/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deletePrAccount(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/pr/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export interface PrLink {
  id: string;
  code: string;
  name: string;
  accountName?: string;
  eventId?: string;
  eventTitle?: string;
  commission: number;
  quota: number;
  sold: number;
  expiry: string;
  active: boolean;
  tags: string[];
  url?: string;
}

export function fetchPrLinks(eventId?: string): Promise<PrLink[]> {
  const q = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
  return organizerFetch<PrLink[]>(`/organizer/pr/links${q}`);
}

export function createPrLink(body: {
  name: string;
  eventId?: string;
  prAccountId?: string;
  commission?: number;
  quota?: number;
  expiry?: string;
  tags?: string[];
}) {
  return organizerFetch<{ id: string; code: string }>('/organizer/pr/links', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function patchPrLink(id: string, body: { active?: boolean; tags?: string[] }) {
  return organizerFetch<{ ok: boolean }>(`/organizer/pr/links/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deletePrLink(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/pr/links/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ================= PR inventory allocations ================= */

export interface PrAllocation {
  id: string;
  accountId: string;
  accountName: string;
  linkId?: string;
  linkCode?: string;
  eventId: string;
  eventTitle: string;
  eventStatus?: string;
  ticketingMode: 'normal' | 'seat-map';
  ticketTypeId: string;
  ticketTypeName: string;
  unitPrice: number;
  qty: number;
  sold: number;
  remaining: number;
  commission: number;
  value: number;
  soldValue: number;
  commissionOwed: number;
  seats: string[];
  status: 'active' | 'closed';
  createdAt: string;
}

export function fetchPrAllocations(filter?: { accountId?: string; eventId?: string }): Promise<PrAllocation[]> {
  const params = new URLSearchParams();
  if (filter?.accountId) params.set('accountId', filter.accountId);
  if (filter?.eventId) params.set('eventId', filter.eventId);
  const q = params.toString();
  return organizerFetch<PrAllocation[]>(`/organizer/pr/allocations${q ? `?${q}` : ''}`);
}

export interface PrAllocationItemInput {
  eventId: string;
  ticketTypeId: string;
  qty?: number;
  seats?: string[];
}

export function createPrAllocations(body: {
  prAccountId?: string;
  newAccountName?: string;
  commission?: number;
  expiry?: string;
  createLinks?: boolean;
  items: PrAllocationItemInput[];
}) {
  return organizerFetch<{
    accountId: string;
    created: { id: string; eventId: string; ticketTypeId: string; qty: number }[];
    links: { eventId: string; id: string; code: string }[];
  }>('/organizer/pr/allocations', { method: 'POST', body: JSON.stringify(body) });
}

export function patchPrAllocation(id: string, body: { sold?: number; status?: 'active' | 'closed' }) {
  return organizerFetch<{ ok: boolean; sold: number; status: string }>(
    `/organizer/pr/allocations/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(body) }
  );
}

export function deletePrAllocation(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/pr/allocations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ================= Analytics & reports ================= */

export interface AnalyticsResponse {
  totals: {
    revenue: number;
    ticketsSold: number;
    uniqueAttendees: number;
    eventCount: number;
    revenueDeltaPct: number;
    ticketsDeltaPct: number;
    attendeesDeltaPct: number;
    eventsNew: number;
  };
  series: { label: string; revenue: number; tickets: number }[];
  topEvents: { id: string; name: string; tickets: number; revenue: number }[];
  repeatAttendees: { name: string; email: string; eventsAttended: number; totalSpent: number }[];
}

export function fetchAnalytics(range: string, eventId?: string): Promise<AnalyticsResponse> {
  const params = new URLSearchParams({ range });
  if (eventId && eventId !== 'all') params.set('eventId', eventId);
  return organizerFetch<AnalyticsResponse>(`/organizer/analytics?${params.toString()}`);
}

export interface ScheduledReport {
  id: string;
  name: string;
  frequency: string;
  recipients: string;
  lastSent: string | null;
}

export function fetchReports(): Promise<ScheduledReport[]> {
  return organizerFetch<ScheduledReport[]>('/organizer/reports');
}

export function createReport(body: { name: string; frequency: string; recipients?: string }) {
  return organizerFetch<{ id: string }>('/organizer/reports', { method: 'POST', body: JSON.stringify(body) });
}

export function deleteReport(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* ================= Finance ================= */

export interface WalletResponse {
  balance: number;
  balanceCents: number;
  grossRevenue: number;
  netRevenue: number;
  /** PR sales happen outside the public checkout — informational, not withdrawable. */
  prSales?: number;
  prCommissionOwed?: number;
}

export function fetchOrganizerWallet(): Promise<WalletResponse> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerWallet()) as Promise<WalletResponse>;
  return organizerFetch<WalletResponse>('/organizer/finance/wallet');
}

export interface Withdrawal {
  id: string;
  amount: number;
  destination: string;
  phone: string;
  note: string;
  status: string;
  date: string;
}

export function fetchWithdrawals(): Promise<Withdrawal[]> {
  return organizerFetch<Withdrawal[]>('/organizer/finance/withdrawals');
}

export function requestWithdrawal(body: {
  amount: number;
  destination: string;
  destinationId?: string;
  phone?: string;
  note?: string;
}) {
  return organizerFetch<{ id: string; status: string }>('/organizer/finance/withdrawals', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateWithdrawalStatus(id: string, status: 'cancelled' | 'approved' | 'paid' | 'rejected') {
  return organizerFetch<{ ok: boolean }>(`/organizer/finance/withdrawals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export interface PayoutDestination {
  id: string;
  type: string;
  details: string;
}

export function fetchPayoutDestinations(): Promise<PayoutDestination[]> {
  return organizerFetch<PayoutDestination[]>('/organizer/finance/destinations');
}

export function createPayoutDestination(body: { type: string; details: string }) {
  return organizerFetch<{ id: string }>('/organizer/finance/destinations', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updatePayoutDestination(id: string, body: { type?: string; details?: string }) {
  return organizerFetch<{ ok: boolean }>(`/organizer/finance/destinations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deletePayoutDestination(id: string) {
  return organizerFetch<{ ok: boolean }>(`/organizer/finance/destinations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ================= Audit ================= */

export interface AuditEntry {
  id: number;
  userId: string | null;
  userName?: string;
  action: string;
  detail: string | null;
  createdAt: string;
}

export function fetchOrganizerAudit(userId?: string): Promise<AuditEntry[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerAudit(userId)) as Promise<AuditEntry[]>;
  const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  return organizerFetch<AuditEntry[]>(`/organizer/audit${q}`);
}

/* ================= Team ================= */

export interface TeamMember {
  id: string;
  email: string;
  displayName: string;
  isRoot: boolean;
  role: string;
  lastLogin: string | null;
  permissions: Record<string, PermissionLevel>;
}

export function fetchOrganizerTeam(): Promise<TeamMember[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerTeam()) as Promise<TeamMember[]>;
  return organizerFetch<TeamMember[]>('/organizer/team');
}

export function createOrganizerTeamMember(body: {
  email: string;
  password: string;
  displayName?: string;
  permissions: Record<string, PermissionLevel>;
}) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoCreateOrganizerTeamMember(body));
  return organizerFetch<{ id: string }>('/organizer/team', { method: 'POST', body: JSON.stringify(body) });
}

export function patchOrganizerTeamMember(userId: string, permissions: Record<string, PermissionLevel>) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoPatchOrganizerTeamMember(userId, permissions));
  return organizerFetch<{ ok: boolean }>(`/organizer/team/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ permissions }),
  });
}

export function deleteOrganizerTeamMember(userId: string) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoDeleteOrganizerTeamMember(userId)) as Promise<{ ok: boolean }>;
  return organizerFetch<{ ok: boolean }>(`/organizer/team/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

/* ================= Settings ================= */

export interface OrganizerSocials {
  instagram: string;
  facebook: string;
  x: string;
  tiktok: string;
  youtube: string;
}

export interface OrganizerSettings {
  organizationName: string;
  displayName: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  city: string;
  address: string;
  logoUrl: string | null;
  socials: OrganizerSocials;
  publicProfileUrl: string | null;
  memberSince: string | null;
  notifications: { emailOrders: boolean; smsOrders: boolean; emailMarketing: boolean };
  security: { twoFactorEnabled: boolean; passwordChangedAt: string | null };
}

export function fetchOrganizerSettings(): Promise<OrganizerSettings> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerSettings()) as Promise<OrganizerSettings>;
  return organizerFetch<OrganizerSettings>('/organizer/settings');
}

export function updateOrganizerSettings(body: {
  organizationName?: string;
  phone?: string;
  website?: string;
  description?: string;
  city?: string;
  address?: string;
  socials?: Partial<OrganizerSocials>;
}) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoUpdateOrganizerSettings(body));
  return organizerFetch<{ ok: boolean }>('/organizer/settings', { method: 'PUT', body: JSON.stringify(body) });
}

export function updateNotificationPrefs(body: { emailOrders: boolean; smsOrders: boolean; emailMarketing: boolean }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoUpdateNotificationPrefs(body));
  return organizerFetch<{ ok: boolean }>('/organizer/settings/notifications', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function changeOrganizerPassword(body: { currentPassword: string; newPassword: string }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoChangeOrganizerPassword(body));
  return organizerFetch<{ ok: boolean }>('/organizer/settings/password', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function setTwoFactor(enabled: boolean) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoSetTwoFactor(enabled));
  return organizerFetch<{ ok: boolean; twoFactorEnabled: boolean }>('/organizer/settings/2fa', {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
}

/* ================= Account (personal profile) ================= */

export interface OrganizerAccount {
  displayName: string;
  email: string;
  role: string;
  isRoot: boolean;
  organizationName: string;
  logoUrl: string | null;
  publicProfileUrl: string | null;
  memberSince: string | null;
  security: { twoFactorEnabled: boolean; passwordChangedAt: string | null };
}

export function fetchOrganizerAccount(): Promise<OrganizerAccount> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerAccount()) as Promise<OrganizerAccount>;
  return organizerFetch<OrganizerAccount>('/organizer/account');
}

export function updateOrganizerAccount(body: { displayName: string }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoUpdateOrganizerAccount(body));
  return organizerFetch<{ ok: boolean; displayName: string }>('/organizer/account', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

/** Upload a profile picture (reads the file to a base64 data URL, same as uploadMedia). */
export async function uploadOrganizerLogo(file: File): Promise<{ url: string }> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoUploadOrganizerLogo(file));
  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
  return organizerFetch<{ url: string }>('/organizer/account/logo', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataBase64 }),
  });
}

export function removeOrganizerLogo() {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoRemoveOrganizerLogo());
  return organizerFetch<{ ok: boolean }>('/organizer/account/logo', { method: 'DELETE' });
}

export function changeOrganizerEmail(body: { currentPassword: string; newEmail: string }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoChangeOrganizerEmail(body));
  return organizerFetch<{ ok: boolean; email: string }>('/organizer/account/email', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export interface OrganizerSession {
  id: string;
  createdAt: string | null;
  expiresAt: string | null;
  current: boolean;
}

export function fetchOrganizerSessions(): Promise<OrganizerSession[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerSessions()) as Promise<OrganizerSession[]>;
  return organizerFetch<OrganizerSession[]>('/organizer/account/sessions');
}

export function revokeOrganizerSession(id: string) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoRevokeOrganizerSession(id));
  return organizerFetch<{ ok: boolean }>(`/organizer/account/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function revokeOtherOrganizerSessions() {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoRevokeOtherOrganizerSessions());
  return organizerFetch<{ ok: boolean; revoked: number }>('/organizer/account/sessions/revoke-others', { method: 'POST' });
}

export function exportOrganizerData(): Promise<Record<string, unknown>> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoExportOrganizerData()) as Promise<Record<string, unknown>>;
  return organizerFetch<Record<string, unknown>>('/organizer/account/export');
}

export function deleteOrganizerAccount(body: { confirmName: string }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoDeleteOrganizerAccount(body)) as Promise<{ ok: boolean; scope: 'organization' | 'user' }>;
  return organizerFetch<{ ok: boolean; scope: 'organization' | 'user' }>('/organizer/account', {
    method: 'DELETE',
    body: JSON.stringify(body),
  });
}

/* ================= Venues ================= */

export interface OrganizerVenue {
  id: string;
  name: string;
  address?: string;
  city?: string;
  lat?: number;
  lng?: number;
}

export function fetchOrganizerVenues(): Promise<OrganizerVenue[]> {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoFetchOrganizerVenues()) as Promise<OrganizerVenue[]>;
  return organizerFetch<OrganizerVenue[]>('/organizer/venues');
}

export function createOrganizerVenue(body: { name: string; address?: string; city?: string; lat?: number; lng?: number }) {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoCreateOrganizerVenue(body));
  return organizerFetch<{ id: string }>('/organizer/venues', { method: 'POST', body: JSON.stringify(body) });
}

/* ================= Session ================= */

export function logoutOrganizerSession() {
  if (shouldUseDemoBackend()) return loadDemoBackend().then((demo) => demo.demoLogoutOrganizerSession());
  return organizerFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}
