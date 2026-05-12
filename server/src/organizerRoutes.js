import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';

export const ORG_MODULES = [
  'dashboard',
  'events',
  'orders',
  'attendees',
  'checkin',
  'pr',
  'analytics',
  'finance',
  'users',
  'settings',
  'audit',
];

const LEVEL = { none: 0, view: 1, edit: 2 };

const SESSION_MINUTES = Number(process.env.ORG_SESSION_MINUTES) || 60 * 24;

function createSessionToken(userId) {
  const token = `org_${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000);
  return { token, expiresAt };
}

async function audit(orgId, userId, action, detail) {
  try {
    await query(
      'INSERT INTO organizer_audit (org_id, user_id, action, detail) VALUES (?, ?, ?, ?)',
      [orgId, userId || null, action, detail ? JSON.stringify(detail).slice(0, 4000) : null]
    );
  } catch (e) {
    console.error('audit insert failed', e);
  }
}

async function getPermissions(userId) {
  const rows = await query('SELECT module, level FROM organizer_permissions WHERE organizer_user_id = ?', [userId]);
  const m = {};
  for (const r of rows) m[r.module] = r.level;
  return m;
}

async function seedRootPermissions(userId) {
  for (const mod of ORG_MODULES) {
    await query(
      `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, 'edit')
       ON DUPLICATE KEY UPDATE level = 'edit'`,
      [userId, mod]
    );
  }
}

async function ensureUserOrg(userRow) {
  if (userRow.org_id) return userRow;
  const orgId = crypto.randomUUID();
  const name = `${userRow.email.split('@')[0]} Organization`;
  await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, name]);
  await query('UPDATE organizer_users SET org_id = ?, is_root = 1 WHERE id = ?', [orgId, userRow.id]);
  await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0) ON DUPLICATE KEY UPDATE org_id = org_id', [orgId]);
  await seedRootPermissions(userRow.id);
  return { ...userRow, org_id: orgId, is_root: 1 };
}

function parseWizard(wizardJson) {
  if (!wizardJson) return {};
  try {
    return typeof wizardJson === 'string' ? JSON.parse(wizardJson) : wizardJson;
  } catch {
    return {};
  }
}

function hasSellableInventory(wizard) {
  const tickets = wizard?.tickets || wizard?.step5?.tickets || [];
  return tickets.some((t) => Number(t.capacity) > 0);
}

function mapEventRow(row) {
  const w = parseWizard(row.wizard_json);
  const start = row.start_at ? new Date(row.start_at) : null;
  const timeStr = start
    ? start.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '';
  return {
    id: row.id,
    title: row.title,
    pendingNote: row.pending_note || undefined,
    date: start ? start.toISOString().slice(0, 10) : '',
    time: timeStr,
    venue: row.venue_name || w?.dateVenue?.venue || '',
    city: row.venue_city || w?.dateVenue?.address || '',
    status: row.status,
    rejectionNote: row.rejection_note || undefined,
    ticketingMode: row.ticketing_mode === 'seat_map' ? 'seat-map' : row.ticketing_mode === 'pass' ? 'pass' : 'normal',
    ticketsSold: row.tickets_sold ?? 0,
    capacity: row.capacity ?? 0,
    grossRevenue: Math.round((row.gross_revenue_cents || 0) / 100),
    checkins: row.checkins ?? 0,
    lastUpdated: row.updated_at ? new Date(row.updated_at).toISOString().slice(0, 10) : '',
    wizard: w,
  };
}

async function startSessionForOrganizerUser(userRow) {
  const user = await ensureUserOrg(userRow);
  const { token, expiresAt } = createSessionToken(user.id);
  await query('INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)', [
    token,
    user.id,
    expiresAt,
  ]);
  return {
    token,
    email: user.email,
    expiresAt: expiresAt.toISOString(),
    userId: user.id,
    orgId: user.org_id,
    displayName: user.display_name || user.email.split('@')[0],
    isRoot: Boolean(user.is_root),
  };
}

export function registerOrganizerRoutes(app) {
  app.post('/auth/signup', async (req, res) => {
    try {
      const { email, password, phoneNumber, country } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required' });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }
      const emailNorm = String(email).trim().toLowerCase();

      const [existing] = await query(
        'SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE email = ?',
        [emailNorm]
      );
      if (existing) {
        const match = await bcrypt.compare(String(password), existing.password_hash);
        if (!match) {
          return res.status(409).json({
            message: 'This email is already registered. Open Sign in and use the correct password.',
          });
        }
        const body = await startSessionForOrganizerUser(existing);
        await audit(body.orgId, body.userId, 'login', { email: body.email, via: 'signup_existing_email' });
        return res.status(200).json({ ...body, existingAccount: true });
      }

      const userId = crypto.randomUUID();
      const orgId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(String(password), 10);
      const displayName = emailNorm.split('@')[0] || 'Organizer';
      const orgName = `${displayName}'s Org`;

      await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, orgName]);
      await query(
        `INSERT INTO organizer_users (id, email, password_hash, phone_number, country, org_id, is_root, display_name, role)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, 'organizer')`,
        [userId, emailNorm, passwordHash, phoneNumber || null, country || null, orgId, displayName]
      );
      await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [orgId]);
      await seedRootPermissions(userId);

      const body = await startSessionForOrganizerUser({
        id: userId,
        email: emailNorm,
        password_hash: passwordHash,
        org_id: orgId,
        is_root: 1,
        display_name: displayName,
        role: 'organizer',
      });

      res.status(201).json({ ...body, existingAccount: false });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate')) {
        return res.status(409).json({ message: 'An account with this email already exists' });
      }
      console.error('POST /auth/signup error:', err);
      res.status(500).json({ message: err.message || 'Signup failed' });
    }
  });

  app.post('/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required' });
      }
      const rows = await query(
        'SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE email = ?',
        [String(email).trim().toLowerCase()]
      );
      if (!rows || rows.length === 0) {
        return res.status(401).json({ message: 'No account found. Please sign up first.' });
      }
      const user = rows[0];
      const match = await bcrypt.compare(String(password), user.password_hash);
      if (!match) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }
      const body = await startSessionForOrganizerUser(user);
      await audit(body.orgId, body.userId, 'login', { email: body.email });
      res.json(body);
    } catch (err) {
      console.error('POST /auth/login error:', err);
      res.status(500).json({ message: err.message || 'Login failed' });
    }
  });

  app.post('/auth/logout', async (req, res) => {
    try {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7).trim() : null;
      if (token) {
        await query('DELETE FROM organizer_sessions WHERE token = ?', [token]);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('POST /auth/logout error:', err);
      res.status(500).json({ message: err.message || 'Logout failed' });
    }
  });

  async function loadSession(req, res, next) {
    try {
      const h = req.headers.authorization || '';
      if (!h.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      const token = h.slice(7).trim();
      const rows = await query(
        `SELECT s.organizer_user_id AS id, s.expires_at, u.email, u.org_id, u.is_root, u.role, u.display_name, o.name AS org_name
         FROM organizer_sessions s
         JOIN organizer_users u ON u.id = s.organizer_user_id
         LEFT JOIN organizer_orgs o ON o.id = u.org_id
         WHERE s.token = ?`,
        [token]
      );
      if (!rows.length) return res.status(401).json({ message: 'Session invalid' });
      const row = rows[0];
      if (new Date(row.expires_at) < new Date()) {
        return res.status(401).json({ message: 'Session expired' });
      }
      if (!row.org_id) {
        const [u] = await query('SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE id = ?', [
          row.id,
        ]);
        const fixed = await ensureUserOrg(u);
        row.org_id = fixed.org_id;
        row.is_root = fixed.is_root;
      }
      req.sessionToken = token;
      req.user = {
        id: row.id,
        email: row.email,
        orgId: row.org_id,
        isRoot: Number(row.is_root) === 1,
        role: row.role || 'organizer',
        displayName: row.display_name || row.email.split('@')[0],
        orgName: row.org_name,
      };
      req.perms = await getPermissions(row.id);
      next();
    } catch (e) {
      console.error('loadSession', e);
      res.status(500).json({ message: e.message || 'Auth error' });
    }
  }

  function requireModule(mod, min = 'view') {
    return (req, res, next) => {
      if (req.user.isRoot) return next();
      if (req.user.role === 'pr' && mod !== 'pr') {
        return res.status(403).json({ code: 'ACCESS_DENIED', message: "You don't have access… Ask your organizer admin." });
      }
      const p = req.perms[mod] || 'none';
      if (LEVEL[p] >= LEVEL[min]) return next();
      return res.status(403).json({ code: 'ACCESS_DENIED', message: "You don't have access… Ask your organizer admin." });
    };
  }

  async function copyEvent(sourceId, orgId, userId, { linkedEdition }) {
    const [src] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [sourceId, orgId]);
    if (!src) return null;
    const newId = crypto.randomUUID();
    const seriesId = linkedEdition ? src.series_id || crypto.randomUUID() : null;
    const title = linkedEdition ? `${src.title} (Edition)` : `${src.title} (Copy)`;
    await query(
      `INSERT INTO organizer_events (id, org_id, title, description, cover_image, category_type, start_at, end_at, venue_id, venue_name, venue_city,
        status, ticketing_mode, capacity, tickets_sold, checkins, gross_revenue_cents, net_revenue_cents, wizard_json, series_id, duplicate_of_id, pass_days, full_pass_only)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, 0, 0, 0, 0, ?, ?, ?, ?, ?)`,
      [
        newId,
        orgId,
        title,
        src.description,
        src.cover_image,
        src.category_type,
        src.start_at,
        src.end_at,
        src.venue_id,
        src.venue_name,
        src.venue_city,
        src.ticketing_mode,
        src.capacity,
        src.wizard_json,
        linkedEdition ? seriesId : null,
        sourceId,
        src.pass_days,
        src.full_pass_only,
      ]
    );
    if (linkedEdition && seriesId && !src.series_id) {
      await query('UPDATE organizer_events SET series_id = ? WHERE id = ?', [seriesId, sourceId]);
    }
    await audit(orgId, userId, linkedEdition ? 'event_linked_edition' : 'event_duplicate', { from: sourceId, to: newId });
    return newId;
  }

  app.get('/organizer/me', loadSession, async (req, res) => {
    const permissions = {};
    for (const m of ORG_MODULES) {
      permissions[m] = req.user.isRoot ? 'edit' : req.perms[m] || 'none';
    }
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        displayName: req.user.displayName,
        isRoot: req.user.isRoot,
        role: req.user.role,
        twoFactorEnabled: false,
      },
      org: { id: req.user.orgId, name: req.user.orgName },
      permissions,
    });
  });

  app.get('/organizer/dashboard', loadSession, requireModule('dashboard', 'view'), async (req, res) => {
    const orgId = req.user.orgId;
    const [agg] = await query(
      `SELECT
        COALESCE(SUM(gross_revenue_cents),0) AS gross_cents,
        COALESCE(SUM(net_revenue_cents),0) AS net_cents,
        COALESCE(SUM(tickets_sold),0) AS tickets,
        COALESCE(SUM(checkins),0) AS checkins
       FROM organizer_events WHERE org_id = ?`,
      [orgId]
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [salesToday] = await query(
      `SELECT COUNT(*) AS c, COALESCE(SUM(amount_cents),0) AS cents FROM organizer_orders WHERE org_id = ? AND created_at >= ?`,
      [orgId, today]
    );
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const [salesYesterday] = await query(
      `SELECT COUNT(*) AS c FROM organizer_orders WHERE org_id = ? AND created_at >= ? AND created_at < ?`,
      [orgId, y, today]
    );
    const upcoming = await query(
      `SELECT id, title, start_at, tickets_sold, capacity FROM organizer_events
       WHERE org_id = ? AND start_at >= NOW() ORDER BY start_at ASC LIMIT 5`,
      [orgId]
    );
    const orders = await query(
      `SELECT id, buyer_name AS buyerName, amount_cents AS amountCents, created_at AS createdAt, event_id AS eventId
       FROM organizer_orders WHERE org_id = ? ORDER BY created_at DESC LIMIT 8`,
      [orgId]
    );
    const evTitles = {};
    const evRows = await query('SELECT id, title FROM organizer_events WHERE org_id = ?', [orgId]);
    for (const e of evRows) evTitles[e.id] = e.title;

    res.json({
      grossRevenue: Math.round((agg?.gross_cents || 0) / 100),
      netRevenue: Math.round((agg?.net_cents || 0) / 100),
      ticketsSold: agg?.tickets || 0,
      checkins: agg?.checkins || 0,
      salesToday: salesToday?.c || 0,
      salesYesterday: salesYesterday?.c || 0,
      salesTodayAmount: Math.round((salesToday?.cents || 0) / 100),
      upcomingEvents: (upcoming || []).map((r) => ({
        id: r.id,
        title: r.title,
        date: r.start_at ? new Date(r.start_at).toISOString().slice(0, 10) : '',
        ticketsSold: r.tickets_sold || 0,
        capacity: r.capacity || 0,
      })),
      recentOrders: (orders || []).map((o) => ({
        id: o.id,
        buyer: o.buyerName,
        event: evTitles[o.eventId] || 'Event',
        amount: Math.round((o.amountCents || 0) / 100),
        date: o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : '',
      })),
    });
  });

  app.get('/organizer/venues', loadSession, requireModule('events', 'view'), async (req, res) => {
    const rows = await query(
      'SELECT id, name, address, city, lat, lng FROM organizer_venues WHERE org_id = ? ORDER BY name ASC',
      [req.user.orgId]
    );
    res.json(rows.map((r) => ({ id: r.id, name: r.name, address: r.address, city: r.city, lat: r.lat, lng: r.lng })));
  });

  app.post('/organizer/venues', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const { name, address, city, lat, lng } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Venue name is required' });
    const id = crypto.randomUUID();
    await query(
      'INSERT INTO organizer_venues (id, org_id, name, address, city, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, req.user.orgId, String(name).slice(0, 255), address || null, city || null, lat != null ? Number(lat) : null, lng != null ? Number(lng) : null]
    );
    await audit(req.user.orgId, req.user.id, 'venue_create', { id, name });
    res.status(201).json({ id });
  });

  app.get('/organizer/events', loadSession, requireModule('events', 'view'), async (req, res) => {
    const rows = await query(
      'SELECT * FROM organizer_events WHERE org_id = ? ORDER BY updated_at DESC',
      [req.user.orgId]
    );
    res.json(rows.map(mapEventRow));
  });

  app.post('/organizer/events/bulk', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const { ids, action } = req.body || {};
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ message: 'ids required' });
    const results = [];
    for (const id of ids) {
      const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [id, req.user.orgId]);
      if (!ev) continue;
      if (action === 'duplicate') {
        const nid = await copyEvent(id, req.user.orgId, req.user.id, { linkedEdition: false });
        if (nid) results.push({ id, newId: nid });
      } else if (action === 'linked_edition') {
        const nid = await copyEvent(id, req.user.orgId, req.user.id, { linkedEdition: true });
        if (nid) results.push({ id, newId: nid });
      } else if (action === 'submit' || action === 'publish') {
        const w = parseWizard(ev.wizard_json);
        if (!hasSellableInventory(w)) {
          results.push({ id, error: 'At least one sellable ticket type is required' });
          continue;
        }
        await query(`UPDATE organizer_events SET status='pending', pending_note=? WHERE id=?`, [
          'Submitted for approval',
          id,
        ]);
        await audit(req.user.orgId, req.user.id, 'publish_submit', { id });
        results.push({ id, status: 'pending' });
      } else if (action === 'unpublish') {
        await query(`UPDATE organizer_events SET status='unpublished' WHERE id=?`, [id]);
        await audit(req.user.orgId, req.user.id, 'event_unpublish', { id });
        results.push({ id, status: 'unpublished' });
      }
    }
    res.json({ results });
  });

  app.get('/organizer/events/:id', loadSession, requireModule('events', 'view'), async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Event not found' });
    res.json(mapEventRow(row));
  });

  app.post('/organizer/events', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const id = crypto.randomUUID();
    const wizard = req.body?.wizard || {};
    const title = String(req.body?.title || wizard?.basics?.title || 'Untitled event').slice(0, 255);
    const ticketingMode = wizard?.ticketingMode === 'seat-map' ? 'seat_map' : wizard?.passMode ? 'pass' : 'normal';
    const capacity = Number(wizard?.capacity?.overall || 0);
    const dv = wizard.dateVenue || {};
    const startAt = dv.startDate && dv.startTime ? `${dv.startDate} ${dv.startTime}:00` : null;
    const endAt = dv.endDate && dv.endTime ? `${dv.endDate} ${dv.endTime}:00` : null;
    await query(
      `INSERT INTO organizer_events (id, org_id, title, description, cover_image, category_type, start_at, end_at, venue_name, venue_city, status, ticketing_mode, capacity, wizard_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
      [
        id,
        req.user.orgId,
        title,
        wizard?.basics?.description || null,
        wizard?.basics?.coverImage || null,
        wizard?.basics?.category || null,
        startAt,
        endAt,
        dv.venue || null,
        dv.address || null,
        ticketingMode,
        capacity,
        JSON.stringify(wizard),
      ]
    );
    await audit(req.user.orgId, req.user.id, 'event_create', { id, title });
    res.status(201).json({ id });
  });

  app.put('/organizer/events/:id', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const [existing] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!existing) return res.status(404).json({ message: 'Event not found' });
    const wizard = req.body?.wizard || parseWizard(existing.wizard_json);
    const title = String(req.body?.title || wizard?.basics?.title || existing.title).slice(0, 255);
    const ticketingMode = wizard?.ticketingMode === 'seat-map' ? 'seat_map' : wizard?.passMode ? 'pass' : 'normal';
    const capacity = Number(wizard?.capacity?.overall ?? existing.capacity ?? 0);
    const dv = wizard.dateVenue || {};
    const startAt = dv.startDate && dv.startTime ? `${dv.startDate} ${dv.startTime}:00` : existing.start_at;
    const endAt = dv.endDate && dv.endTime ? `${dv.endDate} ${dv.endTime}:00` : existing.end_at;
    let nextStatus = existing.status;
    if (req.body?.forceStatus) nextStatus = req.body.forceStatus;
    else if (existing.status === 'live' && req.body?.contentChanged) nextStatus = 'pending';

    await query(
      `UPDATE organizer_events SET title=?, description=?, cover_image=?, category_type=?, start_at=?, end_at=?, venue_name=?, venue_city=?,
       ticketing_mode=?, capacity=?, wizard_json=?, status=?, pending_note=?
       WHERE id=? AND org_id=?`,
      [
        title,
        wizard?.basics?.description ?? existing.description,
        wizard?.basics?.coverImage ?? existing.cover_image,
        wizard?.basics?.category ?? existing.category_type,
        startAt,
        endAt,
        dv.venue ?? existing.venue_name,
        dv.address ?? existing.venue_city,
        ticketingMode,
        capacity,
        JSON.stringify(wizard),
        nextStatus,
        req.body?.pendingNote != null ? String(req.body.pendingNote).slice(0, 500) : existing.pending_note,
        req.params.id,
        req.user.orgId,
      ]
    );
    await audit(req.user.orgId, req.user.id, 'event_update', { id: req.params.id, title });
    res.json({ ok: true });
  });

  app.post('/organizer/events/:id/duplicate', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const newId = await copyEvent(req.params.id, req.user.orgId, req.user.id, { linkedEdition: false });
    if (!newId) return res.status(404).json({ message: 'Event not found' });
    res.status(201).json({ id: newId });
  });

  app.post('/organizer/events/:id/linked-edition', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const newId = await copyEvent(req.params.id, req.user.orgId, req.user.id, { linkedEdition: true });
    if (!newId) return res.status(404).json({ message: 'Event not found' });
    res.status(201).json({ id: newId });
  });

  app.post('/organizer/events/:id/publish-flow', loadSession, requireModule('events', 'edit'), async (req, res) => {
    const { action } = req.body || {};
    const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const w = parseWizard(ev.wizard_json);
    if (action === 'submit' || action === 'publish') {
      if (!hasSellableInventory(w)) {
        return res.status(400).json({ message: 'Cannot publish without at least one sellable inventory.' });
      }
      await query(`UPDATE organizer_events SET status='pending', pending_note=? WHERE id=?`, ['Submitted for approval', req.params.id]);
      await audit(req.user.orgId, req.user.id, 'publish_submit', { id: req.params.id });
      return res.json({ status: 'pending' });
    }
    if (action === 'unpublish') {
      await query(`UPDATE organizer_events SET status='unpublished' WHERE id=?`, [req.params.id]);
      await audit(req.user.orgId, req.user.id, 'event_unpublish', { id: req.params.id });
      return res.json({ status: 'unpublished' });
    }
    if (action === 'approve_sim') {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only root can simulate approval in dev.' });
      await query(`UPDATE organizer_events SET status='live', pending_note=NULL, rejection_note=NULL WHERE id=?`, [req.params.id]);
      await audit(req.user.orgId, req.user.id, 'event_approved', { id: req.params.id });
      return res.json({ status: 'live' });
    }
    if (action === 'reject_sim') {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only root can simulate rejection in dev.' });
      const note = String(req.body?.note || 'Rejected').slice(0, 500);
      await query(`UPDATE organizer_events SET status='rejected', rejection_note=? WHERE id=?`, [note, req.params.id]);
      return res.json({ status: 'rejected' });
    }
    return res.status(400).json({ message: 'Unknown action' });
  });

  app.get('/organizer/audit', loadSession, requireModule('audit', 'view'), async (req, res) => {
    const userId = req.query.userId || null;
    let sql = 'SELECT id, org_id, user_id AS userId, action, detail, created_at AS createdAt FROM organizer_audit WHERE org_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    const params = [req.user.orgId];
    if (userId) {
      sql += ' AND user_id = ?';
      params.push(userId);
    }
    sql += ' ORDER BY created_at DESC LIMIT 200';
    const rows = await query(sql, params);
    res.json(rows);
  });

  app.get('/organizer/team', loadSession, requireModule('users', 'view'), async (req, res) => {
    const rows = await query(
      `SELECT u.id, u.email, u.display_name AS displayName, u.is_root AS isRoot, u.role
       FROM organizer_users u WHERE u.org_id = ?`,
      [req.user.orgId]
    );
    const out = [];
    for (const r of rows) {
      const perms = await getPermissions(r.id);
      out.push({ ...r, permissions: perms });
    }
    res.json(out);
  });

  app.post('/organizer/team', loadSession, requireModule('users', 'edit'), async (req, res) => {
    if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can add team members.' });
    const { email, password, displayName, permissions } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
    const id = crypto.randomUUID();
    const hash = await bcrypt.hash(String(password), 10);
    try {
      await query(
        `INSERT INTO organizer_users (id, email, password_hash, org_id, is_root, display_name, role)
         VALUES (?, ?, ?, ?, 0, ?, 'organizer')`,
        [id, String(email).trim().toLowerCase(), hash, req.user.orgId, displayName || email]
      );
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email already in use' });
      throw e;
    }
    const perms = permissions && typeof permissions === 'object' ? permissions : {};
    for (const m of ORG_MODULES) {
      const lvl = perms[m] === 'edit' || perms[m] === 'view' ? perms[m] : 'none';
      await query(
        `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE level = VALUES(level)`,
        [id, m, lvl]
      );
    }
    await audit(req.user.orgId, req.user.id, 'team_user_create', { id, email });
    res.status(201).json({ id });
  });

  app.patch('/organizer/team/:userId', loadSession, requireModule('users', 'edit'), async (req, res) => {
    if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can update permissions.' });
    const { permissions } = req.body || {};
    const [member] = await query('SELECT id, is_root FROM organizer_users WHERE id = ? AND org_id = ?', [
      req.params.userId,
      req.user.orgId,
    ]);
    if (!member || Number(member.is_root) === 1) return res.status(400).json({ message: 'Invalid user' });
    for (const m of ORG_MODULES) {
      const lvl = permissions[m] === 'edit' || permissions[m] === 'view' ? permissions[m] : 'none';
      await query(
        `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE level = VALUES(level)`,
        [member.id, m, lvl]
      );
    }
    await audit(req.user.orgId, req.user.id, 'permission_update', { userId: member.id });
    res.json({ ok: true });
  });

  app.get('/organizer/finance/wallet', loadSession, requireModule('finance', 'view'), async (req, res) => {
    const [w] = await query('SELECT balance_cents FROM organizer_wallet WHERE org_id = ?', [req.user.orgId]);
    res.json({ balanceCents: w?.balance_cents ?? 0, balance: Math.round((w?.balance_cents ?? 0) / 100) });
  });

  app.get('/organizer/orders', loadSession, requireModule('orders', 'view'), async (req, res) => {
    const eventId = req.query.eventId;
    let sql = 'SELECT * FROM organizer_orders WHERE org_id = ?';
    const params = [req.user.orgId];
    if (eventId) {
      sql += ' AND event_id = ?';
      params.push(eventId);
    }
    sql += ' ORDER BY created_at DESC LIMIT 100';
    const rows = await query(sql, params);
    res.json(
      rows.map((o) => ({
        id: o.id,
        buyerName: o.buyer_name,
        email: o.buyer_email,
        amount: Math.round((o.amount_cents || 0) / 100),
        eventId: o.event_id,
        status: o.status,
        date: o.created_at,
      }))
    );
  });

  app.get('/organizer/attendees', loadSession, requireModule('attendees', 'view'), async (req, res) => {
    res.json([]);
  });
}
