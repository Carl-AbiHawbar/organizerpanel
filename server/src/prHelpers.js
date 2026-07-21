import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
const ORG_MODULES = [
  'dashboard', 'events', 'orders', 'attendees', 'checkin', 'pr',
  'analytics', 'finance', 'users', 'settings', 'audit',
];

const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS) || 12;
const PUBLIC_SITE_ORIGIN = (process.env.PUBLIC_SITE_ORIGIN || 'https://stage009.tazaker.co').replace(/\/$/, '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** URL-safe slug from promoter display name (for share links). */
export function slugifyPrName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Public event URL: site + event id + PR account id + name slug (+ optional link code). */
export function buildPrEventUrl(eventId, accountId, accountName, linkCode) {
  if (!eventId || !accountId) return undefined;
  const slug = slugifyPrName(accountName);
  const u = new URL(`${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(eventId)}`);
  u.searchParams.set('pr', String(accountId));
  if (slug) u.searchParams.set('prName', slug);
  if (linkCode) u.searchParams.set('prCode', String(linkCode));
  return u.toString();
}

function randomPassword() {
  return crypto.randomBytes(4).toString('hex');
}

/**
 * Create a portal login for a PR account (role=pr, pr module view only).
 * Returns { userId, email, password } or null if no email.
 */
export async function createPrPortalUser(orgId, accountId, accountName, email, password, actorUserId) {
  const emailNorm = String(email || '').trim().toLowerCase();
  if (!emailNorm || !EMAIL_RE.test(emailNorm)) {
    const err = new Error('A valid email is required to create a PR login');
    err.status = 400;
    throw err;
  }
  const [dup] = await query('SELECT id FROM organizer_users WHERE email = ? LIMIT 1', [emailNorm]);
  if (dup) {
    const err = new Error('This email is already used by another account');
    err.status = 409;
    throw err;
  }
  const pwd = password && String(password).length >= 6 ? String(password) : randomPassword();
  const userId = crypto.randomUUID();
  const hash = await bcrypt.hash(pwd, BCRYPT_ROUNDS);
  const display = String(accountName || emailNorm.split('@')[0]).slice(0, 255);
  await query(
    `INSERT INTO organizer_users (id, email, password_hash, org_id, is_root, display_name, role, pr_account_id)
     VALUES (?, ?, ?, ?, 0, ?, 'pr', ?)`,
    [userId, emailNorm, hash, orgId, display, accountId]
  );
  for (const m of ORG_MODULES) {
    const lvl = m === 'pr' ? 'view' : 'none';
    await query(
      `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE level = VALUES(level)`,
      [userId, m, lvl]
    );
  }
  await query(
    'UPDATE organizer_pr_accounts SET user_id = ?, email = ? WHERE id = ? AND org_id = ?',
    [userId, emailNorm, accountId, orgId]
  );
  return { userId, email: emailNorm, password: pwd };
}

export function mapPrSaleRow(r) {
  return {
    id: r.id,
    prAccountId: r.pr_account_id,
    accountName: r.account_name || '—',
    allocationId: r.allocation_id,
    eventId: r.event_id,
    eventTitle: r.event_title || r.event_id,
    ticketTypeName: r.ticket_type_name || '—',
    linkId: r.pr_link_id || undefined,
    linkCode: r.link_code || undefined,
    orderId: r.order_id || undefined,
    qty: Number(r.qty) || 1,
    note: r.note || '',
    status: r.status,
    source: r.source,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    confirmedAt: r.confirmed_at ? new Date(r.confirmed_at).toISOString() : undefined,
  };
}
