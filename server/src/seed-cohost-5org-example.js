/**
 * One-off: seed ONE example co-hosted event with 5 organizer participants, so the storefront
 * multi-organizer credit line (coOrganizers[]) can be previewed with a 5-way lineup.
 *
 * Reuses 5 already-seeded real organizers (Kin/o8, District 7 Beirut/o9, 7thSkyProduction/o10,
 * Fantôme De Nuit/o11, One More Time/o12) so no fake org names are introduced — same pattern as
 * seed-cohosts.js (co2/co3/co4) but this is a standalone script, not an edit to that file.
 * Idempotent — safe to re-run (upserts + collaborator rows are wiped/re-inserted for this event id).
 *
 * Run from server/:  node src/seed-cohost-5org-example.js
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';

const ORG_PASSWORD = 'Tazaker2026!';
const DEFAULT_LOGO = '/im-org/placeholder.png';
const ORG_MODULES = [
  'dashboard', 'events', 'orders', 'attendees', 'checkin', 'pr',
  'analytics', 'finance', 'users', 'settings', 'audit',
];

const uuid = () => crypto.randomUUID();
function slugify(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'organizer';
}

async function resolvePublicOrganizer(name) {
  const [row] = await query(
    'SELECT id, logo_url, bio, city FROM organizers WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1',
    [name]
  );
  if (!row) throw new Error(`Organizer "${name}" not found — expected an already-seeded org.`);
  return row;
}

async function upsertOrg(name, city, publicOrgId, logoUrl, bio) {
  const [existing] = await query('SELECT id FROM organizer_orgs WHERE public_organizer_id = ? LIMIT 1', [publicOrgId]);
  let id;
  if (existing) {
    id = existing.id;
  } else {
    id = uuid();
    await query(
      `INSERT INTO organizer_orgs (id, name, city, public_organizer_id, logo_url, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, name, city || null, publicOrgId, logoUrl || DEFAULT_LOGO, bio || `${name} — live events in Lebanon.`]
    );
  }
  await query('INSERT IGNORE INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [id]);
  return id;
}

async function upsertRootUser(orgId, name) {
  const addr = `${slugify(name)}@tazaker.co`;
  const pwd = await bcrypt.hash(ORG_PASSWORD, 12);
  const [existing] = await query('SELECT id FROM organizer_users WHERE email = ? LIMIT 1', [addr]);
  let userId;
  if (existing) {
    userId = existing.id;
  } else {
    userId = uuid();
    await query(
      `INSERT INTO organizer_users (id, email, password_hash, first_name, org_id, is_root, role, display_name)
       VALUES (?, ?, ?, ?, ?, 1, 'organizer', ?)`,
      [userId, addr, pwd, name, orgId, name]
    );
  }
  for (const m of ORG_MODULES) {
    await query(
      `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, 'edit')
       ON DUPLICATE KEY UPDATE level='edit'`,
      [userId, m]
    );
  }
}

async function ensureOrganizer(name) {
  const pub = await resolvePublicOrganizer(name);
  const orgId = await upsertOrg(name, pub.city, pub.id, pub.logo_url, pub.bio);
  await upsertRootUser(orgId, name);
  return { orgId, publicOrgId: pub.id, name };
}

function buildWizard(ev, tiers, overall) {
  const startDate = ev.date.slice(0, 10);
  const startTime = ev.date.slice(11, 16);
  return {
    basics: { title: ev.title, description: ev.description, coverImage: ev.image, category: ev.category },
    dateVenue: { startDate, startTime, endDate: startDate, endTime: '23:00', venue: ev.venue, address: ev.city },
    ticketingMode: 'normal',
    capacity: { overall },
    guestlistEnabled: true,
    guestlist: [],
    tickets: tiers.map((t) => ({ id: String(t.id), name: t.name, price: Number(t.price), capacity: Number(t.capacity), visibility: 'public' })),
  };
}

const EVENT = {
  id: 'co5',
  title: 'Kin x District 7 x 7thSkyProduction x Fantôme De Nuit x One More Time — Beirut Super Night',
  description: 'Five of Beirut’s biggest crews join forces for one flagship co-hosted night: five stages, one ticket, one dancefloor.',
  category: 'concerts',
  image: '/media/hero-banners/hero-banner-4.png?v=3',
  venue: 'Forum de Beyrouth',
  city: 'Beirut',
  date: '2026-11-21 22:00:00',
  ticket_types: [
    { id: '1', name: 'General Admission', price: 45, available: 900, capacity: 1200 },
    { id: '2', name: 'Early Entry', price: 65, available: 300, capacity: 400 },
    { id: '3', name: 'VIP', price: 150, available: 80, capacity: 100 },
  ],
  // 5 organizers, equal 20% share each (bps sums to exactly 10000).
  participants: [
    { name: 'Kin', role: 'lead', bps: 2000 },
    { name: 'District 7 Beirut', role: 'cohost', bps: 2000 },
    { name: '7thSkyProduction', role: 'cohost', bps: 2000 },
    { name: 'Fantôme De Nuit', role: 'cohost', bps: 2000 },
    { name: 'One More Time', role: 'cohost', bps: 2000 },
  ],
};

async function main() {
  console.log('> Ensuring schema…');
  await ensureOrganizerSchema();

  console.log('> Ensuring 5 organizers:', EVENT.participants.map((p) => p.name).join(', '));
  const orgByName = new Map();
  for (const p of EVENT.participants) {
    orgByName.set(p.name, await ensureOrganizer(p.name));
  }

  const totalBps = EVENT.participants.reduce((s, p) => s + p.bps, 0);
  if (totalBps !== 10000) throw new Error(`revenue_share_bps sum is ${totalBps}, must be 10000`);

  const lead = EVENT.participants[0];
  const leadOrgId = orgByName.get(lead.name).orgId;
  const overall = EVENT.ticket_types.reduce((s, t) => s + t.capacity, 0);

  const coOrganizers = EVENT.participants.map((p, idx) => {
    const o = orgByName.get(p.name);
    return { type: 'organizer', id: o.publicOrgId, name: o.name, role: p.role, sortOrder: idx };
  });

  console.log('> Writing public event row (co5)…');
  await query(
    `INSERT INTO events
       (id, title, description, image, date, venue, city, country, organizer, category,
        starting_price, ticket_types, hidden, show_in_upcoming, searchable, co_organizers_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'LB', ?, ?, ?, ?, 0, 1, 1, ?)
     ON DUPLICATE KEY UPDATE
       title=VALUES(title), description=VALUES(description), image=VALUES(image), date=VALUES(date),
       venue=VALUES(venue), city=VALUES(city), country=VALUES(country), organizer=VALUES(organizer),
       category=VALUES(category), starting_price=VALUES(starting_price), ticket_types=VALUES(ticket_types),
       hidden=0, show_in_upcoming=1, searchable=1, co_organizers_json=VALUES(co_organizers_json)`,
    [
      EVENT.id, EVENT.title, EVENT.description, EVENT.image, EVENT.date, EVENT.venue, EVENT.city,
      lead.name, EVENT.category,
      Math.min(...EVENT.ticket_types.map((t) => t.price)),
      JSON.stringify(EVENT.ticket_types),
      JSON.stringify(coOrganizers),
    ]
  );

  console.log('> Writing org-panel mirror (organizer_events)…');
  const wizard = buildWizard(EVENT, EVENT.ticket_types, overall);
  await query(
    `INSERT INTO organizer_events
       (id, org_id, title, description, cover_image, category_type, start_at,
        venue_name, venue_city, status, ticketing_mode, capacity, wizard_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 'normal', ?, ?)
     ON DUPLICATE KEY UPDATE
       org_id=VALUES(org_id), title=VALUES(title), description=VALUES(description),
       cover_image=VALUES(cover_image), category_type=VALUES(category_type), start_at=VALUES(start_at),
       venue_name=VALUES(venue_name), venue_city=VALUES(venue_city), status='live',
       ticketing_mode='normal', capacity=VALUES(capacity), wizard_json=VALUES(wizard_json)`,
    [EVENT.id, leadOrgId, EVENT.title, EVENT.description, EVENT.image, EVENT.category, EVENT.date,
     EVENT.venue, EVENT.city, overall, JSON.stringify(wizard)]
  );

  console.log('> Rewriting collaborator rows…');
  await query('DELETE FROM organizer_event_collaborators WHERE event_id = ?', [EVENT.id]);
  for (let idx = 0; idx < EVENT.participants.length; idx++) {
    const p = EVENT.participants[idx];
    const o = orgByName.get(p.name);
    const isLead = p.role === 'lead';
    const permsJson = isLead ? null : JSON.stringify({ events: 'view', orders: 'view', attendees: 'view', checkin: 'edit', analytics: 'view', finance: 'view' });
    await query(
      `INSERT INTO organizer_event_collaborators
         (id, event_id, org_id, lead_org_id, role, status, permissions_json, revenue_share_bps,
          invited_by_user_id, sort_order, responded_at)
       VALUES (?, ?, ?, ?, ?, 'accepted', ?, ?, NULL, ?, NOW())`,
      [uuid(), EVENT.id, o.orgId, leadOrgId, p.role, permsJson, p.bps, idx]
    );
  }

  console.log('\n========== 5-ORG CO-HOST EXAMPLE SEEDED ==========');
  console.log('Event:', EVENT.title);
  console.log('Participants:', EVENT.participants.map((p) => `${p.name}(${p.role} ${p.bps / 100}%)`).join(', '));
  console.log('Storefront URL: http://localhost:8080/events/co5');

  const { getPool } = await import('./db.js');
  const p = await getPool();
  if (p) await p.end();
  process.exit(0);
}

main().catch((e) => {
  console.error('SEED FAILED:', e);
  process.exit(1);
});
