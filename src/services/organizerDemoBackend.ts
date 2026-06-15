import {
  ORGANIZER_DEMO_EMAIL,
  ORGANIZER_DEMO_PASSWORD,
  ORGANIZER_DEMO_SESSION_TOKEN,
  isDemoOrganizerEmail,
  isOrganizerDemoSessionToken,
} from '@/config/organizerDemo';
import { generateBase32Secret, otpauthUri, verifyTotp, generateOtpCode } from '@/lib/totp';

const ORGANIZER_TOKEN_STORAGE_KEY = 'organizerToken';

function readOrganizerToken(): string | null {
  return localStorage.getItem(ORGANIZER_TOKEN_STORAGE_KEY);
}

type PermissionLevel = 'none' | 'view' | 'edit';

const delay = () => new Promise<void>((r) => setTimeout(r, 40));

function ensureDemoSession(): void {
  const t = readOrganizerToken();
  if (!isOrganizerDemoSessionToken(t)) throw new Error('Not signed in');
}

/**
 * Extract the ticket list from a wizard blob, mirroring the real backend's wizardTickets()
 * which falls back to `wizard.step5.tickets` when the flat `wizard.tickets` is absent.
 */
function wizardTickets(wizard: Record<string, unknown>): { id?: string; name?: string; price?: number; capacity?: number }[] {
  const step5 = (wizard.step5 || {}) as Record<string, unknown>;
  const t = Array.isArray(wizard.tickets) ? wizard.tickets : Array.isArray(step5.tickets) ? step5.tickets : [];
  return t as { id?: string; name?: string; price?: number; capacity?: number }[];
}

function hasSellableInventory(wizard: Record<string, unknown>): boolean {
  return wizardTickets(wizard).some((t) => Number(t.capacity) > 0);
}

type ListEvent = {
  id: string;
  title: string;
  pendingNote?: string;
  rejectionNote?: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  status: string;
  ticketingMode: string;
  ticketsSold: number;
  capacity: number;
  grossRevenue: number;
  checkins: number;
  lastUpdated: string;
  wizard: Record<string, unknown>;
};

const baseWizard = (title: string, date: string, time: string, venue: string, city: string): Record<string, unknown> => ({
  basics: { title, category: 'music', description: 'Demo event — client-side data only.', coverImage: '' },
  dateVenue: {
    startDate: date,
    startTime: time,
    endDate: date,
    endTime: time,
    venue,
    address: city,
    lat: '',
    lng: '',
  },
  capacity: { overall: 500, maxPerOrder: 10, maxPerUser: 10, limitPerType: 0, salesWindowStart: '', salesWindowEnd: '' },
  ticketingMode: 'normal',
  passMode: false,
  tablesEnabled: false,
  guestlistEnabled: false,
  tickets: [
    { id: 'ga-1', name: 'General Admission', price: 50, capacity: 200, description: '', visibility: 'public', salesStart: '', salesEnd: '' },
  ],
  guestlist: [],
  prLinks: [],
  fullPassOnly: false,
});

/** Demo flagship event ships with installments enabled on its GA ticket type. */
const summerWizard = (() => {
  const w = baseWizard('Summer Night Live', '2025-07-15', '20:00', 'Beirut Waterfront', 'Beirut');
  const tickets = w.tickets as Record<string, unknown>[];
  tickets[0].installments = { enabled: true, depositPct: 25, count: 3, cadenceDays: 30, graceDays: 5 };
  return w;
})();

const initialEvents: ListEvent[] = [
  {
    id: 'demo-ev-summer',
    title: 'Summer Night Live',
    date: '2025-07-15',
    time: '20:00',
    venue: 'Beirut Waterfront',
    city: 'Beirut',
    status: 'live',
    ticketingMode: 'normal',
    ticketsSold: 142,
    capacity: 500,
    grossRevenue: 7100,
    checkins: 98,
    lastUpdated: '2025-05-10',
    wizard: summerWizard,
  },
  {
    id: 'demo-ev-draft',
    title: 'Jazz & Soul Brunch',
    pendingNote: undefined,
    date: '2025-08-02',
    time: '11:30',
    venue: 'Mar Mikhael Studio',
    city: 'Beirut',
    status: 'draft',
    ticketingMode: 'normal',
    ticketsSold: 0,
    capacity: 120,
    grossRevenue: 0,
    checkins: 0,
    lastUpdated: '2025-05-12',
    wizard: baseWizard('Jazz & Soul Brunch', '2025-08-02', '11:30', 'Mar Mikhael Studio', 'Beirut'),
  },
  {
    id: 'demo-ev-pending',
    title: 'Electronic Warehouse',
    pendingNote: 'Submitted for approval',
    date: '2025-09-01',
    time: '22:00',
    venue: 'Warehouse 12',
    city: 'Tripoli',
    status: 'pending',
    ticketingMode: 'normal',
    ticketsSold: 0,
    capacity: 800,
    grossRevenue: 0,
    checkins: 0,
    lastUpdated: '2025-05-11',
    wizard: baseWizard('Electronic Warehouse', '2025-09-01', '22:00', 'Warehouse 12', 'Tripoli'),
  },
];

let events: ListEvent[] = initialEvents.map((e) => ({ ...e, wizard: structuredClone(e.wizard) }));

type OrderRow = {
  id: string;
  buyerName: string;
  email?: string;
  amount: number;
  eventId: string;
  status: string;
  date: string;
};

const orders: OrderRow[] = [
  {
    id: 'demo-ord-1',
    buyerName: 'Sara M.',
    email: 'sara@example.com',
    amount: 100,
    eventId: 'demo-ev-summer',
    status: 'confirmed',
    date: '2025-06-01T10:00:00.000Z',
  },
  {
    id: 'demo-ord-2',
    buyerName: 'Karim H.',
    email: 'karim@example.com',
    amount: 150,
    eventId: 'demo-ev-summer',
    status: 'confirmed',
    date: '2025-06-02T14:30:00.000Z',
  },
  {
    id: 'demo-ord-3',
    buyerName: 'Layla A.',
    email: 'layla@example.com',
    amount: 50,
    eventId: 'demo-ev-summer',
    status: 'pending',
    date: '2025-06-03T09:15:00.000Z',
  },
  {
    id: 'demo-ord-4',
    buyerName: 'Nour K.',
    email: 'nour@example.com',
    amount: 100,
    eventId: 'demo-ev-summer',
    status: 'refund_requested',
    date: '2025-06-04T18:45:00.000Z',
  },
  {
    id: 'demo-ord-5',
    buyerName: 'Maya R.',
    email: 'maya@example.com',
    amount: 50,
    eventId: 'demo-ev-summer',
    status: 'refunded',
    date: '2025-05-28T12:00:00.000Z',
  },
];

type RefundRow = {
  id: string;
  orderId: string;
  eventId: string;
  buyerName: string;
  buyerEmail?: string;
  amount: number;
  quantity: number;
  ticketType: string;
  ticketCode?: string;
  orderDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
};

const refunds: RefundRow[] = [
  {
    id: 'demo-rf-1',
    orderId: 'demo-ord-4',
    eventId: 'demo-ev-summer',
    buyerName: 'Nour K.',
    buyerEmail: 'nour@example.com',
    amount: 100,
    quantity: 2,
    ticketType: 'General Admission',
    ticketCode: 'TZ-DEMO-0004',
    orderDate: '2025-06-04T18:45:00.000Z',
    reason: "Can't attend anymore — travelling that week.",
    status: 'pending',
    createdAt: '2025-06-05T08:20:00.000Z',
    decidedAt: null,
    decidedBy: null,
  },
  {
    id: 'demo-rf-2',
    orderId: 'demo-ord-5',
    eventId: 'demo-ev-summer',
    buyerName: 'Maya R.',
    buyerEmail: 'maya@example.com',
    amount: 50,
    quantity: 1,
    ticketType: 'General Admission',
    ticketCode: 'TZ-DEMO-0005',
    orderDate: '2025-05-28T12:00:00.000Z',
    reason: 'Bought duplicate tickets by mistake.',
    status: 'approved',
    createdAt: '2025-05-29T10:00:00.000Z',
    decidedAt: '2025-05-30T09:10:00.000Z',
    decidedBy: 'Demo Organizer',
  },
  {
    id: 'demo-rf-3',
    orderId: 'demo-ord-2',
    eventId: 'demo-ev-summer',
    buyerName: 'Karim H.',
    buyerEmail: 'karim@example.com',
    amount: 150,
    quantity: 3,
    ticketType: 'General Admission',
    ticketCode: 'TZ-DEMO-0002',
    orderDate: '2025-06-02T14:30:00.000Z',
    reason: 'Changed my mind about going.',
    status: 'denied',
    createdAt: '2025-06-03T16:40:00.000Z',
    decidedAt: '2025-06-04T11:25:00.000Z',
    decidedBy: 'Demo Organizer',
  },
];

type AuditRow = { id: number; userId: string | null; userName?: string; action: string; detail: string | null; createdAt: string };
// A handful of seeded staff check-ins so the audit log's Check-in mode (per-staff
// scoreboard + abuse flags) is visibly exercised in demo: Rami comps by hand,
// Lina scans clean, Omar forces a refunded ticket in and bursts the gate.
function seedCheckinAudit(): AuditRow[] {
  const now = Date.now();
  const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
  const ev = 'Summer Night Live';
  const evId = 'demo-ev-summer';
  let id = 100;
  const rows: AuditRow[] = [];
  const push = (userId: string, userName: string, action: string, detail: Record<string, unknown>, minAgo: number) =>
    rows.push({ id: id++, userId, userName, action, detail: JSON.stringify({ eventId: evId, event: ev, ...detail }), createdAt: at(minAgo) });

  // Rami — comps friends by hand (12 manual, 1 scanned) → red "manual-heavy".
  for (let i = 0; i < 12; i++)
    push('demo-staff-rami', 'Rami Z.', 'checkin', { orderId: `demo-ord-r${i}`, buyer: `Guest R${i}`, qty: 1, source: 'manual', scannerId: null }, 70 + i);
  push('demo-staff-rami', 'Rami Z.', 'checkin', { orderId: 'demo-ord-rs', buyer: 'Guest RS', qty: 1, source: 'scanner', scannerId: 'demo-scanner-a' }, 69);
  // …and walks one ticket back out: checkin → undo → re-checkin on the same order.
  push('demo-staff-rami', 'Rami Z.', 'checkin_undo', { orderId: 'demo-ord-r0', buyer: 'Guest R0' }, 30);
  push('demo-staff-rami', 'Rami Z.', 'checkin', { orderId: 'demo-ord-r0', buyer: 'Guest R0', qty: 1, source: 'manual', scannerId: null }, 18);

  // Lina — clean scanner work at gate B.
  for (let i = 0; i < 10; i++)
    push('demo-staff-lina', 'Lina K.', 'checkin', { orderId: `demo-ord-l${i}`, buyer: `Guest L${i}`, qty: 1, source: 'scanner', scannerId: 'demo-scanner-b' }, 92 + i * 2);

  // Omar — forces a refunded ticket in, then bursts the gate.
  push('demo-staff-omar', 'Omar D.', 'checkin_denied', { orderId: 'demo-ord-x1', buyer: 'Refunded Rae', reason: 'refunded' }, 50);
  push('demo-staff-omar', 'Omar D.', 'checkin', { orderId: 'demo-ord-x1', buyer: 'Refunded Rae', qty: 1, source: 'manual', scannerId: null }, 49);
  for (let i = 0; i < 9; i++)
    push('demo-staff-omar', 'Omar D.', 'checkin', { orderId: `demo-ord-o${i}`, buyer: `Guest O${i}`, qty: 1, source: 'scanner', scannerId: 'demo-scanner-a' }, 40 - i * 0.1);
  push('demo-staff-omar', 'Omar D.', 'checkin_duplicate', { orderId: 'demo-ord-o0', buyer: 'Guest O0', source: 'scanner' }, 38);

  return rows;
}

// Newest-first, matching pushAudit's unshift and the real API's created_at DESC.
let auditLog: AuditRow[] = [
  {
    id: 2, userId: 'demo-user', userName: 'Demo Organizer', action: 'publish_submit',
    detail: JSON.stringify({ id: 'demo-ev-summer', title: 'Summer Night Live' }), createdAt: new Date().toISOString(),
  },
  {
    id: 1, userId: 'demo-user', userName: 'Demo Organizer', action: 'login',
    detail: JSON.stringify({ email: ORGANIZER_DEMO_EMAIL }), createdAt: new Date().toISOString(),
  },
  ...seedCheckinAudit(),
].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
let nextAuditId = 1000;

