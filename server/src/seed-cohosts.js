/**
 * Seed EXAMPLE co-hosted events + promote artist Nemr to an organizer.
 *
 * Why this exists: Feature A (multi-organizer co-hosting) + Feature B (artist→organizer
 * promotion) shipped across all 3 repos on 2026-07-01, but there was no live data that
 * exercised them. This standalone script provisions concrete examples against the SHARED
 * `tazaker_dev` DB so the storefront, org-panel and admin all show real co-hosted events:
 *   - 3 public `events` (co2/co3/co4) with 2, 3 and 4 participants respectively
 *   - each mirrored into `organizer_events` (lead-owned) + full
 *     `organizer_event_collaborators` rows (lead + cohosts/presenter, all 'accepted')
 *   - revenue_share_bps per event sums to exactly 10000
 *   - `events.co_organizers_json` written in the public contract shape (§2 / §10) so Elio's
 *     GET /events/:id exposes coOrganizers[] (no money leaks publicly)
 *   - artist Nemr (a31) promoted: gets an `organizer_orgs` row (artist_id linked), a root
 *     login, wallet, and `artists.organizer_org_id` stamped — but NO public `organizers`
 *     row (one identity, artist stays an artist; Feature B decision).
 *
 * Idempotent — safe to re-run: organizers/orgs/users are resolved-or-created and reused;
 * events + organizer_events upsert via ON DUPLICATE KEY UPDATE; for the 3 seeded event ids
 * the collaborator rows are DELETEd then re-inserted so a re-run reproduces the exact set.
 *
 * Run from server/:  DB_PASSWORD=... node src/seed-cohosts.js
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';

// One shared, known password for every provisioned organizer login (dev/stage data).
const ORG_PASSWORD = 'Tazaker2026!';
const DEFAULT_LOGO = '/im-org/placeholder.png';

// Reuse the same org module keys the panel uses for a co-host's granted access.
// Byte-identical to organizerRoutes.js DEFAULT_COLLAB_PERMISSIONS so cohost rows here
// match what the live invite flow would have written.
const DEFAULT_COLLAB_PERMISSIONS = { events: 'view', orders: 'view', attendees: 'view', checkin: 'edit', analytics: 'view', finance: 'view' };
// Full org module perms for a provisioned root login (mirrors seed-organizers.js ORG_MODULES).
const ORG_MODULES = [
  'dashboard', 'events', 'orders', 'attendees', 'checkin', 'pr',
  'analytics', 'finance', 'users', 'settings', 'audit',
];

const uuid = () => crypto.randomUUID();

function slugify(s) {
  return String(s || '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'organizer';
}
function emailFor(name) {
  return `${slugify(name)}@tazaker.co`;
}

// Event card / hero images: reuse the same hero-banners as Home + the ?v= cache-bust that
// Tazaker-Elio/server/src/seed.js uses, so co-hosted events look native next to the catalog.
const HERO_IMG_V = '?v=3';
const heroEventImage = (n) => `/media/hero-banners/hero-banner-${n}.png${HERO_IMG_V}`;

/* ------------------------------------------------------------------ *
 * Organizer provisioning (public organizers + panel org + root user)
 * ------------------------------------------------------------------ */

/** Resolve (or create) the public `organizers` row for an organizer name. Reuses a seeded row (o1..o13) when present. */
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

