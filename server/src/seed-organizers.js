/**
 * Seed real organizer accounts + ownership for the existing public Lebanon events.
 *
 * Why this exists: the public `events` table already holds the 13 Lebanon events
 * (with hero images), but they were owned by organizer *name strings* only — no
 * panel org/user could log in and manage them. This script makes the system
 * legit on both ends, against the SHARED `tazaker_dev` DB both apps use:
 *   - one real, root organizer account per public organizer (login + org + perms + wallet)
 *   - links each panel org to its public `organizers` row (public_organizer_id)
 *   - mirrors each public event into `organizer_events` (SAME id) as status='live',
 *     so it is managed in the panel AND stays listed publicly, image untouched
 *   - seeds realistic buyers + orders + a few check-ins so dashboards are populated
 *   - archives leftover junk test events (ree / te / test5 / Panel Test Night)
 *
 * Idempotent: re-running upserts accounts/events and regenerates only its own
 * seeded orders/check-ins (id prefixes SEEDORD- / SEEDCHK- / SEEDBUY-). It never
 * rewrites the public `events` rows themselves.
 *
 * Run from server/:  node src/seed-organizers.js
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';

const ORG_MODULES = [
  'dashboard', 'events', 'orders', 'attendees', 'checkin', 'pr',
  'analytics', 'finance', 'users', 'settings', 'audit',
];

// One shared, known password for every provisioned organizer login (dev/stage data).
const ORG_PASSWORD = 'Tazaker2026!';
const DEFAULT_LOGO = '/im-org/placeholder.png';

const uuid = () => crypto.randomUUID();
const hex = (n = 8) => crypto.randomBytes(n).toString('hex').toUpperCase();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function fmtDateTime(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function slugify(s) {
  return String(s || '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'organizer';
}
function emailFor(name) {
  return `${slugify(name)}@tazaker.co`;
}

const FIRST = ['Karim', 'Rami', 'Nour', 'Maya', 'Jad', 'Lara', 'Ali', 'Yara', 'Omar', 'Lea',
  'Hadi', 'Sara', 'Fadi', 'Tala', 'Elie', 'Rita', 'Ziad', 'Dana', 'Marc', 'Nadine'];
const LAST = ['Khoury', 'Haddad', 'Saab', 'Nassar', 'Aoun', 'Gemayel', 'Fares', 'Rahme',
  'Sleiman', 'Mansour', 'Karam', 'Daou', 'Habib', 'Chamoun', 'Saliba', 'Najjar'];

/** Create/refresh a small pool of buyer accounts that the seeded orders belong to. */
async function seedBuyers(count = 18) {
  const pwd = await bcrypt.hash('Buyer2026!', 10);
  const buyers = [];
  for (let i = 0; i < count; i++) {
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7 + 3) % LAST.length];
    const id = `SEEDBUY-${String(i + 1).padStart(2, '0')}`;
    const email = `${slugify(first + '.' + last)}${i}@example.com`;
    const phone = `+9617${randInt(0, 9)}${randInt(100000, 999999)}`;
    await query(
      `INSERT INTO buyer_users (id, email, password_hash, first_name, last_name, phone, phone_country, email_verified, email_verified_at)
       VALUES (?, ?, ?, ?, ?, ?, 'LB', 1, NOW())
       ON DUPLICATE KEY UPDATE first_name=VALUES(first_name), last_name=VALUES(last_name), phone=VALUES(phone)`,
      [id, email, pwd, first, last, phone]
    );
    buyers.push({ id, name: `${first} ${last}`, email, phone });
  }
  return buyers;
}