function pushAudit(action: string, detail: unknown) {
  auditLog.unshift({
    id: nextAuditId++,
    userId: 'demo-user',
    userName: 'Demo Organizer',
    action,
    detail: detail == null ? null : JSON.stringify(detail),
    createdAt: new Date().toISOString(),
  });
  if (auditLog.length > 200) auditLog = auditLog.slice(0, 200);
}

type TeamRow = {
  id: string;
  email: string;
  displayName: string;
  isRoot: boolean;
  role: string;
  permissions: Record<string, PermissionLevel>;
};

const allEdit: Record<string, PermissionLevel> = {
  dashboard: 'edit',
  events: 'edit',
  orders: 'edit',
  attendees: 'edit',
  checkin: 'edit',
  pr: 'edit',
  analytics: 'edit',
  finance: 'edit',
  users: 'edit',
  settings: 'edit',
  audit: 'edit',
};

const team: TeamRow[] = [
  {
    id: 'demo-user',
    email: ORGANIZER_DEMO_EMAIL,
    displayName: 'Demo Organizer',
    isRoot: true,
    role: 'organizer',
    permissions: { ...allEdit },
  },
];

type VenueRow = { id: string; name: string; address?: string; city?: string; lat?: number; lng?: number };
const venues: VenueRow[] = [
  { id: 'demo-venue-1', name: 'Beirut Waterfront', address: 'Downtown', city: 'Beirut' },
  { id: 'demo-venue-2', name: 'Mar Mikhael Studio', city: 'Beirut' },
];

type SocialsState = { instagram: string; facebook: string; x: string; tiktok: string; youtube: string };

type SettingsState = {
  organizationName: string;
  displayName: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  city: string;
  address: string;
  logoUrl: string | null;
  socials: SocialsState;
  publicProfileUrl: string | null;
  memberSince: string | null;
  notifications: { emailOrders: boolean; smsOrders: boolean; emailMarketing: boolean };
  twoFactorEnabled: boolean;
  twoFactorMethod: 'totp' | 'email' | null;
  twoFactorEmail: string | null;
  passwordChangedAt: string | null;
};

// Mutable demo org profile/settings — in-memory only (logoUrl included), reset on reload.
let settings: SettingsState = {
  organizationName: 'Tazaker Demo Org',
  displayName: 'Demo Organizer',
  email: ORGANIZER_DEMO_EMAIL,
  phone: '+961 1 000 000',
  website: 'https://tazaker.com',
  description: 'Demo organizer account — explore the panel with sample data.',
  city: 'Beirut',
  address: 'Beirut Digital District, Beirut',
  logoUrl: null,
  socials: { instagram: '', facebook: '', x: '', tiktok: '', youtube: '' },
  publicProfileUrl: null,
  memberSince: '2024-01-01T00:00:00.000Z',
  notifications: { emailOrders: true, smsOrders: false, emailMarketing: false },
  twoFactorEnabled: false,
  twoFactorMethod: null,
  twoFactorEmail: null,
  passwordChangedAt: null,
};

// Mutable demo credential + sessions — also in-memory only.
let demoPassword = ORGANIZER_DEMO_PASSWORD;

/* In-progress 2FA enrollment (one at a time, in-memory). Mirrors the server's
   challenge row: the TOTP secret / email code is only committed on verify. */
type Demo2faChallenge = {
  challengeId: string;
  method: 'totp' | 'email';
  secret?: string;
  email?: string;
  code?: string;
  expiresAt: number;
  attempts: number;
};
let demo2fa: Demo2faChallenge | null = null;
const DEMO_2FA_ISSUER = 'Tazaker Organizer';
const maskDemoEmail = (email: string): string => {
  const [u, d] = email.split('@');
  if (!d) return email;
  const head = u.length <= 2 ? u.slice(0, 1) : u.slice(0, 2);
  return `${head}${'•'.repeat(Math.max(1, u.length - head.length))}@${d}`;
};
/** One-time recovery codes for the demo account (plaintext — demo store is client-only). */
let demoBackupCodes: string[] = [];
function genDemoBackupCodes(n = 10): string[] {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: n }, () => {
    let s = '';
    for (let i = 0; i < 8; i++) s += alphabet[Math.floor((crypto.getRandomValues(new Uint8Array(1))[0] / 256) * alphabet.length)];
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}

/** Shared `security` block for the demo account + settings responses. */
const demoSecurity = () => ({
  twoFactorEnabled: settings.twoFactorEnabled,
  twoFactorMethod: settings.twoFactorEnabled ? settings.twoFactorMethod : null,
  twoFactorEmail:
    settings.twoFactorEnabled && settings.twoFactorMethod === 'email' && settings.twoFactorEmail
      ? maskDemoEmail(settings.twoFactorEmail)
      : null,
  passwordChangedAt: settings.passwordChangedAt,
  backupCodesRemaining: settings.twoFactorEnabled ? demoBackupCodes.length : 0,
});

type DemoSession = { id: string; createdAt: string | null; expiresAt: string; current: boolean };
let demoSessions: DemoSession[] = [
  { id: 'sess-this-device', createdAt: '2025-06-01T09:00:00.000Z', expiresAt: '2099-12-31T23:59:59.000Z', current: true },
  { id: 'sess-iphone', createdAt: '2025-05-20T18:30:00.000Z', expiresAt: '2025-07-20T18:30:00.000Z', current: false },
  { id: 'sess-macbook', createdAt: '2025-05-12T11:15:00.000Z', expiresAt: '2025-07-12T11:15:00.000Z', current: false },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function cloneEvent(src: ListEvent, linked: boolean): ListEvent {
  const w = structuredClone(src.wizard) as Record<string, unknown>;
  const basics = (w.basics || {}) as { title?: string };
  const suffix = linked ? ' (Linked edition)' : ' (Copy)';
  basics.title = `${src.title.replace(/\s*\(Copy\)$/, '').replace(/\s*\(Linked edition\)$/, '')}${suffix}`;
  w.basics = basics;
  return {
    ...src,
    id: crypto.randomUUID(),
    title: String(basics.title),
    status: 'draft',
    pendingNote: undefined,
    rejectionNote: undefined,
    ticketsSold: 0,
    grossRevenue: 0,
    checkins: 0,
    lastUpdated: new Date().toISOString(),
    wizard: w,
  };
}

function buildEventFromCreateBody(body: { title?: string; wizard: Record<string, unknown> }): ListEvent {
  const w = body.wizard || {};
  const basics = (w.basics || {}) as { title?: string };
  const dv = (w.dateVenue || {}) as Record<string, string>;
  const cap = (w.capacity || {}) as { overall?: number };
  const capSum = wizardTickets(w).reduce((s, t) => s + (Number(t.capacity) || 0), 0);
  const overall = Number(cap.overall) || capSum || 500;
  const title = String(body.title || basics.title || 'Untitled event');
  const startDate = dv.startDate || new Date().toISOString().slice(0, 10);
  const startTime = dv.startTime || '20:00';
  return {
    id: crypto.randomUUID(),
    title,
    date: startDate,
    time: startTime,
    venue: dv.venue || '',
    city: dv.address || '',
    status: 'draft',
    ticketingMode: w.ticketingMode === 'seat-map' || w.ticketingMode === 'both' ? w.ticketingMode : w.passMode ? 'pass' : 'normal',
    ticketsSold: 0,
    capacity: overall,
    grossRevenue: 0,
    checkins: 0,
    lastUpdated: new Date().toISOString(),
    wizard: { ...w, basics: { ...((w.basics as object) || {}), title } },
  };
}

function applyEventUpdate(id: string, body: Record<string, unknown>): void {
  const idx = events.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error('Event not found');
  const ev = events[idx];
  const prevWizard = (ev.wizard || {}) as Record<string, unknown>;
  const mergedWizard =
    body.wizard != null && typeof body.wizard === 'object'
      ? { ...prevWizard, ...(body.wizard as Record<string, unknown>) }
      : prevWizard;
  const w = mergedWizard;
  const basics = (w.basics || {}) as { title?: string; description?: string };
  const dv = (w.dateVenue || {}) as Record<string, string>;
  const cap = (w.capacity || {}) as { overall?: number };
  const capSum = wizardTickets(w).reduce((s, t) => s + (Number(t.capacity) || 0), 0);
  const overall = Number(cap.overall) || capSum || ev.capacity;
  const title = String(body.title ?? basics.title ?? ev.title);
  const startDate = dv.startDate || ev.date;
  const startTime = dv.startTime || ev.time;
  let status = ev.status;
  if (body.forceStatus != null) status = String(body.forceStatus);
  else if (ev.status === 'live' && body.contentChanged) status = 'pending';
  const ticketingMode = w.ticketingMode === 'seat-map' || w.ticketingMode === 'both' ? w.ticketingMode : w.passMode ? 'pass' : 'normal';
  let pendingNote = ev.pendingNote;
  let rejectionNote = ev.rejectionNote;
  if ('pendingNote' in body) pendingNote = body.pendingNote as string | undefined;
  if ('rejectionNote' in body) rejectionNote = body.rejectionNote as string | undefined;
  if (status === 'live') {
    pendingNote = undefined;
    rejectionNote = undefined;
  }
  events[idx] = {
    ...ev,
    title,
    date: startDate,
    time: startTime,
    venue: dv.venue ?? ev.venue,
    city: dv.address ?? ev.city,
    capacity: overall,
    ticketingMode,
    status,
    pendingNote,
    rejectionNote,
    wizard: mergedWizard,
    lastUpdated: new Date().toISOString(),
  };
}

export async function demoOrganizerLogin(payload: { email: string; password: string }) {
  await delay();
  const email = String(payload.email).trim().toLowerCase();
  if (!isDemoOrganizerEmail(email) || payload.password !== ORGANIZER_DEMO_PASSWORD) {
    pushAudit('login_failed', { email, reason: 'wrong_password' });
    throw new Error(`Demo mode: use ${ORGANIZER_DEMO_EMAIL} / ${ORGANIZER_DEMO_PASSWORD}`);
  }
  pushAudit('login', { email: ORGANIZER_DEMO_EMAIL });
  return {
    token: ORGANIZER_DEMO_SESSION_TOKEN,
    email: ORGANIZER_DEMO_EMAIL,
    expiresAt: new Date('2099-12-31T23:59:59.000Z').toISOString(),
    userId: 'demo-user',
    orgId: 'demo-org',
    displayName: 'Demo Organizer',
    isRoot: true,
  };
}

export async function demoOrganizerSignup(payload: {
  email: string;
  password: string;
  phoneNumber?: string;
  country?: string;
}) {
  await delay();
  const email = String(payload.email).trim().toLowerCase();
  if (!isDemoOrganizerEmail(email) || payload.password !== ORGANIZER_DEMO_PASSWORD) {
    throw new Error(`Demo mode: use ${ORGANIZER_DEMO_EMAIL} / ${ORGANIZER_DEMO_PASSWORD}`);
  }
  pushAudit('signup', { email: ORGANIZER_DEMO_EMAIL, demo: true });
  return {
    token: ORGANIZER_DEMO_SESSION_TOKEN,
    email: ORGANIZER_DEMO_EMAIL,
    expiresAt: new Date('2099-12-31T23:59:59.000Z').toISOString(),
    userId: 'demo-user',
    orgId: 'demo-org',
    displayName: 'Demo Organizer',
    isRoot: true,
    existingAccount: true,
  };
}

export async function demoFetchOrganizerMe() {
  await delay();
  ensureDemoSession();
  return {
    user: {
      id: 'demo-user',
      email: settings.email,
      displayName: settings.displayName,
      isRoot: true,
      role: 'organizer',
      twoFactorEnabled: settings.twoFactorEnabled,
    },
    org: {
      id: 'demo-org',
      name: settings.organizationName,
      logoUrl: settings.logoUrl,
      publicProfileUrl: settings.publicProfileUrl,
    },
    permissions: { ...allEdit },
  };
}

export async function demoFetchOrganizerDashboard() {
  await delay();
  ensureDemoSession();
  demoSweepInstallments();
  const gross = events.reduce((s, e) => s + e.grossRevenue, 0);
  const tickets = events.reduce((s, e) => s + e.ticketsSold, 0);
  const checkins = events.reduce((s, e) => s + e.checkins, 0);
  const activePlans = installmentPlans.filter((p) => p.status === 'active');
  return {
    grossRevenue: gross,
    netRevenue: Math.round(gross * 0.92),
    ticketsSold: tickets,
    checkins,
    salesToday: 12,
    salesYesterday: 8,
    salesTodayAmount: 600,
    pendingRefunds: refunds.filter((r) => r.status === 'pending').length,
    installmentsActive: activePlans.length,
    installmentsOverdue: activePlans.filter((p) => p.nextDueAt && new Date(p.nextDueAt).getTime() < Date.now()).length,
    installmentsOutstanding: round2(activePlans.reduce((s, p) => s + Math.max(0, p.total - p.paid), 0)),
    upcomingEvents: events
      .filter((e) => e.status === 'live' || e.status === 'pending')
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        title: e.title,
        date: e.date,
        ticketsSold: e.ticketsSold,
        capacity: e.capacity,
      })),
    recentOrders: orders.slice(0, 8).map((o) => {
      const ev = events.find((x) => x.id === o.eventId);
      return {
        id: o.id,
        buyer: o.buyerName,
        event: ev?.title || 'Event',
        amount: o.amount,
        date: o.date.slice(0, 10),
      };
    }),
  };
}

