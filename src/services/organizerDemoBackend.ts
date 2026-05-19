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
];

type AuditRow = { id: number; userId: string | null; action: string; detail: string | null; createdAt: string };
let auditLog: AuditRow[] = [
  { id: 1, userId: 'demo-user', action: 'login', detail: JSON.stringify({ mode: 'demo' }), createdAt: new Date().toISOString() },
  { id: 2, userId: 'demo-user', action: 'event_view', detail: JSON.stringify({ id: 'demo-ev-summer' }), createdAt: new Date().toISOString() },
];
let nextAuditId = 3;

function pushAudit(action: string, detail: unknown) {
  auditLog.unshift({
    id: nextAuditId++,
    userId: 'demo-user',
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
      email: ORGANIZER_DEMO_EMAIL,
      displayName: 'Demo Organizer',
      isRoot: true,
      role: 'organizer',
      twoFactorEnabled: false,
    },
    org: { id: 'demo-org', name: 'Tazaker Demo Org' },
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
  pushAudit('event_update', { id });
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
      pushAudit(action === 'linked_edition' ? 'linked_edition' : 'duplicate', { from: id, to: copy.id });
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
      pushAudit('publish_submit', { id });
      results.push({ id, status: 'pending' });
    } else if (action === 'unpublish') {
      applyEventUpdate(id, { forceStatus: 'unpublished', wizard: ev.wizard });
      pushAudit('event_unpublish', { id });
      results.push({ id, status: 'unpublished' });
    }
  }
  return { results };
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
    pushAudit('publish_submit', { id });
    return { status: 'pending' };
  }
  if (action === 'unpublish') {
    applyEventUpdate(id, { forceStatus: 'unpublished', wizard: ev.wizard });
    pushAudit('event_unpublish', { id });
    return { status: 'unpublished' };
  }
  if (action === 'approve_sim') {
    applyEventUpdate(id, { forceStatus: 'live', wizard: ev.wizard });
    pushAudit('event_approved', { id });
    return { status: 'live' };
  }
  if (action === 'reject_sim') {
    const note = String(extra?.note || 'Rejected').slice(0, 500);
    applyEventUpdate(id, { forceStatus: 'rejected', rejectionNote: note, wizard: ev.wizard });
    pushAudit('event_rejected', { id, note });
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
  pushAudit('team_create', { id, email: body.email });
  return { id };
}

export async function demoPatchOrganizerTeamMember(userId: string, permissions: Record<string, PermissionLevel>) {
  await delay();
  ensureDemoSession();
  const m = team.find((t) => t.id === userId);
  if (!m) throw new Error('User not found');
  if (m.isRoot) throw new Error('Cannot change root permissions in demo');
  m.permissions = { ...permissions };
  pushAudit('team_patch', { userId });
  return { ok: true as const };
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
  return { ok: true as const };
}