/** Resolve (or create) the public `organizers` row for an organizer name. */
async function resolvePublicOrganizer(name, city) {
  const [row] = await query(
    'SELECT id, logo_url, bio, city FROM organizers WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1',
    [name]
  );
  if (row) return row;
  const id = `op${crypto.randomBytes(6).toString('hex')}`;
  await query(
    'INSERT INTO organizers (id, name, slug, logo_url, bio, city) VALUES (?, ?, ?, ?, ?, ?)',
    [id, name, slugify(name), DEFAULT_LOGO, `${name} — live events in Lebanon.`, city || null]
  );
  return { id, logo_url: DEFAULT_LOGO, bio: null, city: city || null };
}

/** Upsert the panel org (organizer_orgs) linked to a public organizer. */
async function upsertOrg(name, city, publicOrgId, logoUrl, bio) {
  const [existing] = await query(
    'SELECT id FROM organizer_orgs WHERE public_organizer_id = ? LIMIT 1',
    [publicOrgId]
  );
  if (existing) {
    await query(
      'UPDATE organizer_orgs SET name=?, city=?, logo_url=COALESCE(logo_url, ?), description=COALESCE(description, ?) WHERE id=?',
      [name, city || null, logoUrl || DEFAULT_LOGO, bio || null, existing.id]
    );
    return existing.id;
  }
  const id = uuid();
  await query(
    `INSERT INTO organizer_orgs (id, name, city, public_organizer_id, logo_url, description)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, name, city || null, publicOrgId, logoUrl || DEFAULT_LOGO, bio || `${name} — live events in Lebanon.`]
  );
  await query('INSERT IGNORE INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [id]);
  return id;
}

/** Upsert a root organizer login under an org, resetting the password to the known one. */
async function upsertRootUser(orgId, name) {
  const email = emailFor(name);
  const pwd = await bcrypt.hash(ORG_PASSWORD, 10);
  const [existing] = await query('SELECT id FROM organizer_users WHERE email = ? LIMIT 1', [email]);
  let userId;
  if (existing) {
    userId = existing.id;
    await query(
      `UPDATE organizer_users SET password_hash=?, org_id=?, is_root=1, role='organizer', display_name=? WHERE id=?`,
      [pwd, orgId, name, userId]
    );
  } else {
    userId = uuid();
    await query(
      `INSERT INTO organizer_users (id, email, password_hash, first_name, org_id, is_root, role, display_name)
       VALUES (?, ?, ?, ?, ?, 1, 'organizer', ?)`,
      [userId, email, pwd, name, orgId, name]
    );
  }
  for (const m of ORG_MODULES) {
    await query(
      `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, 'edit')
       ON DUPLICATE KEY UPDATE level='edit'`,
      [userId, m]
    );
  }
  return { userId, email };
}

/** Build the panel wizard JSON from a public event so a future re-publish reproduces it. */
function buildWizard(ev, tiers, overall) {
  const startDate = ev.date_str ? ev.date_str.slice(0, 10) : null;
  const startTime = ev.date_str ? ev.date_str.slice(11, 16) : '20:00';
  const endDate = ev.end_str ? ev.end_str.slice(0, 10) : startDate;
  const endTime = ev.end_str ? ev.end_str.slice(11, 16) : '23:00';
  return {
    basics: {
      title: ev.title,
      description: ev.description || '',
      coverImage: ev.image || '',
      category: ev.category || 'concerts',
    },
    dateVenue: { startDate, startTime, endDate, endTime, venue: ev.venue || '', address: ev.city || '' },
    ticketingMode: 'normal',
    capacity: { overall },
    tickets: tiers.map((t) => ({
      id: String(t.id),
      name: t.name,
      price: Number(t.price) || 0,
      capacity: Number(t.capacity) || 0,
      visibility: 'public',
    })),
  };
}

/** Generate realistic, bounded orders for one event. Returns running totals. */
async function seedOrdersForEvent(ev, orgId, tiers, buyers) {
  const MAX_ORDERS = 40;
  let orders = 0;
  let soldQty = 0;
  let grossCents = 0;
  const created = [];
  // Per-tier "sold" target derived from the event's own (capacity - available).
  const targets = tiers.map((t) => {
    const cap = Number(t.capacity) || 0;
    const avail = t.available === undefined || t.available === null ? cap : Number(t.available);
    return { ...t, remaining: Math.max(0, cap - (Number.isFinite(avail) ? avail : cap)) };
  });
  for (const t of targets) {
    while (t.remaining > 0 && orders < MAX_ORDERS) {
      const qty = randInt(1, Math.min(4, t.remaining));
      t.remaining -= qty;
      const buyer = pick(buyers);
      const subtotal = (Number(t.price) || 0) * qty;
      const fees = Math.round(subtotal * 0.05 * 100) / 100;
      const total = subtotal + fees;
      // ~85% confirmed, ~8% refund_requested, ~7% refunded
      const roll = Math.random();
      const status = roll < 0.85 ? 'confirmed' : roll < 0.93 ? 'refund_requested' : 'refunded';
      const id = `SEEDORD-${hex(8)}`;
      const ticketCode = `TZ-${hex(8)}`;
      const createdAt = fmtDateTime(new Date(Date.now() - randInt(0, 45) * 86400000 - randInt(0, 72) * 3600000));
      const items = JSON.stringify([{ id: String(t.id), name: t.name, price: Number(t.price) || 0, quantity: qty }]);
      await query(
        `INSERT INTO buyer_orders
           (id, buyer_user_id, event_id, event_title, event_date, event_venue, event_city, event_image,
            items, subtotal, fees, total, currency, buyer_name, buyer_email, buyer_phone, status, ticket_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?, ?)`,
        [id, buyer.id, ev.id, ev.title, ev.date_str || null, ev.venue || null, ev.city || null, ev.image || null,
         items, subtotal, fees, total, buyer.name, buyer.email, buyer.phone, status, ticketCode, createdAt]
      );
      orders++;
      if (status === 'confirmed') {
        soldQty += qty;
        grossCents += Math.round(subtotal * 100);
        created.push({ id, qty, ticketCode });
      }
    }
  }
  return { orders, soldQty, grossCents, confirmed: created };
}

/** Add a few check-ins for an event from its confirmed orders. */
async function seedCheckins(ev, orgId, confirmed) {
  let checkins = 0;
  for (const o of confirmed) {
    if (Math.random() > 0.25) continue; // ~25% of confirmed orders are checked in
    const id = `SEEDCHK-${hex(8)}`;
    await query(
      `INSERT INTO organizer_checkins (id, org_id, event_id, order_id, ticket_code, qty, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE qty=VALUES(qty)`,
      [id, orgId, ev.id, o.id, o.ticketCode, o.qty, pick(['scan', 'manual'])]
    );
    checkins += o.qty;
  }
  return checkins;
}

async function main() {
  console.log('> Ensuring schema…');
  await ensureOrganizerSchema();

  console.log('> Clearing previously-seeded orders/check-ins…');
  await query("DELETE FROM organizer_checkins WHERE id LIKE 'SEEDCHK-%'");
  await query("DELETE FROM buyer_orders WHERE id LIKE 'SEEDORD-%'");

  console.log('> Seeding buyer pool…');
  const buyers = await seedBuyers(18);

  console.log('> Loading public events…');
  const events = await query(
    `SELECT id, title, description, image, venue, city, category, ticket_types,
            DATE_FORMAT(date, '%Y-%m-%d %H:%i:%s') AS date_str,
            DATE_FORMAT(date + INTERVAL 3 HOUR, '%Y-%m-%d %H:%i:%s') AS end_str,
            organizer
     FROM events
     WHERE organizer IS NOT NULL AND organizer <> ''
     ORDER BY CAST(id AS UNSIGNED), id`
  );

  // Group events by organizer name.
  const byOrganizer = new Map();
  for (const ev of events) {
    const key = ev.organizer.trim();
    if (!byOrganizer.has(key)) byOrganizer.set(key, []);
    byOrganizer.get(key).push(ev);
  }

  const summary = [];
  for (const [name, evs] of byOrganizer) {
    const city = evs.find((e) => e.city)?.city || null;
    const pub = await resolvePublicOrganizer(name, city);
    const orgId = await upsertOrg(name, city, pub.id, pub.logo_url, pub.bio);
    const { email } = await upsertRootUser(orgId, name);

    let orgSold = 0;
    let orgGrossCents = 0;
    let orgCheckins = 0;
    for (const ev of evs) {
      let tiers = [];
      try {
        tiers = typeof ev.ticket_types === 'string' ? JSON.parse(ev.ticket_types) : (ev.ticket_types || []);
      } catch { tiers = []; }
      if (!Array.isArray(tiers) || tiers.length === 0) {
        tiers = [{ id: '1', name: 'General Admission', price: 50, capacity: 200, available: 120 }];
      }
      const overall = tiers.reduce((s, t) => s + (Number(t.capacity) || 0), 0);
      const wizard = buildWizard(ev, tiers, overall);

      const ordRes = await seedOrdersForEvent(ev, orgId, tiers, buyers);
      const checkins = await seedCheckins(ev, orgId, ordRes.confirmed);
      const netCents = Math.round(ordRes.grossCents * 0.93);

      await query(
        `INSERT INTO organizer_events
           (id, org_id, title, description, cover_image, category_type, start_at, end_at,
            venue_name, venue_city, status, ticketing_mode, capacity, tickets_sold, checkins,
            gross_revenue_cents, net_revenue_cents, wizard_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 'normal', ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           org_id=VALUES(org_id), title=VALUES(title), description=VALUES(description),
           cover_image=VALUES(cover_image), category_type=VALUES(category_type),
           start_at=VALUES(start_at), end_at=VALUES(end_at), venue_name=VALUES(venue_name),
           venue_city=VALUES(venue_city), status='live', ticketing_mode='normal',
           capacity=VALUES(capacity), tickets_sold=VALUES(tickets_sold), checkins=VALUES(checkins),
           gross_revenue_cents=VALUES(gross_revenue_cents), net_revenue_cents=VALUES(net_revenue_cents),
           wizard_json=VALUES(wizard_json)`,
        [ev.id, orgId, ev.title, ev.description || '', ev.image || '', ev.category || 'concerts',
         ev.date_str || null, ev.end_str || null, ev.venue || '', ev.city || '',
         overall, ordRes.soldQty, checkins, ordRes.grossCents, netCents, JSON.stringify(wizard)]
      );

      orgSold += ordRes.soldQty;
      orgGrossCents += ordRes.grossCents;
      orgCheckins += checkins;
    }

    const orgNetCents = Math.round(orgGrossCents * 0.93);
    await query(
      'INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance_cents=VALUES(balance_cents)',
      [orgId, orgNetCents]
    );
    await query(
      'INSERT INTO organizer_audit (org_id, action, detail) VALUES (?, ?, ?)',
      [orgId, 'account_provisioned', JSON.stringify({ events: evs.length, ticketsSold: orgSold })]
    );

    summary.push({ name, email, events: evs.length, sold: orgSold, gross: (orgGrossCents / 100).toFixed(0), checkins: orgCheckins });
  }

  // Cleanup: archive leftover junk test events (they have no matching public row).
  const junk = ['ree', 'te', 'test5', 'Panel Test Night', 'Panel Test Night (Edition)'];
  await query(
    `UPDATE organizer_events SET status='archived' WHERE title IN (${junk.map(() => '?').join(',')})`,
    junk
  );

  console.log('\n========== SEED COMPLETE ==========');
  console.log(`Login password for EVERY organizer below: ${ORG_PASSWORD}\n`);
  console.table(summary);
  console.log('\nBuyers seeded:', buyers.length, '| Orders/check-ins regenerated fresh.');
  process.exit(0);
}

main().catch((e) => {
  console.error('SEED FAILED:', e);
  process.exit(1);
});