export async function demoFetchOrganizerEvents() {
  await delay();
  ensureDemoSession();
  return events.map((e) => ({ ...e, wizard: e.wizard ? { ...e.wizard } : {} }));
}

export async function demoFetchOrganizerEvent(id: string) {
  await delay();
  ensureDemoSession();
  const ev = events.find((e) => e.id === id);
  if (!ev) throw new Error('Event not found');
  return { ...ev, wizard: structuredClone(ev.wizard) };
}

export async function demoCreateOrganizerEvent(body: { title?: string; wizard: Record<string, unknown> }) {
  await delay();
  ensureDemoSession();
  const row = buildEventFromCreateBody(body);
  events.unshift(row);
  pushAudit('event_create', { id: row.id, title: row.title });
  return { id: row.id };
}

export async function demoUpdateOrganizerEvent(id: string, body: Record<string, unknown>) {
  await delay();
  ensureDemoSession();
  applyEventUpdate(id, body);
  pushAudit('event_update', { id, title: events.find((e) => e.id === id)?.title });
  return { ok: true as const };
}

export async function demoOrganizerEventsBulk(ids: string[], action: string) {
  await delay();
  ensureDemoSession();
  const results: { id: string; newId?: string; status?: string; error?: string }[] = [];
  for (const id of ids) {
    const ev = events.find((e) => e.id === id);
    if (!ev) continue;
    if (action === 'duplicate' || action === 'linked_edition') {
      const copy = cloneEvent(ev, action === 'linked_edition');
      events.unshift(copy);
      pushAudit(action === 'linked_edition' ? 'event_linked_edition' : 'event_duplicate', {
        from: id, to: copy.id, fromTitle: ev.title, title: copy.title,
      });
      results.push({ id, newId: copy.id });
    } else if (action === 'submit' || action === 'publish') {
      const w = ev.wizard as Record<string, unknown>;
      if (!hasSellableInventory(w)) {
        results.push({ id, error: 'At least one sellable ticket type is required' });
        continue;
      }
      applyEventUpdate(id, {
        forceStatus: 'pending',
        pendingNote: 'Submitted for approval',
        rejectionNote: undefined,
        wizard: ev.wizard,
      });
      pushAudit('publish_submit', { id, title: ev.title });
      results.push({ id, status: 'pending' });
    } else if (action === 'unpublish') {
      applyEventUpdate(id, { forceStatus: 'unpublished', wizard: ev.wizard });
      pushAudit('event_unpublish', { id, title: ev.title });
      results.push({ id, status: 'unpublished' });
    } else if (action === 'archive') {
      applyEventUpdate(id, { forceStatus: 'archived', wizard: ev.wizard });
      pushAudit('event_archive', { id, title: ev.title });
      results.push({ id, status: 'archived' });
    } else if (action === 'delete') {
      const activeOrders = orders.filter((o) => o.eventId === id && o.status !== 'refunded').length;
      if (activeOrders > 0) {
        results.push({ id, error: `"${ev.title}" has ${activeOrders} paid order(s) — archive it instead` });
        continue;
      }
      events = events.filter((e) => e.id !== id);
      pushAudit('event_delete', { id, title: ev.title });
      results.push({ id, status: 'deleted' });
    } else {
      results.push({ id, error: `Unknown action: ${action}` });
    }
  }
  return { results };
}

export async function demoDeleteOrganizerEvent(id: string, force = false) {
  await delay();
  ensureDemoSession();
  const ev = events.find((e) => e.id === id);
  if (!ev) throw new Error('Event not found');
  const activeOrders = orders.filter((o) => o.eventId === id && o.status !== 'refunded').length;
  if (activeOrders > 0 && !force) {
    throw new Error(`"${ev.title}" has ${activeOrders} paid order(s). Archive it to keep the records, or force-delete.`);
  }
  events = events.filter((e) => e.id !== id);
  pushAudit('event_delete', { id, title: ev.title, forced: force });
  return { ok: true as const };
}

export async function demoOrganizerPublishFlow(id: string, action: string, extra?: Record<string, unknown>) {
  await delay();
  ensureDemoSession();
  const ev = events.find((e) => e.id === id);
  if (!ev) throw new Error('Event not found');
  const w = ev.wizard as Record<string, unknown>;
  if (action === 'submit' || action === 'publish') {
    if (!hasSellableInventory(w)) {
      throw new Error('Cannot publish without at least one sellable inventory.');
    }
    applyEventUpdate(id, {
      forceStatus: 'pending',
      pendingNote: 'Submitted for approval',
      rejectionNote: undefined,
      wizard: ev.wizard,
    });
    pushAudit('publish_submit', { id, title: ev.title });
    return { status: 'pending' };
  }
  if (action === 'unpublish') {
    applyEventUpdate(id, { forceStatus: 'unpublished', wizard: ev.wizard });
    pushAudit('event_unpublish', { id, title: ev.title });
    return { status: 'unpublished' };
  }
  if (action === 'archive') {
    applyEventUpdate(id, { forceStatus: 'archived', wizard: ev.wizard });
    pushAudit('event_archive', { id, title: ev.title });
    return { status: 'archived' };
  }
  if (action === 'approve_sim') {
    applyEventUpdate(id, { forceStatus: 'live', wizard: ev.wizard });
    pushAudit('event_approved', { id, title: ev.title });
    // Mirror the real backend, which returns the public URL so the UI can copy/share it.
    return { status: 'live', publicUrl: `https://tazaker.com/events/${id}` };
  }
  if (action === 'reject_sim') {
    const note = String(extra?.note || 'Rejected').slice(0, 500);
    applyEventUpdate(id, { forceStatus: 'rejected', rejectionNote: note, wizard: ev.wizard });
    pushAudit('event_rejected', { id, title: ev.title, note });
    return { status: 'rejected' };
  }
  throw new Error('Unknown action');
}

export async function demoFetchOrganizerAudit(userId?: string) {
  await delay();
  ensureDemoSession();
  let rows = [...auditLog];
  if (userId) rows = rows.filter((r) => r.userId === userId);
  return rows;
}

export async function demoFetchOrganizerTeam() {
  await delay();
  ensureDemoSession();
  return team.map((t) => ({ ...t, permissions: { ...t.permissions } }));
}

export async function demoCreateOrganizerTeamMember(body: {
  email: string;
  password: string;
  displayName?: string;
  permissions: Record<string, PermissionLevel>;
}) {
  await delay();
  ensureDemoSession();
  const id = crypto.randomUUID();
  team.push({
    id,
    email: String(body.email).trim().toLowerCase(),
    displayName: body.displayName || body.email.split('@')[0] || 'Member',
    isRoot: false,
    role: 'organizer',
    permissions: { ...body.permissions },
  });
  const granted = Object.fromEntries(Object.entries(body.permissions).filter(([, lvl]) => lvl !== 'none'));
  pushAudit('team_user_create', {
    id, email: String(body.email).trim().toLowerCase(), name: body.displayName || undefined, permissions: granted,
  });
  return { id };
}

export async function demoPatchOrganizerTeamMember(userId: string, permissions: Record<string, PermissionLevel>) {
  await delay();
  ensureDemoSession();
  const m = team.find((t) => t.id === userId);
  if (!m) throw new Error('User not found');
  if (m.isRoot) throw new Error('Cannot change root permissions in demo');
  const before = { ...m.permissions };
  m.permissions = { ...permissions };
  const changed: Record<string, string> = {};
  for (const mod of new Set([...Object.keys(before), ...Object.keys(permissions)])) {
    const a = before[mod] || 'none';
    const b = permissions[mod] || 'none';
    if (a !== b) changed[mod] = `${a} → ${b}`;
  }
  pushAudit('permission_update', { userId, email: m.email, changed });
  return { ok: true as const };
}

export async function demoDeleteOrganizerTeamMember(userId: string) {
  await delay();
  ensureDemoSession();
  const m = team.find((t) => t.id === userId);
  if (!m) throw new Error('User not found');
  if (m.isRoot) throw new Error('Cannot remove the organization owner');
  team.splice(team.indexOf(m), 1);
  pushAudit('team_user_delete', { id: m.id, email: m.email });
  return { ok: true as const };
}

export async function demoFetchOrganizerSettings() {
  await delay();
  ensureDemoSession();
  return {
    organizationName: settings.organizationName,
    displayName: settings.displayName,
    email: settings.email,
    phone: settings.phone,
    website: settings.website,
    description: settings.description,
    city: settings.city,
    address: settings.address,
    logoUrl: settings.logoUrl,
    socials: { ...settings.socials },
    publicProfileUrl: settings.publicProfileUrl,
    memberSince: settings.memberSince,
    notifications: { ...settings.notifications },
    security: demoSecurity(),
  };
}

export async function demoUpdateOrganizerSettings(body: {
  organizationName?: string;
  phone?: string;
  website?: string;
  description?: string;
  city?: string;
  address?: string;
  socials?: Partial<SocialsState>;
  logoUrl?: string | null;
}) {
  await delay();
  ensureDemoSession();
  if (body.organizationName != null && String(body.organizationName).trim()) {
    settings.organizationName = String(body.organizationName).trim().slice(0, 255);
  }
  if (body.phone != null) settings.phone = String(body.phone).slice(0, 50);
  if (body.website != null) settings.website = String(body.website).slice(0, 255);
  if (body.description != null) settings.description = String(body.description).slice(0, 2000);
  if (body.city != null) settings.city = String(body.city).slice(0, 255);
  if (body.address != null) settings.address = String(body.address).slice(0, 500);
  if (body.socials && typeof body.socials === 'object') {
    for (const k of Object.keys(settings.socials) as (keyof SocialsState)[]) {
      if (body.socials[k] != null) settings.socials[k] = String(body.socials[k]).trim().slice(0, 255);
    }
  }
  if ('logoUrl' in body) settings.logoUrl = body.logoUrl ? String(body.logoUrl) : null;
  pushAudit('settings_update', { organizationName: settings.organizationName });
  return { ok: true as const };
}

export async function demoUpdateNotificationPrefs(body: {
  emailOrders: boolean;
  smsOrders: boolean;
  emailMarketing: boolean;
}) {
  await delay();
  ensureDemoSession();
  settings.notifications = {
    emailOrders: Boolean(body.emailOrders),
    smsOrders: Boolean(body.smsOrders),
    emailMarketing: Boolean(body.emailMarketing),
  };
  pushAudit('notifications_update', settings.notifications);
  return { ok: true as const };
}

export async function demoChangeOrganizerPassword(body: { currentPassword: string; newPassword: string }) {
  await delay();
  ensureDemoSession();
  if (!body.currentPassword || !body.newPassword) throw new Error('Current and new password are required');
  if (String(body.newPassword).length < 6) throw new Error('New password must be at least 6 characters');
  if (body.currentPassword !== demoPassword) throw new Error('Current password is incorrect');
  demoPassword = String(body.newPassword);
  settings.passwordChangedAt = new Date().toISOString();
  pushAudit('password_change', {});
  return { ok: true as const };
}