/** Upsert the panel org (organizer_orgs) linked to a public organizer + its wallet. */
async function upsertOrg(name, city, publicOrgId, logoUrl, bio) {
  const [existing] = await query(
    'SELECT id FROM organizer_orgs WHERE public_organizer_id = ? LIMIT 1',
    [publicOrgId]
  );
  let id;
  if (existing) {
    id = existing.id;
    await query(
      'UPDATE organizer_orgs SET name=?, city=?, logo_url=COALESCE(logo_url, ?), description=COALESCE(description, ?) WHERE id=?',
      [name, city || null, logoUrl || DEFAULT_LOGO, bio || null, id]
    );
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

/** Upsert a root organizer login under an org, resetting the password to the known one + full perms. */
async function upsertRootUser(orgId, name, email) {
  const addr = email || emailFor(name);
  const pwd = await bcrypt.hash(ORG_PASSWORD, 12); // T16: cost >=12
  const [existing] = await query('SELECT id FROM organizer_users WHERE email = ? LIMIT 1', [addr]);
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
  return { userId, email: addr };
}

/** Ensure a normal organizer (public organizers row + panel org + root user). Returns {orgId, publicOrgId, name}. */
async function ensureOrganizer(name, city) {
  const pub = await resolvePublicOrganizer(name, city);
  const orgId = await upsertOrg(name, city, pub.id, pub.logo_url, pub.bio);
  await upsertRootUser(orgId, name);
  return { orgId, publicOrgId: pub.id, name };
}

/* ------------------------------------------------------------------ *
 * Feature B — promote artist Nemr (a31) to an organizer (no public organizers row)
 * ------------------------------------------------------------------ */

/**
 * Promote the given artist id: create an artist-backed organizer_orgs (artist_id linked),
 * a root login, wallet, and stamp artists.organizer_org_id. Deliberately does NOT create a
 * public `organizers` row — the artist keeps one identity (Feature B). Returns {orgId, artistId, name}.
 */
async function promoteArtist(artistId) {
  const [artist] = await query(
    'SELECT id, name, image_url, bio, organizer_org_id FROM artists WHERE id = ? LIMIT 1',
    [artistId]
  );
  if (!artist) throw new Error(`Artist ${artistId} not found — run Tazaker-Elio seed first.`);

  // Already promoted → reuse the existing org.
  if (artist.organizer_org_id) {
    const [org] = await query('SELECT id FROM organizer_orgs WHERE id = ? LIMIT 1', [artist.organizer_org_id]);
    if (org) {
      await query('INSERT IGNORE INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [org.id]);
      await upsertRootUser(org.id, artist.name, 'nemr@tazaker.co');
      return { orgId: org.id, artistId, name: artist.name };
    }
  }

  // If a prior run created the org but failed to stamp the artist, reuse it by artist_id.
  const [byArtist] = await query('SELECT id FROM organizer_orgs WHERE artist_id = ? LIMIT 1', [artistId]);
  let orgId = byArtist?.id;
  if (!orgId) {
    orgId = uuid();
    await query(
      `INSERT INTO organizer_orgs (id, name, artist_id, logo_url, description)
       VALUES (?, ?, ?, ?, ?)`,
      [orgId, artist.name, artistId, artist.image_url || null, artist.bio || null]
    );
  } else {
    await query(
      'UPDATE organizer_orgs SET name=?, logo_url=COALESCE(logo_url, ?), description=COALESCE(description, ?) WHERE id=?',
      [artist.name, artist.image_url || null, artist.bio || null, orgId]
    );
  }
  await query('INSERT IGNORE INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [orgId]);
  await upsertRootUser(orgId, artist.name, 'nemr@tazaker.co');
  await query('UPDATE artists SET organizer_org_id = ? WHERE id = ?', [orgId, artistId]);
  return { orgId, artistId, name: artist.name };
}

/* ------------------------------------------------------------------ *
 * Panel wizard JSON (mirrors seed-organizers.js buildWizard)
 * ------------------------------------------------------------------ */

function buildWizard(ev, tiers, overall) {
  const startDate = ev.date ? ev.date.slice(0, 10) : null;
  const startTime = ev.date ? ev.date.slice(11, 16) : '20:00';
  return {
    basics: {
      title: ev.title,
      description: ev.description || '',
      coverImage: ev.image || '',
      category: ev.category || 'concerts',
    },
    dateVenue: { startDate, startTime, endDate: startDate, endTime: '23:00', venue: ev.venue || '', address: ev.city || '' },
    ticketingMode: 'normal',
    capacity: { overall },
    // Co-hosted club/festival nights are the exact case that wants a door guestlist (VIP/press/comp) —
    // unlike VendorCreateEvent.tsx's real wizard, this build path had no step 7, so the switch just
    // never got flipped and every seeded co-host event was missing the tab in VendorEventDetail.tsx.
    guestlistEnabled: true,
    guestlist: [],
    tickets: tiers.map((t) => ({
      id: String(t.id),
      name: t.name,
      price: Number(t.price) || 0,
      capacity: Number(t.capacity) || 0,
      visibility: 'public',
    })),
  };
}

/* ------------------------------------------------------------------ *
 * The 3 example co-hosted events
 * ------------------------------------------------------------------ */

const FUTURE = {
  co2: '2026-10-10 22:00:00',
  co3: '2026-10-24 18:00:00',
  co4: '2026-11-07 11:00:00',
};

// participants[]: { name, kind:'organizer'|'artist', role:'lead'|'cohost'|'presenter', bps }
// The first entry is the lead. bps per event MUST sum to exactly 10000.
const CO_EVENTS = [
  {
    id: 'co2',
    title: 'Clique x AUB — Campus Takeover',
    description: 'Clique and AUB join forces for a co-hosted campus night: two crews, one dancefloor. A rare cross-org collaboration bringing club production to the AUB student scene.',
    category: 'concerts',
    image: heroEventImage(2),
    venue: 'AUB Green Field',
    city: 'Beirut',
    date: FUTURE.co2,
    ticket_types: [
      { id: '1', name: 'General Admission', price: 40, available: 380, capacity: 500 },
      { id: '2', name: 'Early Entry', price: 55, available: 180, capacity: 250 },
      { id: '3', name: 'VIP', price: 110, available: 60, capacity: 80 },
    ],
    participants: [
      { name: 'Clique', kind: 'organizer', role: 'lead', bps: 6000 },
      { name: 'AUB', kind: 'organizer', role: 'cohost', bps: 4000 },
    ],
  },
  {
    id: 'co3',
    title: 'Aegis Festival x Venture Lifestyle feat. Nemr',
    description: 'Three names, one open-air night: Aegis Festival leads, Venture Lifestyle co-hosts, and comedian Nemr presents a special live set between stages. A festival-meets-comedy crossover.',
    category: 'festivals',
    image: heroEventImage(3),
    venue: 'Beirut Waterfront',
    city: 'Beirut',
    date: FUTURE.co3,
    ticket_types: [
      { id: '1', name: 'Standard', price: 50, available: 700, capacity: 900 },
      { id: '2', name: 'Premium Seating', price: 90, available: 200, capacity: 300 },
      { id: '3', name: 'VIP Table (seats 2)', price: 220, available: 40, capacity: 60 },
    ],
    participants: [
      { name: 'Aegis Festival', kind: 'organizer', role: 'lead', bps: 5000 },
      { name: 'Venture Lifestyle', kind: 'organizer', role: 'cohost', bps: 3000 },
      { name: 'Nemr', kind: 'artist', role: 'presenter', bps: 2000 },
    ],
  },
  {
    id: 'co4',
    title: 'CREATOR SUMMIT x Mindhub x Soult Beach feat. Nemr',
    description: 'The biggest co-hosted lineup yet: CREATOR SUMMIT leads with Mindhub and Soult Beach co-hosting a day-to-night festival, with Nemr presenting the closing showcase. Four partners, one flagship event.',
    category: 'festivals',
    image: heroEventImage(6),
    venue: 'Soult Beach',
    city: 'Batroun',
    date: FUTURE.co4,
    ticket_types: [
      { id: '1', name: 'Day Pass', price: 60, available: 800, capacity: 1000 },
      { id: '2', name: 'Weekend', price: 120, available: 300, capacity: 400 },
      { id: '3', name: 'VIP Cabana (seats 4)', price: 480, available: 30, capacity: 50 },
    ],
    participants: [
      { name: 'CREATOR SUMMIT', kind: 'organizer', role: 'lead', bps: 4000 },
      { name: 'Mindhub', kind: 'organizer', role: 'cohost', bps: 2500 },
      { name: 'Soult Beach', kind: 'organizer', role: 'cohost', bps: 2000 },
      { name: 'Nemr', kind: 'artist', role: 'presenter', bps: 1500 },
    ],
  },
];

// City per organizer for public-organizers provisioning (matches Elio SEED_ORGANIZERS).
const ORG_CITY = {
  'Clique': 'Beirut',
  'AUB': 'Beirut',
  'Aegis Festival': 'Beirut',
  'Venture Lifestyle': 'Beirut',
  'Mindhub': 'Beirut',
  'CREATOR SUMMIT': 'Beirut',
  'Soult Beach': 'Batroun',
};

async function main() {
  console.log('> Ensuring schema…');
  await ensureOrganizerSchema();

  // Feature B: promote Nemr (a31) once; reused by any event that has him as a participant.
  console.log('> Promoting artist Nemr (a31) → organizer…');
  const nemr = await promoteArtist('a31'); // { orgId, artistId:'a31', name:'Nemr' }

  // Resolve every DISTINCT organizer name used as lead/cohost across the 3 events.
  const orgNames = new Set();
  for (const ev of CO_EVENTS) {
    for (const p of ev.participants) {
      if (p.kind === 'organizer') orgNames.add(p.name);
    }
  }
  console.log('> Ensuring organizers:', [...orgNames].join(', '));
  const orgByName = new Map(); // name -> { orgId, publicOrgId, name }
  for (const name of orgNames) {
    orgByName.set(name, await ensureOrganizer(name, ORG_CITY[name] || null));
  }

  // Resolver for a participant → its ids for both the public co_organizers_json and the
  // panel collaborator row. For an artist, the collaborator org_id is the PROMOTED org id,
  // NOT the artist id; the public shape uses {type:'artist', id:<artistId>}.
  function resolve(p) {
    if (p.kind === 'artist') {
      // Only Nemr (a31) is used as an artist participant here.
      return { orgId: nemr.orgId, publicType: 'artist', publicId: nemr.artistId, name: nemr.name };
    }
    const o = orgByName.get(p.name);
    return { orgId: o.orgId, publicType: 'organizer', publicId: o.publicOrgId, name: o.name };
  }

  const seededIds = CO_EVENTS.map((e) => e.id);
  // Re-runnable: wipe the collaborator rows for these events, then re-insert the full set.
  console.log('> Clearing existing collaborator rows for', seededIds.join(', '), '…');
  await query(
    `DELETE FROM organizer_event_collaborators WHERE event_id IN (${seededIds.map(() => '?').join(',')})`,
    seededIds
  );

  const summary = [];
  for (const ev of CO_EVENTS) {
    const lead = ev.participants[0];
    const leadRes = resolve(lead);
    const leadOrgId = leadRes.orgId;
    const overall = ev.ticket_types.reduce((s, t) => s + (Number(t.capacity) || 0), 0);

    // Sanity: participant shares must sum to exactly 10000 (the derived-balance invariant).
    const totalBps = ev.participants.reduce((s, p) => s + p.bps, 0);
    if (totalBps !== 10000) {
      throw new Error(`${ev.id}: revenue_share_bps sum is ${totalBps}, must be 10000`);
    }

    // --- Public co_organizers_json (contract §2/§10): ordered, lead first, NO money. ---
    const coOrganizers = ev.participants.map((p, idx) => {
      const r = resolve(p);
      return { type: r.publicType, id: r.publicId, name: r.name, role: p.role, sortOrder: idx };
    });

    // --- Public events row (storefront). Minimal safe column set (matches Elio seed.js) + hidden/co_organizers_json. ---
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
        ev.id, ev.title, ev.description, ev.image, ev.date, ev.venue, ev.city,
        leadRes.name, ev.category,
        Math.min(...ev.ticket_types.map((t) => Number(t.price) || 0)),
        JSON.stringify(ev.ticket_types),
        JSON.stringify(coOrganizers),
      ]
    );

    // --- Panel mirror (organizer_events), lead-owned, live. ---
    const wizard = buildWizard(ev, ev.ticket_types, overall);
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
      [ev.id, leadOrgId, ev.title, ev.description, ev.image, ev.category, ev.date,
       ev.venue, ev.city, overall, JSON.stringify(wizard)]
    );

    // --- Collaborator rows: EVERY participant (lead + cohosts/presenter), all 'accepted'. ---
    for (let idx = 0; idx < ev.participants.length; idx++) {
      const p = ev.participants[idx];
      const r = resolve(p);
      const isLead = p.role === 'lead';
      const permsJson = isLead ? null : JSON.stringify({ ...DEFAULT_COLLAB_PERMISSIONS });
      await query(
        `INSERT INTO organizer_event_collaborators
           (id, event_id, org_id, lead_org_id, role, status, permissions_json, revenue_share_bps,
            invited_by_user_id, sort_order, responded_at)
         VALUES (?, ?, ?, ?, ?, 'accepted', ?, ?, NULL, ?, NOW())`,
        [uuid(), ev.id, r.orgId, leadOrgId, p.role, permsJson, p.bps, idx]
      );
    }

    summary.push({
      id: ev.id,
      title: ev.title,
      lead: leadRes.name,
      participants: ev.participants.map((p) => `${p.name}(${p.role} ${p.bps / 100}%)`).join(', '),
    });
  }

  console.log('\n========== CO-HOST SEED COMPLETE ==========');
  console.log(`Organizer login password (every account): ${ORG_PASSWORD}`);
  console.log(`Nemr promoted → organizer_orgs.id=${nemr.orgId} (login nemr@tazaker.co), artists.a31.organizer_org_id set, NO public organizers row.`);
  console.table(summary);
  console.log('\nStorefront URLs:');
  console.log('  http://localhost:8080/events/co2');
  console.log('  http://localhost:8080/events/co3');
  console.log('  http://localhost:8080/events/co4');
  console.log('  http://localhost:8080/artists/a31   (Nemr — artist-organizer profile)');

  // Close the shared pool so the process exits cleanly.
  try {
    const { getPool } = await import('./db.js');
    const p = await getPool();
    if (p) await p.end();
  } catch { /* pool may already be closed */ }
  process.exit(0);
}

main().catch((e) => {
  console.error('CO-HOST SEED FAILED:', e);
  process.exit(1);
});
