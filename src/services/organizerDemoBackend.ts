import {
  ORGANIZER_DEMO_EMAIL,
  ORGANIZER_DEMO_PASSWORD,
  ORGANIZER_DEMO_SESSION_TOKEN,
  isDemoOrganizerEmail,
  isOrganizerDemoSessionToken,
} from '@/config/organizerDemo';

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

function hasSellableInventory(wizard: Record<string, unknown>): boolean {
  const tickets = (Array.isArray(wizard.tickets) ? wizard.tickets : []) as { capacity?: number }[];
  return tickets.some((t) => Number(t.capacity) > 0);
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
    wizard: baseWizard('Summer Night Live', '2025-07-15', '20:00', 'Beirut Waterfront', 'Beirut'),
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

let orders: OrderRow[] = [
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
  orderDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'denied';
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
};

let refunds: RefundRow[] = [
  {
    id: 'demo-rf-1',
    orderId: 'demo-ord-4',
    eventId: 'demo-ev-summer',
    buyerName: 'Nour K.',
    buyerEmail: 'nour@example.com',
    amount: 100,
    quantity: 2,
    ticketType: 'General Admission',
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
    orderDate: '2025-06-02T14:30:00.000Z',
    reason: 'Changed my mind about going.',
    status: 'denied',
    createdAt: '2025-06-03T16:40:00.000Z',
    decidedAt: '2025-06-04T11:25:00.000Z',
    decidedBy: 'Demo Organizer',
  },
];

type AuditRow = { id: number; userId: string | null; userName?: string; action: string; detail: string | null; createdAt: string };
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
];
let nextAuditId = 3;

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

let team: TeamRow[] = [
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
let venues: VenueRow[] = [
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
  passwordChangedAt: null,
};

// Mutable demo credential + sessions — also in-memory only.
let demoPassword = ORGANIZER_DEMO_PASSWORD;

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
    lastUpdated: new Date().toISOString().slice(0, 10),
    wizard: w,
  };
}

function buildEventFromCreateBody(body: { title?: string; wizard: Record<string, unknown> }): ListEvent {
  const w = body.wizard || {};
  const basics = (w.basics || {}) as { title?: string };
  const dv = (w.dateVenue || {}) as Record<string, string>;
  const cap = (w.capacity || {}) as { overall?: number };
  const tickets = (Array.isArray(w.tickets) ? w.tickets : []) as { capacity?: number }[];
  const capSum = tickets.reduce((s, t) => s + (Number(t.capacity) || 0), 0);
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
    ticketingMode: w.ticketingMode === 'seat-map' ? 'seat-map' : w.passMode ? 'pass' : 'normal',
    ticketsSold: 0,
    capacity: overall,
    grossRevenue: 0,
    checkins: 0,
    lastUpdated: new Date().toISOString().slice(0, 10),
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
  const tickets = (Array.isArray(w.tickets) ? w.tickets : []) as { capacity?: number }[];
  const capSum = tickets.reduce((s, t) => s + (Number(t.capacity) || 0), 0);
  const overall = Number(cap.overall) || capSum || ev.capacity;
  const title = String(body.title ?? basics.title ?? ev.title);
  const startDate = dv.startDate || ev.date;
  const startTime = dv.startTime || ev.time;
  let status = ev.status;
  if (body.forceStatus != null) status = String(body.forceStatus);
  else if (ev.status === 'live' && body.contentChanged) status = 'pending';
  const ticketingMode = w.ticketingMode === 'seat-map' ? 'seat-map' : w.passMode ? 'pass' : 'normal';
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
    lastUpdated: new Date().toISOString().slice(0, 10),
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
  const gross = events.reduce((s, e) => s + e.grossRevenue, 0);
  const tickets = events.reduce((s, e) => s + e.ticketsSold, 0);
  const checkins = events.reduce((s, e) => s + e.checkins, 0);
  return {
    grossRevenue: gross,
    netRevenue: Math.round(gross * 0.92),
    ticketsSold: tickets,
    checkins,
    salesToday: 12,
    salesYesterday: 8,
    salesTodayAmount: 600,
    pendingRefunds: refunds.filter((r) => r.status === 'pending').length,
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
    return { status: 'live' };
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
    security: {
      twoFactorEnabled: settings.twoFactorEnabled,
      passwordChangedAt: settings.passwordChangedAt,
    },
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

export async function demoSetTwoFactor(enabled: boolean) {
  await delay();
  ensureDemoSession();
  settings.twoFactorEnabled = Boolean(enabled);
  pushAudit(enabled ? '2fa_enabled' : '2fa_disabled', {});
  return { ok: true as const, twoFactorEnabled: settings.twoFactorEnabled };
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
    security: {
      twoFactorEnabled: settings.twoFactorEnabled,
      passwordChangedAt: settings.passwordChangedAt,
    },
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
    team: team.map((t) => ({ id: t.id, email: t.email, displayName: t.displayName, role: t.role, isRoot: t.isRoot })),
    events: events.map((e) => ({ ...e })),
    orders: orders.map((o) => ({ ...o })),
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
    passwordChangedAt: null,
  };
  demoPassword = ORGANIZER_DEMO_PASSWORD;
  return { ok: true as const, scope: 'organization' as const };
}

export async function demoFetchOrganizerWallet() {
  await delay();
  ensureDemoSession();
  const cents = 1245050;
  return { balance: cents / 100, balanceCents: cents };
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
  r.decidedBy = 'Demo Organizer';
  const order = orders.find((o) => o.id === r.orderId);
  if (order) order.status = action === 'approve' ? 'refunded' : 'confirmed';
  pushAudit(action === 'approve' ? 'refund_approved' : 'refund_denied', {
    refundId: r.id, orderId: r.orderId, buyer: r.buyerName,
    event: events.find((e) => e.id === r.eventId)?.title, amount: r.amount,
  });
  return { ok: true as const, status: r.status };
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

export async function demoLogoutOrganizerSession() {
  await delay();
  pushAudit('logout', { email: ORGANIZER_DEMO_EMAIL });
  return { ok: true as const };
}