const DEMO_2FA_ENROLL_TTL_MS = 10 * 60_000;
const DEMO_2FA_MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function demoStartTwoFactorEnrollment(body: { method: 'totp' | 'email'; email?: string }) {
  await delay();
  ensureDemoSession();
  const method = body?.method === 'email' ? 'email' : 'totp';
  const challengeId = `demo-2fa-${Date.now()}`;
  const expiresAt = Date.now() + DEMO_2FA_ENROLL_TTL_MS;

  if (method === 'totp') {
    const secret = generateBase32Secret();
    demo2fa = { challengeId, method, secret, expiresAt, attempts: 0 };
    return {
      challengeId,
      method,
      secret,
      otpauthUri: otpauthUri({ secret, label: settings.email, issuer: DEMO_2FA_ISSUER }),
      expiresInSeconds: DEMO_2FA_ENROLL_TTL_MS / 1000,
    };
  }

  const dest = String(body?.email || settings.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(dest)) throw new Error('Enter a valid email address.');
  const code = generateOtpCode();
  demo2fa = { challengeId, method, email: dest, code, expiresAt, attempts: 0 };
  // No mail server in demo — the code is surfaced so the flow is testable.
  return {
    challengeId,
    method,
    email: dest,
    emailHint: maskDemoEmail(dest),
    delivered: false,
    devCode: code,
    expiresInSeconds: DEMO_2FA_ENROLL_TTL_MS / 1000,
  };
}

export async function demoResendTwoFactorEmail(challengeId: string) {
  await delay();
  ensureDemoSession();
  if (!demo2fa || demo2fa.challengeId !== challengeId || demo2fa.method !== 'email') {
    throw new Error('Start setup again — this request expired.');
  }
  const code = generateOtpCode();
  demo2fa = { ...demo2fa, code, attempts: 0, expiresAt: Date.now() + DEMO_2FA_ENROLL_TTL_MS };
  return { ok: true as const, delivered: false, devCode: code };
}

export async function demoVerifyTwoFactorEnrollment(body: { challengeId: string; code: string }) {
  await delay();
  ensureDemoSession();
  const tok = String(body?.code ?? '').trim();
  if (!demo2fa || demo2fa.challengeId !== body?.challengeId) throw new Error('Start setup again — this request expired.');
  if (demo2fa.expiresAt < Date.now()) {
    demo2fa = null;
    throw new Error('This code expired. Start setup again.');
  }
  if (demo2fa.attempts >= DEMO_2FA_MAX_ATTEMPTS) {
    demo2fa = null;
    throw new Error('Too many attempts. Start setup again.');
  }
  const ok =
    demo2fa.method === 'totp'
      ? await verifyTotp(demo2fa.secret!, tok)
      : /^\d{6}$/.test(tok) && tok === demo2fa.code;
  if (!ok) {
    demo2fa.attempts += 1;
    throw new Error('That code is not right. Try again.');
  }
  settings.twoFactorEnabled = true;
  settings.twoFactorMethod = demo2fa.method;
  settings.twoFactorEmail = demo2fa.method === 'email' ? demo2fa.email ?? null : null;
  const method = demo2fa.method;
  const emailHint = method === 'email' && settings.twoFactorEmail ? maskDemoEmail(settings.twoFactorEmail) : null;
  demo2fa = null;
  demoBackupCodes = genDemoBackupCodes();
  pushAudit('2fa_enabled', { method, email: method === 'email' ? settings.twoFactorEmail ?? undefined : undefined, backupCodesIssued: demoBackupCodes.length });
  return {
    ok: true as const,
    twoFactorEnabled: true,
    twoFactorMethod: method,
    twoFactorEmail: emailHint,
    backupCodes: [...demoBackupCodes],
    backupCodesRemaining: demoBackupCodes.length,
  };
}

export async function demoRegenerateBackupCodes() {
  await delay();
  ensureDemoSession();
  if (!settings.twoFactorEnabled) throw new Error('Turn on two-factor authentication first.');
  demoBackupCodes = genDemoBackupCodes();
  pushAudit('backup_codes_regenerate', { count: demoBackupCodes.length });
  return { ok: true as const, codes: [...demoBackupCodes], backupCodesRemaining: demoBackupCodes.length };
}

export async function demoDisableTwoFactor() {
  await delay();
  ensureDemoSession();
  settings.twoFactorEnabled = false;
  settings.twoFactorMethod = null;
  settings.twoFactorEmail = null;
  demoBackupCodes = [];
  demo2fa = null;
  pushAudit('2fa_disabled', {});
  return { ok: true as const, twoFactorEnabled: false };
}

/* ================= Account (personal) ================= */

export async function demoFetchOrganizerAccount() {
  await delay();
  ensureDemoSession();
  return {
    displayName: settings.displayName,
    email: settings.email,
    role: 'organizer',
    isRoot: true,
    organizationName: settings.organizationName,
    logoUrl: settings.logoUrl,
    publicProfileUrl: settings.publicProfileUrl,
    memberSince: settings.memberSince,
    security: demoSecurity(),
  };
}

export async function demoUpdateOrganizerAccount(body: { displayName?: string }) {
  await delay();
  ensureDemoSession();
  if (body.displayName == null || !String(body.displayName).trim()) throw new Error('Display name is required');
  settings.displayName = String(body.displayName).trim().slice(0, 255);
  pushAudit('account_update', { displayName: settings.displayName });
  return { ok: true as const, displayName: settings.displayName };
}

export async function demoUploadOrganizerLogo(file: File) {
  await delay();
  ensureDemoSession();
  const dataUrl = await readFileAsDataUrl(file);
  settings.logoUrl = dataUrl;
  pushAudit('logo_update', { name: file.name });
  return { url: dataUrl };
}

export async function demoRemoveOrganizerLogo() {
  await delay();
  ensureDemoSession();
  settings.logoUrl = null;
  pushAudit('logo_remove', {});
  return { ok: true as const };
}

export async function demoChangeOrganizerEmail(body: { currentPassword: string; newEmail: string }) {
  await delay();
  ensureDemoSession();
  if (!body.currentPassword || !body.newEmail) throw new Error('Current password and new email are required');
  const email = String(body.newEmail).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email address');
  if (body.currentPassword !== demoPassword) throw new Error('Password is incorrect');
  settings.email = email;
  pushAudit('email_change', { to: email });
  return { ok: true as const, email };
}

export async function demoFetchOrganizerSessions() {
  await delay();
  ensureDemoSession();
  return demoSessions.map((s) => ({ ...s }));
}

export async function demoRevokeOrganizerSession(id: string) {
  await delay();
  ensureDemoSession();
  const target = demoSessions.find((s) => s.id === id);
  if (!target) throw new Error('Session not found');
  if (target.current) throw new Error('Use Sign out to end the current session');
  demoSessions = demoSessions.filter((s) => s.id !== id);
  pushAudit('session_revoke', { current: false });
  return { ok: true as const };
}

export async function demoRevokeOtherOrganizerSessions() {
  await delay();
  ensureDemoSession();
  const revoked = demoSessions.filter((s) => !s.current).length;
  demoSessions = demoSessions.filter((s) => s.current);
  pushAudit('sessions_revoke_others', { revoked });
  return { ok: true as const, revoked };
}

export async function demoExportOrganizerData() {
  await delay();
  ensureDemoSession();
  pushAudit('account_export', { scope: 'organization' });
  return {
    exportedAt: new Date().toISOString(),
    organization: {
      id: 'demo-org',
      name: settings.organizationName,
      phone: settings.phone,
      website: settings.website,
      description: settings.description,
      city: settings.city,
      address: settings.address,
      socials: { ...settings.socials },
      logoUrl: settings.logoUrl,
      publicProfileUrl: settings.publicProfileUrl,
      memberSince: settings.memberSince,
    },
    notifications: { ...settings.notifications },
    team: team.map((t) => ({ id: t.id, email: t.email, displayName: t.displayName, role: t.role, isRoot: t.isRoot })),
    venues: venues.map((v) => ({ ...v })),
    events: events.map((e) => ({ ...e })),
    orders: orders.map((o) => ({ ...o })),
    installmentPlans: installmentPlans.map(mapDemoPlan),
    audit: auditLog.map((a) => ({ ...a })),
  };
}

export async function demoDeleteOrganizerAccount(body: { confirmName: string }) {
  await delay();
  ensureDemoSession();
  const confirm = String(body?.confirmName || '').trim();
  if (confirm.toLowerCase() !== settings.organizationName.trim().toLowerCase()) {
    throw new Error('Type the organization name exactly to confirm.');
  }
  pushAudit('account_delete', { scope: 'organization', org: settings.organizationName });
  // Reset the in-memory demo profile so a fresh session starts clean.
  settings = {
    organizationName: 'Tazaker Demo Org',
    displayName: 'Demo Organizer',
    email: ORGANIZER_DEMO_EMAIL,
    phone: '+961 1 000 000',
    website: 'https://tazaker.com',
    description: 'Demo organizer account — explore the panel with sample data.',
    city: 'Beirut',
    address: 'Beirut Digital District, Beirut',
    logoUrl: null,
    socials: { instagram: '', facebook: '', x: '', tiktok: '', youtube: '' },
    publicProfileUrl: null,
    memberSince: '2024-01-01T00:00:00.000Z',
    notifications: { emailOrders: true, smsOrders: false, emailMarketing: false },
    twoFactorEnabled: false,
    twoFactorMethod: null,
    twoFactorEmail: null,
    passwordChangedAt: null,
  };
  demoPassword = ORGANIZER_DEMO_PASSWORD;
  demo2fa = null;
  return { ok: true as const, scope: 'organization' as const };
}

export async function demoFetchOrganizerWallet() {
  await delay();
  ensureDemoSession();
  const gross = events.reduce((s, e) => s + (e.grossRevenue || 0), 0);
  const net = Math.round(gross * 0.95 * 100) / 100; // demo: 5% platform fee
  const prSales = prAllocations.reduce((s, a) => s + a.sold * a.unitPrice, 0);
  const prCommissionOwed = Math.round(prAllocations.reduce((s, a) => s + (a.sold * a.unitPrice * a.commission) / 100, 0) * 100) / 100;
  const cents = walletBaseCents - reservedWithdrawalCents();
  return { balance: cents / 100, balanceCents: cents, grossRevenue: gross, netRevenue: net, prSales, prCommissionOwed };
}

export async function demoFetchOrganizerOrders(eventId?: string) {
  await delay();
  ensureDemoSession();
  let rows = orders.map((o) => ({ ...o }));
  if (eventId) rows = rows.filter((o) => o.eventId === eventId);
  return rows;
}

export async function demoFetchRefundRequests() {
  await delay();
  ensureDemoSession();
  return refunds.map((r) => {
    const ev = events.find((e) => e.id === r.eventId);
    const order = orders.find((o) => o.id === r.orderId);
    return {
      ...r,
      eventTitle: ev?.title || 'Event',
      currency: 'USD',
      orderStatus: order?.status || 'confirmed',
    };
  });
}

export async function demoDecideRefund(id: string, action: 'approve' | 'deny') {
  await delay();
  ensureDemoSession();
  const r = refunds.find((x) => x.id === id);
  if (!r) throw new Error('Refund request not found');
  if (r.status !== 'pending') throw new Error(`Request already ${r.status}`);
  r.status = action === 'approve' ? 'approved' : 'denied';
  r.decidedAt = new Date().toISOString();
  // Demo is a single-organizer environment; the real API resolves decided_by → display_name.
  r.decidedBy = team[0]?.displayName || 'Demo Organizer';
  const order = orders.find((o) => o.id === r.orderId);
  if (order) {
    if (action === 'approve') {
      order.status = 'refunded';
    } else if (order.status === 'refund_requested') {
      // Deny only un-flags orders still awaiting a decision (parity with the real backend's
      // conditional UPDATE ... WHERE status='refund_requested'); never clobber other states.
      order.status = 'confirmed';
    }
  }
  pushAudit(action === 'approve' ? 'refund_approved' : 'refund_denied', {
    refundId: r.id, orderId: r.orderId, buyer: r.buyerName,
    event: events.find((e) => e.id === r.eventId)?.title, amount: r.amount,
  });
  return { ok: true as const, status: r.status };
}

/* ================= Installment plans ================= */

type InstallmentScheduleRow = {
  seq: number;
  amount: number;
  dueAt: string | null;
  paidAt: string | null;
  method?: string;
  note?: string;
};

type InstallmentPlanRow = {
  id: string;
  eventId: string;
  orderId?: string;
  buyerName: string;
  buyerEmail?: string;
  buyerPhone?: string;
  ticketTypeId: string;
  ticketTypeName: string;
  qty: number;
  seats: string[];
  currency: string;
  total: number;
  deposit: number;
  paid: number;
  installmentsTotal: number;
  installmentsPaid: number;
  cadenceDays: number;
  graceDays: number;
  nextDueAt: string | null;
  status: 'active' | 'completed' | 'defaulted' | 'cancelled';
  defaultedAt?: string;
  releasedQty: number;
  resalePrice?: number;
  resold: number;
  note?: string;
  createdAt: string;
  schedule: InstallmentScheduleRow[];
};

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

// Four seeded plans on the live demo event: on-track, overdue-in-grace,
// defaulted-with-resale, and fully paid — every state the UI can show.
const installmentPlans: InstallmentPlanRow[] = [
  {
    id: 'demo-ip-1',
    eventId: 'demo-ev-summer',
    buyerName: 'Dana T.',
    buyerEmail: 'dana@example.com',
    buyerPhone: '+961 70 111 222',
    ticketTypeId: 'ga-1',
    ticketTypeName: 'General Admission',
    qty: 2,
    seats: [],
    currency: 'USD',
    total: 100,
    deposit: 25,
    paid: 50,
    installmentsTotal: 3,
    installmentsPaid: 1,
    cadenceDays: 30,
    graceDays: 5,
    nextDueAt: daysFromNow(12),
    status: 'active',
    releasedQty: 0,
    resold: 0,
    createdAt: daysFromNow(-18),
    schedule: [
      { seq: 0, amount: 25, dueAt: null, paidAt: daysFromNow(-18), method: 'cash' },
      { seq: 1, amount: 25, dueAt: daysFromNow(-2), paidAt: daysFromNow(-3), method: 'cash' },
      { seq: 2, amount: 25, dueAt: daysFromNow(12), paidAt: null },
      { seq: 3, amount: 25, dueAt: daysFromNow(42), paidAt: null },
    ],
  },
  {
    id: 'demo-ip-2',
    eventId: 'demo-ev-summer',
    buyerName: 'Omar B.',
    buyerEmail: 'omar@example.com',
    ticketTypeId: 'ga-1',
    ticketTypeName: 'General Admission',
    qty: 4,
    seats: [],
    currency: 'USD',
    total: 200,
    deposit: 50,
    paid: 50,
    installmentsTotal: 3,
    installmentsPaid: 0,
    cadenceDays: 30,
    graceDays: 5,
    nextDueAt: daysFromNow(-2),
    status: 'active',
    releasedQty: 0,
    resold: 0,
    createdAt: daysFromNow(-32),
    schedule: [
      { seq: 0, amount: 50, dueAt: null, paidAt: daysFromNow(-32), method: 'card' },
      { seq: 1, amount: 50, dueAt: daysFromNow(-2), paidAt: null },
      { seq: 2, amount: 50, dueAt: daysFromNow(28), paidAt: null },
      { seq: 3, amount: 50, dueAt: daysFromNow(58), paidAt: null },
    ],
  },
  {
    id: 'demo-ip-3',
    eventId: 'demo-ev-summer',
    buyerName: 'Rita S.',
    buyerEmail: 'rita@example.com',
    ticketTypeId: 'ga-1',
    ticketTypeName: 'General Admission',
    qty: 1,
    seats: ['T1'],
    currency: 'USD',
    total: 300,
    deposit: 75,
    paid: 75,
    installmentsTotal: 3,
    installmentsPaid: 0,
    cadenceDays: 30,
    graceDays: 5,
    nextDueAt: null,
    status: 'defaulted',
    defaultedAt: daysFromNow(-6),
    releasedQty: 1,
    resalePrice: 350,
    resold: 1,
    note: 'VIP table T1 — released after the first installment was missed.',
    createdAt: daysFromNow(-48),
    schedule: [
      { seq: 0, amount: 75, dueAt: null, paidAt: daysFromNow(-48), method: 'cash' },
      { seq: 1, amount: 75, dueAt: daysFromNow(-11), paidAt: null },
      { seq: 2, amount: 75, dueAt: daysFromNow(19), paidAt: null },
      { seq: 3, amount: 75, dueAt: daysFromNow(49), paidAt: null },
    ],
  },
  {
    id: 'demo-ip-4',
    eventId: 'demo-ev-summer',
    buyerName: 'Hadi F.',
    buyerEmail: 'hadi@example.com',
    ticketTypeId: 'ga-1',
    ticketTypeName: 'General Admission',
    qty: 2,
    seats: [],
    currency: 'USD',
    total: 100,
    deposit: 25,
    paid: 100,
    installmentsTotal: 3,
    installmentsPaid: 3,
    cadenceDays: 30,
    graceDays: 5,
    nextDueAt: null,
    status: 'completed',
    releasedQty: 0,
    resold: 0,
    createdAt: daysFromNow(-70),
    schedule: [
      { seq: 0, amount: 25, dueAt: null, paidAt: daysFromNow(-70), method: 'cash' },
      { seq: 1, amount: 25, dueAt: daysFromNow(-40), paidAt: daysFromNow(-41), method: 'cash' },
      { seq: 2, amount: 25, dueAt: daysFromNow(-10), paidAt: daysFromNow(-12), method: 'transfer' },
      { seq: 3, amount: 25, dueAt: daysFromNow(20), paidAt: daysFromNow(-5), method: 'cash', note: 'Paid early' },
    ],
  },
];

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Same lazy sweep as the server: past-grace active plans default and release their spots. */
function demoSweepInstallments(): void {
  const now = Date.now();
  for (const p of installmentPlans) {
    if (p.status !== 'active' || !p.nextDueAt) continue;
    const graceEnd = new Date(p.nextDueAt).getTime() + p.graceDays * 86400000;
    if (graceEnd < now) {
      p.status = 'defaulted';
      p.defaultedAt = new Date().toISOString();
      p.releasedQty = p.qty;
      pushAudit('installment_plan_default', {
        id: p.id, buyer: p.buyerName, type: p.ticketTypeName, qty: p.qty, paid: p.paid, total: p.total, auto: true,
      });
    }
  }
}

/** Derived fields the API computes server-side (overdue flags, titles, remaining). */
function mapDemoPlan(p: InstallmentPlanRow) {
  const now = Date.now();
  const due = p.nextDueAt ? new Date(p.nextDueAt).getTime() : null;
  const overdue = p.status === 'active' && due != null && due < now;
  return {
    ...p,
    seats: [...p.seats],
    schedule: p.schedule.map((s) => ({ ...s })),
    eventTitle: events.find((e) => e.id === p.eventId)?.title || 'Event',
    remaining: Math.max(0, round2(p.total - p.paid)),
    overdue,
    daysOverdue: overdue ? Math.floor((now - (due as number)) / 86400000) : 0,
    graceEndsAt: overdue ? new Date((due as number) + p.graceDays * 86400000).toISOString() : null,
  };
}

export async function demoFetchInstallmentPlans(filter?: { eventId?: string; status?: string }) {
  await delay();
  ensureDemoSession();
  demoSweepInstallments();
  let rows = [...installmentPlans];
  if (filter?.eventId && filter.eventId !== 'all') rows = rows.filter((p) => p.eventId === filter.eventId);
  if (filter?.status && filter.status !== 'all') rows = rows.filter((p) => p.status === filter.status);
  return rows.map(mapDemoPlan);
}

export async function demoCreateInstallmentPlan(body: {
  eventId: string;
  ticketTypeId: string;
  qty?: number;
  seats?: string[];
  buyerName: string;
  buyerEmail?: string;
  buyerPhone?: string;
  depositPct?: number;
  installments?: number;
  cadenceDays?: number;
  graceDays?: number;
  firstDueAt?: string;
  totalOverride?: number;
  method?: string;
  note?: string;
}) {
  await delay();
  ensureDemoSession();
  const ev = events.find((e) => e.id === body.eventId);
  if (!ev) throw new Error('Event not found');
  const tickets = (Array.isArray(ev.wizard.tickets) ? ev.wizard.tickets : []) as {
    id?: string; name?: string; price?: number;
    installments?: { depositPct?: number; count?: number; cadenceDays?: number; graceDays?: number };
  }[];
  const idx = tickets.findIndex((t, i) => String(t.id ?? i + 1) === String(body.ticketTypeId));
  if (idx === -1) throw new Error(`Ticket type not found on "${ev.title}"`);
  const t = tickets[idx];
  const seats = (body.seats || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 500);
  const qty = seats.length ? seats.length : Math.max(1, Math.floor(Number(body.qty) || 1));
  const buyerName = String(body.buyerName || '').trim();
  if (!buyerName) throw new Error('Buyer name is required');

  const cfg = t.installments || {};
  const clamp = (v: unknown, def: number, min: number, max: number) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  const depositPct = clamp(body.depositPct, clamp(cfg.depositPct, 25, 5, 95), 5, 95);
  const count = clamp(body.installments, clamp(cfg.count, 3, 1, 12), 1, 12);
  const cadenceDays = clamp(body.cadenceDays, clamp(cfg.cadenceDays, 30, 1, 90), 1, 90);
  const graceDays = clamp(body.graceDays, clamp(cfg.graceDays, 5, 0, 30), 0, 30);

  const total = Number(body.totalOverride) > 0 ? round2(Number(body.totalOverride)) : round2((Number(t.price) || 0) * qty);
  if (!total) throw new Error('Plan total must be greater than zero');
  const deposit = round2((total * depositPct) / 100);
  const chunk = round2((total - deposit) / count);
  const firstDue = body.firstDueAt && !Number.isNaN(new Date(body.firstDueAt).getTime())
    ? new Date(body.firstDueAt)
    : new Date(Date.now() + cadenceDays * 86400000);

  const schedule: InstallmentScheduleRow[] = [
    { seq: 0, amount: deposit, dueAt: null, paidAt: new Date().toISOString(), method: body.method || 'cash' },
  ];
  for (let i = 1; i <= count; i++) {
    const amount = i === count ? round2(total - deposit - chunk * (count - 1)) : chunk;
    schedule.push({ seq: i, amount, dueAt: new Date(firstDue.getTime() + (i - 1) * cadenceDays * 86400000).toISOString(), paidAt: null });
  }

  const plan: InstallmentPlanRow = {
    id: `demo-ip-${crypto.randomUUID().slice(0, 8)}`,
    eventId: ev.id,
    buyerName,
    buyerEmail: body.buyerEmail?.trim() || undefined,
    buyerPhone: body.buyerPhone?.trim() || undefined,
    ticketTypeId: String(t.id ?? idx + 1),
    ticketTypeName: String(t.name || 'General'),
    qty,
    seats,
    currency: 'USD',
    total,
    deposit,
    paid: deposit,
    installmentsTotal: count,
    installmentsPaid: 0,
    cadenceDays,
    graceDays,
    nextDueAt: firstDue.toISOString(),
    status: 'active',
    releasedQty: 0,
    resold: 0,
    note: body.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
    schedule,
  };
  installmentPlans.unshift(plan);
  pushAudit('installment_plan_create', {
    id: plan.id, buyer: buyerName, event: ev.title, type: plan.ticketTypeName, qty,
    total, deposit, installments: count,
  });
  return mapDemoPlan(plan);
}

export async function demoRecordInstallmentPayment(id: string, body?: { amount?: number; method?: string; note?: string }) {
  await delay();
  ensureDemoSession();
  const p = installmentPlans.find((x) => x.id === id);
  if (!p) throw new Error('Installment plan not found');
  if (p.status !== 'active') throw new Error(`Plan is ${p.status} — no payments can be recorded`);
  const next = p.schedule.find((s) => !s.paidAt);
  if (!next) throw new Error('Nothing left to pay on this plan');
  if (Number(body?.amount) > 0) next.amount = round2(Number(body!.amount));
  next.paidAt = new Date().toISOString();
  next.method = body?.method || 'cash';
  if (body?.note) next.note = String(body.note).slice(0, 255);
  p.paid = round2(p.schedule.reduce((s, x) => s + (x.paidAt ? x.amount : 0), 0));
  p.installmentsPaid = p.schedule.filter((s) => s.seq > 0 && s.paidAt).length;
  const upcoming = p.schedule.find((s) => !s.paidAt);
  p.nextDueAt = upcoming?.dueAt ?? null;
  if (!upcoming) p.status = 'completed';
  pushAudit('installment_payment_record', {
    id: p.id, buyer: p.buyerName, event: events.find((e) => e.id === p.eventId)?.title,
    seq: next.seq, amount: next.amount, method: next.method, completed: p.status === 'completed',
  });
  return mapDemoPlan(p);
}

export async function demoExtendInstallmentDue(id: string, days: number) {
  await delay();
  ensureDemoSession();
  const p = installmentPlans.find((x) => x.id === id);
  if (!p) throw new Error('Installment plan not found');
  if (p.status !== 'active') throw new Error(`Plan is ${p.status} — nothing to extend`);
  const d = Math.floor(Number(days));
  if (!Number.isFinite(d) || d < 1 || d > 60) throw new Error('Extension must be between 1 and 60 days');
  for (const s of p.schedule) {
    if (!s.paidAt && s.dueAt) s.dueAt = new Date(new Date(s.dueAt).getTime() + d * 86400000).toISOString();
  }
  if (p.nextDueAt) p.nextDueAt = new Date(new Date(p.nextDueAt).getTime() + d * 86400000).toISOString();
  pushAudit('installment_due_extend', {
    id: p.id, buyer: p.buyerName, event: events.find((e) => e.id === p.eventId)?.title, days: d,
  });
  return mapDemoPlan(p);
}

export async function demoCancelInstallmentPlan(id: string, reason?: string) {
  await delay();
  ensureDemoSession();
  const p = installmentPlans.find((x) => x.id === id);
  if (!p) throw new Error('Installment plan not found');
  if (p.status !== 'active') throw new Error(`Plan is already ${p.status}`);
  p.status = 'cancelled';
  p.releasedQty = p.qty;
  p.nextDueAt = null;
  pushAudit('installment_plan_cancel', {
    id: p.id, buyer: p.buyerName, event: events.find((e) => e.id === p.eventId)?.title,
    type: p.ticketTypeName, qty: p.qty, paid: p.paid, reason: reason ? String(reason).slice(0, 255) : undefined,
  });
  return mapDemoPlan(p);
}

export async function demoDefaultInstallmentPlan(id: string) {
  await delay();
  ensureDemoSession();
  const p = installmentPlans.find((x) => x.id === id);
  if (!p) throw new Error('Installment plan not found');
  if (p.status !== 'active') throw new Error(`Plan is already ${p.status}`);
  p.status = 'defaulted';
  p.defaultedAt = new Date().toISOString();
  p.releasedQty = p.qty;
  pushAudit('installment_plan_default', {
    id: p.id, buyer: p.buyerName, event: events.find((e) => e.id === p.eventId)?.title,
    type: p.ticketTypeName, qty: p.qty, paid: p.paid, total: p.total, auto: false,
  });
  return mapDemoPlan(p);
}

export async function demoRecordInstallmentResale(id: string, body: { qty: number; price?: number }) {
  await delay();
  ensureDemoSession();
  const p = installmentPlans.find((x) => x.id === id);
  if (!p) throw new Error('Installment plan not found');
  if (p.status !== 'defaulted' && p.status !== 'cancelled') {
    throw new Error('Only released (defaulted/cancelled) plans can record resales');
  }
  const qty = Math.floor(Number(body.qty));
  if (!Number.isFinite(qty) || qty < 0 || qty > p.qty) throw new Error(`Resold count must be between 0 and ${p.qty}`);
  p.resold = qty;
  if (Number(body.price) > 0) p.resalePrice = round2(Number(body.price));
  pushAudit('installment_resale_record', {
    id: p.id, event: events.find((e) => e.id === p.eventId)?.title, type: p.ticketTypeName,
    resold: qty, price: p.resalePrice,
  });
  return mapDemoPlan(p);
}

export async function demoFetchOrganizerVenues() {
  await delay();
  ensureDemoSession();
  return venues.map((v) => ({ ...v }));
}

export async function demoCreateOrganizerVenue(body: { name: string; address?: string; city?: string; lat?: number; lng?: number }) {
  await delay();
  ensureDemoSession();
  const id = crypto.randomUUID();
  venues.push({ id, name: body.name, address: body.address, city: body.city, lat: body.lat, lng: body.lng });
  pushAudit('venue_create', { id, name: body.name });
  return { id };
}

export async function demoUpdateOrganizerVenue(
  id: string,
  body: { name: string; address?: string; city?: string; lat?: number; lng?: number }
) {
  await delay();
  ensureDemoSession();
  const v = venues.find((x) => x.id === id);
  if (!v) throw new Error('Venue not found');
  v.name = body.name;
  v.address = body.address;
  v.city = body.city;
  v.lat = body.lat;
  v.lng = body.lng;
  pushAudit('venue_update', { id, name: body.name });
  return { ok: true as const };
}

export async function demoDeleteOrganizerVenue(id: string) {
  await delay();
  ensureDemoSession();
  const idx = venues.findIndex((x) => x.id === id);
  if (idx === -1) throw new Error('Venue not found');
  // Parity with the real backend: refuse to delete a venue still referenced by events.
  const inUse = events.filter((e) => e.venue === venues[idx].name).length;
  if (inUse > 0) {
    throw new Error(`“${venues[idx].name}” is used by ${inUse} event${inUse === 1 ? '' : 's'}. Reassign or remove ${inUse === 1 ? 'it' : 'them'} first.`);
  }
  const [removed] = venues.splice(idx, 1);
  pushAudit('venue_delete', { id, name: removed.name });
  return { ok: true as const };
}

export async function demoLogoutOrganizerSession() {
  await delay();
  pushAudit('logout', { email: ORGANIZER_DEMO_EMAIL });
  return { ok: true as const };
}

/* =====================================================================================
 * Attendees & check-in — demo parity
 * In demo mode these previously had no backend, so the Attendees page, manual check-in,
 * QR/code scanning, the recent-checkins feed, and scanner management all dead-ended.
 * ===================================================================================== */

type AttendeeRow = {
  id: string;
  orderId: string;
  name: string;
  email: string;
  phone: string;
  eventId: string;
  ticketType: string;
  quantity: number;
  ticketCode: string;
  checkedIn: boolean;
  checkInTime: string | null;
  gender?: string | null;
};

// Seeded against the live demo event; a believable sample (not all 142) with a mix of
// checked-in / not, so the toggle, the "already checked in" path, and code scanning all work.
const attendees: AttendeeRow[] = [
  { id: 'demo-at-1', orderId: 'demo-ord-1', name: 'Sara M.', email: 'sara@example.com', phone: '+961 70 100 001', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 2, ticketCode: 'TZ-DEMO-1001', checkedIn: true, checkInTime: '2025-07-15T20:12:00.000Z', gender: null },
  { id: 'demo-at-2', orderId: 'demo-ord-2', name: 'Karim H.', email: 'karim@example.com', phone: '+961 70 100 002', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 3, ticketCode: 'TZ-DEMO-1002', checkedIn: true, checkInTime: '2025-07-15T20:20:00.000Z', gender: null },
  { id: 'demo-at-3', orderId: 'demo-ord-3', name: 'Layla A.', email: 'layla@example.com', phone: '+961 70 100 003', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 1, ticketCode: 'TZ-DEMO-1003', checkedIn: false, checkInTime: null, gender: null },
  { id: 'demo-at-4', orderId: 'demo-ord-6', name: 'Rami F.', email: 'rami@example.com', phone: '+961 70 100 004', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 2, ticketCode: 'TZ-DEMO-1004', checkedIn: false, checkInTime: null, gender: null },
  { id: 'demo-at-5', orderId: 'demo-ord-7', name: 'Hala B.', email: 'hala@example.com', phone: '+961 70 100 005', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 1, ticketCode: 'TZ-DEMO-1005', checkedIn: true, checkInTime: '2025-07-15T21:02:00.000Z', gender: null },
  { id: 'demo-at-6', orderId: 'demo-ord-8', name: 'Omar Z.', email: 'omar@example.com', phone: '+961 70 100 006', eventId: 'demo-ev-summer', ticketType: 'General Admission', quantity: 4, ticketCode: 'TZ-DEMO-1006', checkedIn: false, checkInTime: null, gender: null },
];

type RecentCheckinRow = { id: string; orderId: string; eventId: string; buyerName: string; qty: number; source: string; time: string };
let recentCheckins: RecentCheckinRow[] = [
  { id: 'demo-rc-1', orderId: 'demo-ord-7', eventId: 'demo-ev-summer', buyerName: 'Hala B.', qty: 1, source: 'web', time: '2025-07-15T21:02:00.000Z' },
  { id: 'demo-rc-2', orderId: 'demo-ord-2', eventId: 'demo-ev-summer', buyerName: 'Karim H.', qty: 3, source: 'scanner', time: '2025-07-15T20:20:00.000Z' },
  { id: 'demo-rc-3', orderId: 'demo-ord-1', eventId: 'demo-ev-summer', buyerName: 'Sara M.', qty: 2, source: 'web', time: '2025-07-15T20:12:00.000Z' },
];
let nextRecentId = 4;

type ScannerRow = { id: string; name: string; eventId?: string; tag: string; status: string; scans: number; lastActive: string | null };
const scanners: ScannerRow[] = [
  { id: 'demo-sc-1', name: 'Main Gate', eventId: 'demo-ev-summer', tag: 'gate-a', status: 'active', scans: 64, lastActive: '2025-07-15T21:05:00.000Z' },
  { id: 'demo-sc-2', name: 'VIP Entrance', eventId: 'demo-ev-summer', tag: 'vip', status: 'active', scans: 18, lastActive: '2025-07-15T20:40:00.000Z' },
];

function attendeeView(a: AttendeeRow) {
  return {
    id: a.id,
    orderId: a.orderId,
    name: a.name,
    email: a.email,
    phone: a.phone,
    eventId: a.eventId,
    eventTitle: events.find((e) => e.id === a.eventId)?.title || 'Event',
    ticketType: a.ticketType,
    quantity: a.quantity,
    ticketCode: a.ticketCode,
    checkedIn: a.checkedIn,
    checkInTime: a.checkInTime,
    gender: a.gender ?? null,
  };
}

function scannerView(s: ScannerRow) {
  return {
    id: s.id,
    name: s.name,
    eventId: s.eventId,
    event: events.find((e) => e.id === s.eventId)?.title || 'All events',
    tag: s.tag,
    status: s.status,
    scans: s.scans,
    lastActive: s.lastActive,
  };
}

function pushRecentCheckin(a: AttendeeRow, source: string) {
  recentCheckins.unshift({
    id: `demo-rc-${nextRecentId++}`,
    orderId: a.orderId,
    eventId: a.eventId,
    buyerName: a.name,
    qty: a.quantity,
    source,
    time: new Date().toISOString(),
  });
  if (recentCheckins.length > 100) recentCheckins = recentCheckins.slice(0, 100);
}

export async function demoFetchOrganizerAttendees(eventId?: string) {
  await delay();
  ensureDemoSession();
  let rows = attendees.map(attendeeView);
  if (eventId && eventId !== 'all') rows = rows.filter((a) => a.eventId === eventId);
  return rows;
}

export async function demoSetAttendeeCheckin(orderId: string, checked: boolean) {
  await delay();
  ensureDemoSession();
  const a = attendees.find((x) => x.orderId === orderId);
  if (!a) throw new Error('Attendee not found');
  const wasChecked = a.checkedIn;
  a.checkedIn = checked;
  a.checkInTime = checked ? new Date().toISOString() : null;
  if (checked && !wasChecked) pushRecentCheckin(a, 'manual');
  // Action names mirror the real backend exactly (checkin / checkin_undo / checkin_duplicate).
  const action = checked ? (wasChecked ? 'checkin_duplicate' : 'checkin') : 'checkin_undo';
  pushAudit(action, {
    orderId, eventId: a.eventId, buyer: a.name, event: events.find((e) => e.id === a.eventId)?.title,
    qty: a.quantity, source: 'manual', scannerId: null,
  });
  return { ok: true as const, checkedIn: a.checkedIn, duplicate: checked && wasChecked };
}

export async function demoCheckinByCode(code: string, scannerId?: string) {
  await delay();
  ensureDemoSession();
  const norm = String(code || '').trim().toLowerCase();
  if (!norm) throw new Error('Enter a ticket code');
  const a =
    attendees.find((x) => x.ticketCode.toLowerCase() === norm) ||
    attendees.find((x) => x.orderId.toLowerCase() === norm);
  if (!a) throw new Error('Ticket not found');
  const duplicate = a.checkedIn;
  if (!duplicate) {
    a.checkedIn = true;
    a.checkInTime = new Date().toISOString();
    pushRecentCheckin(a, scannerId === 'web' ? 'web' : 'scanner');
    const sc = scanners.find((s) => s.id === scannerId);
    if (sc) {
      sc.scans += 1;
      sc.lastActive = new Date().toISOString();
    }
    pushAudit('checkin', {
      orderId: a.orderId, eventId: a.eventId, buyer: a.name, event: events.find((e) => e.id === a.eventId)?.title,
      qty: a.quantity, source: 'scanner', scannerId: scannerId && scannerId !== 'web' ? scannerId : null,
    });
  }
  return {
    ok: true as const,
    duplicate,
    order: {
      id: a.orderId,
      buyerName: a.name,
      eventId: a.eventId,
      eventTitle: events.find((e) => e.id === a.eventId)?.title || 'Event',
      ticketType: a.ticketType,
      quantity: a.quantity,
      status: 'confirmed',
    },
  };
}

export async function demoFetchRecentCheckins() {
  await delay();
  ensureDemoSession();
  return recentCheckins.map((r) => ({
    ...r,
    eventTitle: events.find((e) => e.id === r.eventId)?.title || 'Event',
  }));
}

export async function demoFetchScanners() {
  await delay();
  ensureDemoSession();
  return scanners.map(scannerView);
}

export async function demoCreateScanner(body: { name: string; eventId?: string; tag?: string }) {
  await delay();
  ensureDemoSession();
  const id = crypto.randomUUID();
  scanners.push({
    id,
    name: body.name,
    eventId: body.eventId,
    tag: body.tag || 'gate',
    status: 'active',
    scans: 0,
    lastActive: null,
  });
  pushAudit('scanner_create', { id, name: body.name });
  return { id };
}

export async function demoDeleteScanner(id: string) {
  await delay();
  ensureDemoSession();
  const idx = scanners.findIndex((s) => s.id === id);
  if (idx === -1) throw new Error('Scanner not found');
  const [removed] = scanners.splice(idx, 1);
  pushAudit('scanner_delete', { id, name: removed.name });
  return { ok: true as const };
}

/* =====================================================================================
 * PR — accounts, links, inventory allocations (demo parity)
 * ===================================================================================== */

type PrAccountRow = { id: string; name: string; email: string; status: string; tags: string[] };
type PrLinkRow = { id: string; code: string; name: string; accountId: string; eventId?: string; commission: number; quota: number; sold: number; expiry: string; active: boolean; tags: string[] };
type PrAllocationRow = { id: string; accountId: string; linkId?: string; eventId: string; ticketTypeId: string; ticketTypeName: string; unitPrice: number; qty: number; sold: number; commission: number; seats: string[]; status: 'active' | 'closed'; createdAt: string };

const prAccounts: PrAccountRow[] = [
  { id: 'demo-pr-1', name: 'Ziad Nightlife', email: 'ziad@promo.com', status: 'active', tags: ['nightlife'] },
  { id: 'demo-pr-2', name: 'Campus Crew', email: 'crew@promo.com', status: 'active', tags: ['students'] },
];
const prLinks: PrLinkRow[] = [
  { id: 'demo-prl-1', code: 'ZIAD10', name: 'Ziad — GA', accountId: 'demo-pr-1', eventId: 'demo-ev-summer', commission: 10, quota: 50, sold: 18, expiry: '', active: true, tags: [] },
  { id: 'demo-prl-2', code: 'CAMPUS5', name: 'Campus — GA', accountId: 'demo-pr-2', eventId: 'demo-ev-summer', commission: 5, quota: 40, sold: 12, expiry: '', active: true, tags: [] },
];
const prAllocations: PrAllocationRow[] = [
  { id: 'demo-pra-1', accountId: 'demo-pr-1', linkId: 'demo-prl-1', eventId: 'demo-ev-summer', ticketTypeId: 'ga-1', ticketTypeName: 'General Admission', unitPrice: 50, qty: 50, sold: 18, commission: 10, seats: [], status: 'active', createdAt: '2025-05-20T10:00:00.000Z' },
  { id: 'demo-pra-2', accountId: 'demo-pr-2', linkId: 'demo-prl-2', eventId: 'demo-ev-summer', ticketTypeId: 'ga-1', ticketTypeName: 'General Admission', unitPrice: 50, qty: 40, sold: 12, commission: 5, seats: [], status: 'active', createdAt: '2025-05-22T10:00:00.000Z' },
];
const prCounters = { acct: 3, link: 3, alloc: 3 };

function eventTitleOf(id?: string) {
  return events.find((e) => e.id === id)?.title || '';
}

function prLinkView(l: PrLinkRow) {
  return {
    id: l.id,
    code: l.code,
    name: l.name,
    accountName: prAccounts.find((a) => a.id === l.accountId)?.name,
    eventId: l.eventId,
    eventTitle: eventTitleOf(l.eventId),
    commission: l.commission,
    quota: l.quota,
    sold: l.sold,
    expiry: l.expiry,
    active: l.active,
    tags: [...l.tags],
    url: l.code ? `https://tazaker.com/e/${l.eventId}?pr=${l.code}` : undefined,
  };
}

function prAllocationView(a: PrAllocationRow) {
  const ev = events.find((e) => e.id === a.eventId);
  const remaining = Math.max(0, a.qty - a.sold);
  const value = a.qty * a.unitPrice;
  const soldValue = a.sold * a.unitPrice;
  return {
    id: a.id,
    accountId: a.accountId,
    accountName: prAccounts.find((p) => p.id === a.accountId)?.name || 'PR',
    linkId: a.linkId,
    linkCode: prLinks.find((l) => l.id === a.linkId)?.code,
    eventId: a.eventId,
    eventTitle: ev?.title || 'Event',
    eventStatus: ev?.status,
    ticketingMode: (ev?.ticketingMode === 'seat-map' ? 'seat-map' : 'normal') as 'normal' | 'seat-map',
    ticketTypeId: a.ticketTypeId,
    ticketTypeName: a.ticketTypeName,
    unitPrice: a.unitPrice,
    qty: a.qty,
    sold: a.sold,
    remaining,
    commission: a.commission,
    value,
    soldValue,
    commissionOwed: Math.round(soldValue * a.commission) / 100,
    seats: [...a.seats],
    status: a.status,
    createdAt: a.createdAt,
  };
}

function prAccountView(acc: PrAccountRow) {
  const links = prLinks.filter((l) => l.accountId === acc.id);
  const allocs = prAllocations.filter((a) => a.accountId === acc.id);
  const ticketsAllocated = allocs.reduce((s, a) => s + a.qty, 0);
  const ticketsSold = allocs.reduce((s, a) => s + a.sold, 0);
  const commissionOwed = allocs.reduce((s, a) => s + (a.sold * a.unitPrice * a.commission) / 100, 0);
  const byEvent = new Map<string, number>();
  for (const a of allocs) byEvent.set(a.eventId, (byEvent.get(a.eventId) || 0) + a.sold);
  let topEvent = '';
  let top = -1;
  for (const [evId, sold] of byEvent) if (sold > top) { top = sold; topEvent = eventTitleOf(evId); }
  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    activeLinks: links.filter((l) => l.active).length,
    ticketsAllocated,
    ticketsSold,
    commissionOwed: Math.round(commissionOwed * 100) / 100,
    topEvent,
    status: acc.status,
    tags: [...acc.tags],
  };
}

export async function demoFetchPrAccounts() {
  await delay();
  ensureDemoSession();
  return prAccounts.map(prAccountView);
}

export async function demoCreatePrAccount(body: { name: string; email?: string; tags?: string[] }) {
  await delay();
  ensureDemoSession();
  if (!body.name?.trim()) throw new Error('Name is required');
  const id = `demo-pr-${prCounters.acct++}`;
  prAccounts.push({ id, name: body.name.trim(), email: body.email || '', status: 'active', tags: body.tags || [] });
  pushAudit('pr_account_create', { id, name: body.name });
  return { id };
}

export async function demoPatchPrAccount(id: string, body: { status?: string; tags?: string[] }) {
  await delay();
  ensureDemoSession();
  const acc = prAccounts.find((a) => a.id === id);
  if (!acc) throw new Error('PR account not found');
  if (body.status !== undefined) acc.status = body.status;
  if (body.tags !== undefined) acc.tags = body.tags;
  pushAudit('pr_account_update', { id, status: acc.status });
  return { ok: true as const };
}

export async function demoDeletePrAccount(id: string) {
  await delay();
  ensureDemoSession();
  const idx = prAccounts.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('PR account not found');
  const [removed] = prAccounts.splice(idx, 1);
  for (let i = prLinks.length - 1; i >= 0; i--) if (prLinks[i].accountId === id) prLinks.splice(i, 1);
  for (let i = prAllocations.length - 1; i >= 0; i--) if (prAllocations[i].accountId === id) prAllocations.splice(i, 1);
  pushAudit('pr_account_delete', { id, name: removed.name });
  return { ok: true as const };
}

export async function demoFetchPrLinks(eventId?: string) {
  await delay();
  ensureDemoSession();
  let rows = prLinks.map(prLinkView);
  if (eventId && eventId !== 'all') rows = rows.filter((l) => l.eventId === eventId);
  return rows;
}

export async function demoCreatePrLink(body: { name: string; eventId?: string; prAccountId?: string; commission?: number; quota?: number; expiry?: string; tags?: string[] }) {
  await delay();
  ensureDemoSession();
  const id = `demo-prl-${prCounters.link++}`;
  const code = `PR${Math.abs(hashCode(id + body.name)).toString(36).slice(0, 6).toUpperCase()}`;
  prLinks.push({
    id,
    code,
    name: body.name,
    accountId: body.prAccountId || prAccounts[0]?.id || 'demo-pr-1',
    eventId: body.eventId,
    commission: clampNum(body.commission, 0, 100, 10),
    quota: Math.max(0, Math.floor(Number(body.quota) || 0)),
    sold: 0,
    expiry: body.expiry || '',
    active: true,
    tags: body.tags || [],
  });
  pushAudit('pr_link_create', { id, code, name: body.name });
  return { id, code };
}

export async function demoPatchPrLink(id: string, body: { active?: boolean; tags?: string[] }) {
  await delay();
  ensureDemoSession();
  const l = prLinks.find((x) => x.id === id);
  if (!l) throw new Error('PR link not found');
  if (body.active !== undefined) l.active = body.active;
  if (body.tags !== undefined) l.tags = body.tags;
  pushAudit('pr_link_update', { id, active: l.active });
  return { ok: true as const };
}

export async function demoDeletePrLink(id: string) {
  await delay();
  ensureDemoSession();
  const idx = prLinks.findIndex((x) => x.id === id);
  if (idx === -1) throw new Error('PR link not found');
  const [removed] = prLinks.splice(idx, 1);
  pushAudit('pr_link_delete', { id, code: removed.code });
  return { ok: true as const };
}

export async function demoFetchPrAllocations(filter?: { accountId?: string; eventId?: string }) {
  await delay();
  ensureDemoSession();
  let rows = prAllocations.map(prAllocationView);
  if (filter?.accountId) rows = rows.filter((a) => a.accountId === filter.accountId);
  if (filter?.eventId && filter.eventId !== 'all') rows = rows.filter((a) => a.eventId === filter.eventId);
  return rows;
}

export async function demoCreatePrAllocations(body: {
  prAccountId?: string;
  newAccountName?: string;
  commission?: number;
  expiry?: string;
  createLinks?: boolean;
  items: { eventId: string; ticketTypeId: string; qty?: number; seats?: string[] }[];
}) {
  await delay();
  ensureDemoSession();
  let accountId = body.prAccountId;
  if (!accountId) {
    if (!body.newAccountName?.trim()) throw new Error('Pick a PR account or name a new one');
    accountId = `demo-pr-${prCounters.acct++}`;
    prAccounts.push({ id: accountId, name: body.newAccountName.trim(), email: '', status: 'active', tags: [] });
  }
  const commission = clampNum(body.commission, 0, 100, 10);
  const created: { id: string; eventId: string; ticketTypeId: string; qty: number }[] = [];
  const links: { eventId: string; id: string; code: string }[] = [];
  for (const item of body.items || []) {
    const ev = events.find((e) => e.id === item.eventId);
    if (!ev) throw new Error('Event not found');
    const tt = (ev.wizard?.tickets as { id?: string; name?: string; price?: number; capacity?: number }[] | undefined)?.find((t) => t.id === item.ticketTypeId);
    const seats = item.seats || [];
    const qty = seats.length > 0 ? seats.length : Math.max(0, Math.floor(Number(item.qty) || 0));
    // Guard: an allocation can't exceed the ticket type's remaining capacity (parity with real-backend intent).
    const capacity = Number(tt?.capacity) || 0;
    const already = prAllocations
      .filter((a) => a.eventId === item.eventId && a.ticketTypeId === item.ticketTypeId && a.status === 'active')
      .reduce((s, a) => s + a.qty, 0);
    if (capacity > 0 && already + qty > capacity) {
      throw new Error(`Allocation exceeds remaining capacity for ${tt?.name || 'ticket'} (${Math.max(0, capacity - already)} left)`);
    }
    const id = `demo-pra-${prCounters.alloc++}`;
    let linkId: string | undefined;
    if (body.createLinks) {
      const linkRes = await demoCreatePrLink({ name: `${prAccounts.find((a) => a.id === accountId)?.name || 'PR'} — ${tt?.name || 'GA'}`, eventId: item.eventId, prAccountId: accountId, commission, quota: qty, expiry: body.expiry });
      linkId = linkRes.id;
      links.push({ eventId: item.eventId, id: linkRes.id, code: linkRes.code });
    }
    prAllocations.push({
      id,
      accountId,
      linkId,
      eventId: item.eventId,
      ticketTypeId: item.ticketTypeId,
      ticketTypeName: tt?.name || 'General Admission',
      unitPrice: Number(tt?.price) || 0,
      qty,
      sold: 0,
      commission,
      seats,
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    created.push({ id, eventId: item.eventId, ticketTypeId: item.ticketTypeId, qty });
  }
  pushAudit('pr_allocation_create', { accountId, count: created.length });
  return { accountId, created, links };
}

export async function demoPatchPrAllocation(id: string, body: { sold?: number; status?: 'active' | 'closed' }) {
  await delay();
  ensureDemoSession();
  const a = prAllocations.find((x) => x.id === id);
  if (!a) throw new Error('Allocation not found');
  if (body.sold !== undefined) a.sold = Math.min(a.qty, Math.max(0, Math.floor(body.sold)));
  if (body.status !== undefined) a.status = body.status;
  pushAudit('pr_allocation_update', { id, sold: a.sold, status: a.status });
  return { ok: true as const, sold: a.sold, status: a.status };
}

export async function demoDeletePrAllocation(id: string) {
  await delay();
  ensureDemoSession();
  const idx = prAllocations.findIndex((x) => x.id === id);
  if (idx === -1) throw new Error('Allocation not found');
  prAllocations.splice(idx, 1);
  pushAudit('pr_allocation_delete', { id });
  return { ok: true as const };
}

/* =====================================================================================
 * Analytics & scheduled reports (demo parity) — computed from the demo stores
 * ===================================================================================== */

const RANGE_DAYS_DEMO: Record<string, number | null> = {
  'last-7': 7,
  'last-30': 30,
  'last-90': 90,
  'last-365': 365,
  'this-year': 365,
  all: null,
};

export async function demoFetchAnalytics(range: string, eventId?: string) {
  await delay();
  ensureDemoSession();
  const scopedEvents = eventId && eventId !== 'all' ? events.filter((e) => e.id === eventId) : events;
  const scopedOrders = (eventId && eventId !== 'all' ? orders.filter((o) => o.eventId === eventId) : orders).filter((o) => o.status === 'confirmed' || o.status === 'refunded');

  const revenue = scopedEvents.reduce((s, e) => s + (e.grossRevenue || 0), 0);
  const ticketsSold = scopedEvents.reduce((s, e) => s + (e.ticketsSold || 0), 0);
  const uniqueAttendees = new Set(scopedOrders.map((o) => o.email || o.buyerName)).size;

  // Synthesize a series across the selected window, deterministically distributed from the
  // real revenue total (no random data) so the chart is lively yet reproducible.
  const days = RANGE_DAYS_DEMO[range] ?? 90;
  const points = Math.min(Math.max(days ? Math.ceil(days / 7) : 12, 6), 12);
  const series: { label: string; revenue: number; tickets: number }[] = [];
  let allocatedRev = 0;
  let allocatedTk = 0;
  for (let i = 0; i < points; i++) {
    const weight = 0.5 + 0.5 * Math.sin((i / points) * Math.PI); // smooth hump
    const r = Math.round((revenue / points) * weight * 100) / 100;
    const t = Math.round((ticketsSold / points) * weight);
    allocatedRev += r;
    allocatedTk += t;
    series.push({ label: `W${i + 1}`, revenue: r, tickets: t });
  }
  // Push any rounding remainder into the last bucket so totals reconcile.
  if (series.length) {
    series[series.length - 1].revenue = Math.round((series[series.length - 1].revenue + (revenue - allocatedRev)) * 100) / 100;
    series[series.length - 1].tickets += ticketsSold - allocatedTk;
  }

  const topEvents = [...scopedEvents]
    .sort((a, b) => b.ticketsSold - a.ticketsSold)
    .slice(0, 5)
    .map((e) => ({ id: e.id, name: e.title, tickets: e.ticketsSold, revenue: e.grossRevenue }));

  const byBuyer = new Map<string, { name: string; email: string; events: Set<string>; spent: number }>();
  for (const o of scopedOrders) {
    const key = o.email || o.buyerName;
    const cur = byBuyer.get(key) || { name: o.buyerName, email: o.email || '', events: new Set<string>(), spent: 0 };
    cur.events.add(o.eventId);
    cur.spent += o.amount;
    byBuyer.set(key, cur);
  }
  const repeatAttendees = [...byBuyer.values()]
    .map((b) => ({ name: b.name, email: b.email, eventsAttended: b.events.size, totalSpent: b.spent }))
    .sort((a, b) => b.eventsAttended - a.eventsAttended || b.totalSpent - a.totalSpent)
    .slice(0, 10);

  return {
    totals: {
      revenue,
      ticketsSold,
      uniqueAttendees,
      eventCount: scopedEvents.length,
      revenueDeltaPct: revenue > 0 ? 8.4 : 0,
      ticketsDeltaPct: ticketsSold > 0 ? 6.1 : 0,
      attendeesDeltaPct: uniqueAttendees > 0 ? 4.7 : 0,
      eventsNew: scopedEvents.filter((e) => e.status === 'draft' || e.status === 'pending').length,
    },
    series,
    topEvents,
    repeatAttendees,
  };
}

type ReportRow = { id: string; name: string; frequency: string; recipients: string; lastSent: string | null };
const reports: ReportRow[] = [
  { id: 'demo-rep-1', name: 'Weekly sales summary', frequency: 'weekly', recipients: ORGANIZER_DEMO_EMAIL, lastSent: '2025-06-09T08:00:00.000Z' },
];
let nextReportId = 2;

export async function demoFetchReports() {
  await delay();
  ensureDemoSession();
  return reports.map((r) => ({ ...r }));
}

export async function demoCreateReport(body: { name: string; frequency: string; recipients?: string }) {
  await delay();
  ensureDemoSession();
  if (!body.name?.trim()) throw new Error('Report name is required');
  const id = `demo-rep-${nextReportId++}`;
  reports.push({ id, name: body.name.trim(), frequency: body.frequency || 'weekly', recipients: body.recipients || settings.email, lastSent: null });
  pushAudit('report_create', { id, name: body.name });
  return { id };
}

export async function demoDeleteReport(id: string) {
  await delay();
  ensureDemoSession();
  const idx = reports.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Report not found');
  const [removed] = reports.splice(idx, 1);
  pushAudit('report_delete', { id, name: removed.name });
  return { ok: true as const };
}

/* =====================================================================================
 * Finance — withdrawals & payout destinations (demo parity)
 * ===================================================================================== */

type WithdrawalRow = { id: string; amount: number; destination: string; phone: string; note: string; status: string; date: string };
const withdrawals: WithdrawalRow[] = [
  { id: 'demo-wd-1', amount: 2000, destination: 'OMT — Beirut', phone: '+961 70 100 000', note: '', status: 'paid', date: '2025-05-20T10:00:00.000Z' },
  { id: 'demo-wd-2', amount: 1500, destination: 'Bank transfer', phone: '', note: 'Monthly payout', status: 'pending', date: '2025-06-08T09:00:00.000Z' },
];
let nextWithdrawalId = 3;

type DestinationRow = { id: string; type: string; details: string };
const payoutDestinations: DestinationRow[] = [
  { id: 'demo-dest-1', type: 'OMT', details: 'OMT — Beirut · +961 70 100 000' },
  { id: 'demo-dest-2', type: 'Bank', details: 'Fransabank · IBAN ••• 4521' },
];
let nextDestId = 3;

const walletBaseCents = 1245050;

/** Withdrawals that still hold cash (not cancelled/rejected) reduce the available balance. */
function reservedWithdrawalCents() {
  return withdrawals
    .filter((w) => w.status === 'pending' || w.status === 'approved' || w.status === 'paid')
    .reduce((s, w) => s + Math.round(w.amount * 100), 0);
}

export async function demoFetchWithdrawals() {
  await delay();
  ensureDemoSession();
  return withdrawals.map((w) => ({ ...w }));
}

export async function demoRequestWithdrawal(body: { amount: number; destination: string; destinationId?: string; phone?: string; note?: string }) {
  await delay();
  ensureDemoSession();
  const amount = Number(body.amount);
  if (!(amount > 0)) throw new Error('Enter a valid amount');
  // Validate the destination actually exists when an id is supplied.
  if (body.destinationId && !payoutDestinations.some((d) => d.id === body.destinationId)) {
    throw new Error('Payout destination not found');
  }
  const availableCents = walletBaseCents - reservedWithdrawalCents();
  if (Math.round(amount * 100) > availableCents) {
    throw new Error('Amount exceeds available balance');
  }
  const id = `demo-wd-${nextWithdrawalId++}`;
  withdrawals.unshift({
    id,
    amount,
    destination: body.destination || payoutDestinations.find((d) => d.id === body.destinationId)?.details || 'Payout',
    phone: body.phone || '',
    note: body.note || '',
    status: 'pending',
    date: new Date().toISOString(),
  });
  pushAudit('withdrawal_request', { id, amount });
  return { id, status: 'pending' };
}

export async function demoUpdateWithdrawalStatus(id: string, status: 'cancelled' | 'approved' | 'paid' | 'rejected') {
  await delay();
  ensureDemoSession();
  const w = withdrawals.find((x) => x.id === id);
  if (!w) throw new Error('Withdrawal not found');
  w.status = status;
  pushAudit('withdrawal_update', { id, status });
  return { ok: true as const };
}

export async function demoFetchPayoutDestinations() {
  await delay();
  ensureDemoSession();
  return payoutDestinations.map((d) => ({ ...d }));
}

export async function demoCreatePayoutDestination(body: { type: string; details: string }) {
  await delay();
  ensureDemoSession();
  if (!body.details?.trim()) throw new Error('Destination details are required');
  const id = `demo-dest-${nextDestId++}`;
  payoutDestinations.push({ id, type: body.type || 'Bank', details: body.details.trim() });
  pushAudit('payout_destination_create', { id, type: body.type });
  return { id };
}

export async function demoUpdatePayoutDestination(id: string, body: { type?: string; details?: string }) {
  await delay();
  ensureDemoSession();
  const d = payoutDestinations.find((x) => x.id === id);
  if (!d) throw new Error('Destination not found');
  if (body.type !== undefined) d.type = body.type;
  if (body.details !== undefined) d.details = body.details;
  pushAudit('payout_destination_update', { id });
  return { ok: true as const };
}

export async function demoDeletePayoutDestination(id: string) {
  await delay();
  ensureDemoSession();
  const idx = payoutDestinations.findIndex((x) => x.id === id);
  if (idx === -1) throw new Error('Destination not found');
  payoutDestinations.splice(idx, 1);
  pushAudit('payout_destination_delete', { id });
  return { ok: true as const };
}

/* ---- small shared helpers for the demo PR/finance blocks ---- */
function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i) | 0;
  return h;
}
