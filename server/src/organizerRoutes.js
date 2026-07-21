import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { query } from './db.js';
import { authCredentialsLimiter, uploadsLimiter, autoLoginLimiter, assistantBurstLimiter, assistantUserLimiter } from './security-middleware.js';
import { generateBase32Secret, verifyTotp, otpauthUri, generateOtpCode } from './totp.js';
import { buildSystemPrompt, REFUSAL_REPLY, NOT_CONFIGURED_REPLY, EMPTY_REPLY } from './assistant/knowledge.js';
import { classifyMessage } from './assistant/gate.js';
import { callAssistant, isAssistantConfigured, AssistantError } from './assistant/provider.js';
import { sendMail, sendWhatsApp } from './mailer.js';
import { warmInstallmentBounds, getInstallmentBounds } from './installmentMath.js';
import { getSettingNumber } from './settingsClient.js';
import { verifyAndReencodeImage, SHARP_FORMAT_BY_EXT } from './imageValidation.js';
import { extractRecurrence } from './recurrence.js';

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

// Phase 3 settings console: auth.organizer_session_minutes is the live source; ORG_SESSION_MINUTES
// env var is now a fallback-of-fallback only (kept so an unset settings row still behaves exactly
// as before this change — 30 days). Also fixes drift with Tazaker-Elio's own hardcoded session
// length during the cross-origin organizer-login handoff — both now read this same settings key.
const SESSION_MINUTES_ENV_DEFAULT = Number(process.env.ORG_SESSION_MINUTES) || 60 * 24 * 30; // 30 days — no-login panel
const AUTO_LOGIN = process.env.AUTO_LOGIN !== '0';
const DEFAULT_ORG_NAME = process.env.DEFAULT_ORG_NAME || 'Tazaker Organizer';
const DEFAULT_ORG_EMAIL = (process.env.DEFAULT_ORG_EMAIL || 'organizer@tazaker.co').trim().toLowerCase();
// The public ticket-selling site (Tazaker-Elio) that reads the shared `events` table.
const PUBLIC_SITE_ORIGIN = (process.env.PUBLIC_SITE_ORIGIN || 'https://stage009.tazaker.co').replace(/\/$/, '');
// This panel's own public origin — uploaded images are referenced absolutely so the public site can load them.
const PANEL_PUBLIC_ORIGIN = (process.env.PANEL_PUBLIC_ORIGIN || 'https://organizer.tazaker.co').replace(/\/$/, '');
const PUBLIC_EVENT_COUNTRY = (process.env.PUBLIC_EVENT_COUNTRY || 'LB').toUpperCase().slice(0, 2);
const PUBLIC_PLACEHOLDER_IMAGE = '/media/images/events/placeholder.svg';
const DEFAULT_ORGANIZER_LOGO = '/media/navigation/explore-dropdown/exploreDD-org(orange).jpg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const UPLOAD_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
// Reverse of SHARP_FORMAT_BY_EXT — the extension a re-encoded upload is actually saved under.
const EXT_BY_FORMAT = { jpeg: '.jpg', png: '.png', webp: '.webp', gif: '.gif' };
// SEO fix batch 2026-07-21 (Q401): width variants written alongside the full-size upload so a
// phone never has to download a desktop-resolution card image — `<name>-800w.webp` / `-400w.webp`
// next to `<name>.webp`. Naming convention only (no DB column), so Tazaker-Elio's read side can
// derive srcset URLs from the one path it already stores. Skipped for gif (animated; same
// "left alone" call as the webp re-encode above).
const RESPONSIVE_WIDTHS = [800, 400];

/* ---------------- Two-factor auth ---------------- */
const TWO_FA_ISSUER = process.env.TWO_FA_ISSUER || DEFAULT_ORG_NAME;
const TWO_FA_ENROLL_TTL_MIN = 10;
const TWO_FA_LOGIN_TTL_MIN = 5;
const TWO_FA_MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Drop expired challenge rows so the table never accumulates dead state. */
function sweep2faChallenges() {
  return query('DELETE FROM organizer_2fa_challenges WHERE expires_at < NOW()').catch(() => {});
}

/** Shared `security` block returned by the account + settings endpoints. */
function twoFactorState(user) {
  const enabled = Number(user?.two_factor_enabled) === 1;
  const method = enabled ? user?.two_factor_method || null : null;
  return {
    twoFactorEnabled: enabled,
    twoFactorMethod: method,
    twoFactorEmail: method === 'email' && user?.two_factor_email ? maskEmail(user.two_factor_email) : null,
    passwordChangedAt: user?.password_changed_at ? new Date(user.password_changed_at).toISOString() : null,
    backupCodesRemaining: enabled ? parseBackupCodes(user?.two_factor_backup_codes).length : 0,
  };
}

/* ---------------- Two-factor recovery (backup) codes ----------------
 * One-time codes a user can use in place of their authenticator/email at sign-in.
 * Stored as a JSON array of bcrypt hashes; each is removed the moment it's used. */
const BACKUP_CODE_COUNT = 10;

/** Human-friendly one-time codes like "k3f9-x7m2" (no ambiguous 0/o/1/l/i characters). */
function generateBackupCodes(n = BACKUP_CODE_COUNT) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const one = () => {
    const bytes = crypto.randomBytes(8);
    let s = '';
    for (let i = 0; i < 8; i++) s += alphabet[bytes[i] % alphabet.length];
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  };
  return Array.from({ length: n }, one);
}

/** Normalize a code to its comparable form (strip separators, lowercase). */
const normalizeBackupCode = (c) => String(c || '').replace(/[^a-z0-9]/gi, '').toLowerCase();

async function hashBackupCodes(codes) {
  return Promise.all(codes.map((c) => bcrypt.hash(normalizeBackupCode(c), 10)));
}

function parseBackupCodes(raw) {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Consume a backup code if it matches; returns remaining count on success, or -1 on no match. */
async function consumeBackupCode(userId, input) {
  const norm = normalizeBackupCode(input);
  if (norm.length < 6) return -1;
  const [u] = await query('SELECT two_factor_backup_codes FROM organizer_users WHERE id = ?', [userId]);
  const hashes = parseBackupCodes(u?.two_factor_backup_codes);
  for (let i = 0; i < hashes.length; i++) {
    if (await bcrypt.compare(norm, hashes[i])) {
      hashes.splice(i, 1);
      await query('UPDATE organizer_users SET two_factor_backup_codes = ? WHERE id = ?', [JSON.stringify(hashes), userId]);
      return hashes.length;
    }
  }
  return -1;
}

/** Partially hide an address for "we sent a code to …" hints. */
function maskEmail(email) {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return String(email || '');
  const head = user.length <= 2 ? user.slice(0, 1) : user.slice(0, 2);
  return `${head}${'•'.repeat(Math.max(1, user.length - head.length))}@${domain}`;
}

/**
 * Deliver an OTP by email. Real delivery is opt-in: set SMTP_HOST (+ SMTP_USER/
 * SMTP_PASS) and `npm i nodemailer` and codes go to the inbox. With no SMTP
 * configured (this build), nothing is sent and the caller surfaces the code
 * in-app so the flow stays testable. Returns whether it actually went out.
 */
async function deliverOtpEmail(to, code, ttlMin) {
  if (!process.env.SMTP_HOST) {
    console.log(`[2fa] OTP for ${to}: ${code} (no SMTP configured — shown in-app)`);
    return { delivered: false };
  }
  try {
    const { default: nodemailer } = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === '1',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@tazaker.co',
      to,
      subject: `${TWO_FA_ISSUER} verification code`,
      text: `Your verification code is ${code}. It expires in ${ttlMin} minutes.`,
    });
    return { delivered: true };
  } catch (e) {
    console.error('deliverOtpEmail failed:', e.message);
    return { delivered: false };
  }
}

// Orders in these statuses count toward sold/revenue (refunded/cancelled don't).
const SOLD_STATUSES = new Set(['confirmed', 'refund_requested']);

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function createSessionToken() {
  const token = `org_${crypto.randomBytes(24).toString('hex')}`;
  const sessionMinutes = getSettingNumber('auth.organizer_session_minutes', SESSION_MINUTES_ENV_DEFAULT);
  const expiresAt = new Date(Date.now() + sessionMinutes * 60 * 1000);
  return { token, expiresAt };
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Payout details can carry bank/IBAN strings — audit only a recognizable tail. */
const maskTail = (s) => {
  const v = String(s || '');
  return v.length <= 4 ? v : `••••${v.slice(-4)}`;
};

/** Withdrawal destinations arrive as "Type — details"; keep the type, mask the details. */
const maskDestination = (s) => {
  const v = String(s || '');
  const i = v.indexOf(' — ');
  return i === -1 ? maskTail(v) : `${v.slice(0, i)} — ${maskTail(v.slice(i + 3))}`;
};

/** Local-date helpers — DB DATETIMEs are naive; keep date+time in the same (server) zone. */
function localDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const p = (x) => String(x).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}
function localTime(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const p = (x) => String(x).padStart(2, '0');
  return `${p(dt.getHours())}:${p(dt.getMinutes())}`;
}
// Full UTC instant (keeps time-of-day) so "Updated Xm ago" reads correctly,
// instead of collapsing to midnight via a date-only string.
function isoInstant(d) {
  if (!d) return '';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? '' : dt.toISOString();
}

function slugify(name) {
  return String(name || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 255);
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

function wizardTickets(wizard) {
  const t = wizard?.tickets || wizard?.step5?.tickets || [];
  return Array.isArray(t) ? t : [];
}

function hasSellableInventory(wizard) {
  return wizardTickets(wizard).some((t) => Number(t.capacity) > 0);
}

// Q394: organizers must write a real description before an event can be submitted/published.
// Kept simple per owner's note — one plain length floor, no separate approval step.
const MIN_EVENT_DESCRIPTION_LENGTH = 200;

function hasMinDescriptionLength(wizard) {
  return String(wizard?.basics?.description ?? '').trim().length >= MIN_EVENT_DESCRIPTION_LENGTH;
}

function parseItems(itemsJson) {
  try {
    const a = typeof itemsJson === 'string' ? JSON.parse(itemsJson) : itemsJson;
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

function orderQty(items) {
  const q = items.reduce((s, it) => s + (Number(it?.quantity) || 0), 0);
  return q > 0 ? q : 1;
}

function orderTicketType(items) {
  const names = [...new Set(items.map((it) => String(it?.name || '').trim()).filter(Boolean))];
  if (!names.length) return 'General';
  return names.length === 1 ? names[0] : 'Mixed';
}

function orderZone(items) {
  const seats = items.map((it) => it?.seat).filter(Boolean);
  if (!seats.length) return '—';
  const zones = [...new Set(seats.map((s) => String(s).split(/[\s-]/)[0]).filter(Boolean))];
  return zones.join(', ') || '—';
}

/* ------------------------------------------------------------------ */
/* Real order data (shared buyer_orders, read-only joins)              */
/* ------------------------------------------------------------------ */

/** All public-site buyer orders for this org's events, newest first, normalized. */
async function getOrgOrders(orgId, eventId = null) {
  let sql = `SELECT bo.*, oe.title AS oe_title
             FROM buyer_orders bo
             JOIN organizer_events oe ON oe.id = bo.event_id AND oe.org_id = ?`;
  const params = [orgId];
  if (eventId) {
    sql += ' AND bo.event_id = ?';
    params.push(eventId);
  }
  sql += ' ORDER BY bo.created_at DESC';
  const rows = await query(sql, params);
  return rows.map((o) => {
    const items = parseItems(o.items);
    return {
      id: o.id,
      eventId: o.event_id,
      eventTitle: o.event_title || o.oe_title || 'Event',
      buyerName: o.buyer_name || 'Guest',
      email: o.buyer_email || undefined,
      phone: o.buyer_phone || undefined,
      amount: round2(o.total),
      subtotal: round2(o.subtotal),
      fees: round2(o.fees),
      discount: round2(o.discount),
      paymentMode: o.payment_mode || 'full',
      currency: o.currency || 'USD',
      status: o.status || 'confirmed',
      ticketCode: o.ticket_code || undefined,
      // IN23: one order books exactly one occurrence/showtime (Tazaker-Elio buyer-account.js "Design
      // C" — one order = one occurrence). Surfaced so computeOrgStats can total sold/revenue PER
      // SHOWTIME, not just per ticket type (ticket types are shared across an event's showtimes).
      occurrenceId: o.occurrence_id || null,
      quantity: orderQty(items),
      ticketType: orderTicketType(items),
      zone: orderZone(items),
      items: items.map((it) => ({
        id: it?.id != null ? String(it.id) : undefined,
        name: String(it?.name || ''),
        quantity: Number(it?.quantity) || 0,
        price: round2(it?.price),
        seat: it?.seat || undefined,
      })),
      date: o.created_at ? new Date(o.created_at).toISOString() : '',
      createdAt: o.created_at ? new Date(o.created_at) : null,
    };
  });
}

async function getOrgCheckins(orgId) {
  return query('SELECT id, event_id, order_id, ticket_code, qty, source, scanner_id, created_at FROM organizer_checkins WHERE org_id = ?', [orgId]);
}

// Q76 (2026-07-20): net ticket principal actually COLLECTED for one order, in integer cents —
// the only valid basis for an organizer's payable balance/net revenue. A full-payment order
// collects subtotal-discount immediately; a still-active (not fully paid) installment plan has
// only collected paid_cents so far — its seat is "reserved", not "sold", so the rest isn't
// organizer money yet (forfeits to the platform on default, per Q71/Q72). MUST stay byte-identical
// in what it returns to tazaker-admin's own orderNetCollectedCents (adminRoutes.js) — contract §4,
// [[Cross-Project Gotchas]] #13. (Restores logic lost when org-panel's tree got git-reset — #38/#39.)
function orderNetCollectedCents(o, installmentPaidByOrder) {
  const grossCents = Math.round(Number(o.subtotal || 0) * 100);
  const discountCents = Math.round(Number(o.discount || 0) * 100);
  const entitlementCents = Math.max(0, grossCents - discountCents);
  if (String(o.paymentMode || '') === 'installments') {
    const paidCents = Math.max(0, Math.round(Number((installmentPaidByOrder && installmentPaidByOrder.get(o.id)) || 0)));
    return Math.min(entitlementCents, paidCents);
  }
  return entitlementCents;
}

/** order_id -> Σ organizer_installment_plans.paid_cents, scoped to this org. */
async function loadInstallmentPaidByOrder(orgId, orderIds) {
  const ids = [...new Set((orderIds || []).filter(Boolean))];
  const map = new Map();
  if (!ids.length) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = await query(
    `SELECT order_id, COALESCE(SUM(paid_cents), 0) AS paid_cents
     FROM organizer_installment_plans WHERE org_id = ? AND order_id IN (${placeholders}) GROUP BY order_id`,
    [orgId, ...ids],
  ).catch(() => []);
  for (const r of rows) map.set(r.order_id, Number(r.paid_cents) || 0);
  return map;
}

/** Per-event + total stats computed from real orders and check-ins. */
async function computeOrgStats(orgId) {
  const [orders, checkins] = await Promise.all([getOrgOrders(orgId), getOrgCheckins(orgId)]);
  const soldOrders = orders.filter((o) => SOLD_STATUSES.has(o.status));
  const installmentPaidByOrder = await loadInstallmentPaidByOrder(orgId, soldOrders.map((o) => o.id));
  const byEvent = new Map();
  const ensure = (eventId) => {
    if (!byEvent.has(eventId)) {
      byEvent.set(eventId, { sold: 0, gross: 0, net: 0, checkins: 0, perType: new Map(), perOccurrence: new Map() });
    }
    return byEvent.get(eventId);
  };
  for (const o of orders) {
    if (!SOLD_STATUSES.has(o.status)) continue;
    const s = ensure(o.eventId);
    s.sold += o.quantity;
    s.gross = round2(s.gross + o.amount);
    s.net = round2(s.net + orderNetCollectedCents(o, installmentPaidByOrder) / 100);
    for (const it of o.items) {
      const keys = [it.id, it.name && it.name.toLowerCase()].filter(Boolean);
      for (const k of keys) s.perType.set(k, (s.perType.get(k) || 0) + (it.quantity || 0));
    }
    // IN23: one order = one showtime, so bucket the SAME order-level sold/gross by occurrenceId —
    // gives "each showtime its own financial calculations" without re-deriving per-ticket-type math.
    if (o.occurrenceId) {
      const occ = s.perOccurrence.get(o.occurrenceId) || { sold: 0, gross: 0 };
      occ.sold += o.quantity;
      occ.gross = round2(occ.gross + o.amount);
      s.perOccurrence.set(o.occurrenceId, occ);
    }
  }
  for (const c of checkins) {
    const s = ensure(c.event_id);
    s.checkins += Number(c.qty) || 1;
  }
  const totals = { sold: 0, gross: 0, net: 0, checkins: 0 };
  for (const s of byEvent.values()) {
    totals.sold += s.sold;
    totals.gross = round2(totals.gross + s.gross);
    totals.net = round2(totals.net + s.net);
    totals.checkins += s.checkins;
  }
  // Owner decision Q69 (2026-07-19): grace-hour installment late fees are extra platform-fee
  // revenue — fold into gross only (never net, which is the organizer's own payout basis) so
  // gross-minus-net, the fee total the Finance page shows the organizer, grows by exactly this.
  let lateFees = 0;
  try {
    const [row] = await query(
      `SELECT COALESCE(SUM(p.late_fee_cents), 0) AS late_fee_cents
       FROM organizer_installment_payments p WHERE p.org_id = ? AND p.paid_at IS NOT NULL`,
      [orgId]
    );
    lateFees = round2(Number(row?.late_fee_cents || 0) / 100);
    if (lateFees) totals.gross = round2(totals.gross + lateFees);
  } catch (e) {
    console.error('installment late fees sum failed', e);
  }
  totals.lateFees = lateFees;
  return { orders, checkins, byEvent, totals };
}

/* ------------------------------------------------------------------ */
/* Public-site integration (shared events/organizers tables)           */
/* ------------------------------------------------------------------ */

function categoryForPublic(raw) {
  const c = String(raw || '').trim().toLowerCase();
  if (['concerts', 'festivals', 'artists', 'organizers'].includes(c)) return c;
  if (c.includes('fest')) return 'festivals';
  return 'concerts';
}

function absolutizeImage(p) {
  if (!p) return PUBLIC_PLACEHOLDER_IMAGE;
  const s = String(p).trim();
  if (!s) return PUBLIC_PLACEHOLDER_IMAGE;
  if (/^https?:\/\//i.test(s)) return s.slice(0, 500);
  // Anything served by this panel (uploads or panel media) must be absolute for the public site.
  return `${PANEL_PUBLIC_ORIGIN}${s.startsWith('/') ? '' : '/'}${s}`.slice(0, 500);
}

/**
 * Validate + persist a base64 image to the uploads dir. Shared by the events media
 * upload and the organizer profile-picture upload so both enforce the exact same
 * extension whitelist and 8 MB cap. Throws an Error carrying a `.status` for the caller.
 */
async function saveUploadedImage(filename, dataBase64) {
  const fail = (status, message) => {
    const e = new Error(message);
    e.status = status;
    return e;
  };
  if (!filename || !dataBase64) throw fail(400, 'filename and dataBase64 are required');
  const ext = path.extname(String(filename)).toLowerCase();
  if (!UPLOAD_EXTS.has(ext)) throw fail(400, `Unsupported file type ${ext || '(none)'} — use png, jpg, webp or gif`);
  const b64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
  let buf;
  try {
    buf = Buffer.from(b64, 'base64');
  } catch {
    throw fail(400, 'Invalid base64 payload');
  }
  if (!buf.length) throw fail(400, 'Empty file');
  if (buf.length > MAX_UPLOAD_BYTES) throw fail(413, 'File too large (max 8 MB)');
  const _validMagic =
    (ext === '.jpg' || ext === '.jpeg') ? buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF :
    ext === '.png'  ? buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47 :
    ext === '.webp' ? buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
                      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50 :
    ext === '.gif'  ? buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 :
    false;
  if (!_validMagic) throw fail(400, 'File content does not match the declared file type');
  // SEO fix batch 2026-07-21 (Q400): verifyAndReencodeImage (imageValidation.js) already existed
  // for exactly this but was never actually wired into the real upload path — event/logo uploads
  // were writing the original PNG/JPEG bytes straight to disk unconverted. Every upload now gets
  // re-encoded to webp (gif stays gif) before it touches disk, matching what Tazaker-Elio's own
  // buyer-facing upload pipeline (server/src/imageValidation.js) already does.
  const { buf: outBuf, format } = await verifyAndReencodeImage(buf, SHARP_FORMAT_BY_EXT[ext]);
  const outExt = EXT_BY_FORMAT[format] || ext;
  const safeBase = slugify(path.basename(String(filename), ext)).slice(0, 60) || 'image';
  const name = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${safeBase}${outExt}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, name), outBuf);
  // Q401: phone-sized siblings, best-effort — a variant failing to generate must never fail the
  // upload itself, the full-size file above is already saved and usable on its own.
  if (format !== 'gif') {
    const base = name.slice(0, -outExt.length);
    for (const w of RESPONSIVE_WIDTHS) {
      try {
        const small = await sharp(outBuf).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
        fs.writeFileSync(path.join(UPLOADS_DIR, `${base}-${w}w.webp`), small);
      } catch (e) {
        console.error(`saveUploadedImage: ${w}w variant failed for ${name}`, e);
      }
    }
  }
  return { name, path: `/uploads/${name}`, bytes: outBuf.length };
}

/** Public organizer page on the ticket-selling site, or null when not yet published. */
function publicProfileUrl(publicOrganizerId) {
  return publicOrganizerId ? `${PUBLIC_SITE_ORIGIN}/organizers/${encodeURIComponent(publicOrganizerId)}` : null;
}

const SOCIAL_KEYS = ['instagram', 'facebook', 'x', 'tiktok', 'youtube'];
function emptySocials() {
  return { instagram: '', facebook: '', x: '', tiktok: '', youtube: '' };
}
function parseSocials(json) {
  const out = emptySocials();
  if (!json) return out;
  try {
    const v = JSON.parse(json);
    if (v && typeof v === 'object') for (const k of SOCIAL_KEYS) if (typeof v[k] === 'string') out[k] = v[k];
  } catch {
    /* ignore */
  }
  return out;
}
function sanitizeSocials(input) {
  const out = emptySocials();
  if (input && typeof input === 'object') {
    for (const k of SOCIAL_KEYS) if (input[k] != null) out[k] = String(input[k]).trim().slice(0, 255);
  }
  return out;
}

/** Stable, non-reversible public id for a session row (never expose the raw token). */
function sessionPublicId(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex').slice(0, 16);
}

/** Q55: true when the organizer's sale/early-bird toggle is on AND salePrice is a real discount
 *  (>0 and strictly below the base price) — a stale/invalid salePrice never silently discounts. */
function ticketTypeOnSale(t) {
  if (!t || !t.saleActive) return false;
  const sale = round2(t.salePrice);
  const base = round2(t.price);
  return sale > 0 && sale < base;
}

/** Public ticket_types JSON per Tazaker-Elio contract: major units, available = capacity - sold - PR holds - installment-secured. */
function publicTicketTypes(wizard, perType = new Map(), holds = new Map(), instHolds = new Map()) {
  return wizardTickets(wizard)
    .filter((t) => t && (t.visibility || 'public') === 'public')
    .map((t, i) => {
      const id = String(t.id ?? i + 1);
      const nameKey = String(t.name || '').toLowerCase();
      const capacity = Math.max(0, Math.floor(Number(t.capacity) || 0));
      const sold = perType.get(id) || perType.get(nameKey) || 0;
      const held = holds.get(id) || holds.get(nameKey) || 0;
      const secured = instHolds.get(id) || instHolds.get(nameKey) || 0;
      const inst = sanitizeInstallmentConfig(t.installments);
      // Q55: an active sale price IS the price charged/shown — original price + onSale flag ride
      // along additively so Tazaker-Elio can block a promo code stacking on top of it without
      // duplicating this computation (see buyer-account.js priceMap building).
      const onSale = ticketTypeOnSale(t);
      return {
        id,
        name: String(t.name || 'General').slice(0, 200),
        price: onSale ? round2(t.salePrice) : round2(t.price),
        capacity,
        available: Math.max(0, capacity - sold - held - secured),
        ...(onSale ? { onSale: true, originalPrice: round2(t.price) } : {}),
        // Additive key: lets the public checkout offer "pay in installments" on this type.
        ...(inst ? { installments: inst } : {}),
      };
    });
}

/**
 * Tickets reserved for promoters, keyed by ticket-type id AND lower-cased name
 * (same dual-key lookup as perType). Active allocations hold their full qty;
 * closed ones keep only the units the PR actually sold off the market.
 */
async function prHoldsForEvent(orgId, eventId) {
  const rows = await query(
    `SELECT ticket_type_id, ticket_type_name,
            SUM(CASE WHEN status = 'active' THEN qty ELSE LEAST(sold, qty) END) AS held
     FROM organizer_pr_allocations
     WHERE org_id = ? AND event_id = ? AND status IN ('active','closed')
     GROUP BY ticket_type_id, ticket_type_name`,
    [orgId, eventId]
  );
  const m = new Map();
  for (const r of rows) {
    const held = Number(r.held) || 0;
    if (!held) continue;
    const idKey = String(r.ticket_type_id || '');
    const nameKey = String(r.ticket_type_name || '').toLowerCase();
    if (idKey) m.set(idKey, (m.get(idKey) || 0) + held);
    if (nameKey && nameKey !== idKey) m.set(nameKey, (m.get(nameKey) || 0) + held);
  }
  return m;
}

/* ------------------------------------------------------------------ */
/* Installment plans (panel-owned bookkeeping — no payment processor)  */
/* ------------------------------------------------------------------ */

// Defaults when a ticket type enables installments without overriding the knobs.
const INSTALLMENT_DEFAULTS = { depositPct: 25, count: 3, cadenceDays: 30, graceDays: 5 };
const INSTALLMENT_PLAN_STATUSES = new Set(['active', 'completed', 'defaulted', 'cancelled']);

/** Clamp a raw wizard installments block into a safe config (or null when not enabled). */
function sanitizeInstallmentConfig(raw) {
  if (!raw || typeof raw !== 'object' || !raw.enabled) return null;
  const num = (v, def, min, max) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  // Phase 3 settings console: cadenceDays/graceDays clamp bounds are settings-backed (shared with
  // installmentMath.js's own copy of this sanitizer via getInstallmentBounds() so both read the
  // identical live values).
  const bounds = getInstallmentBounds();
  return {
    enabled: true,
    // Q62/Q63/Q79 (2026-07-20 fix): depositPct + count are FIXED platform policy, never
    // organizer-set — a raw.depositPct/raw.count from an old wizard save is ignored here, same as
    // installmentMath.js's own sanitizeInstallmentConfig (used by Elio checkout + org-panel's
    // box-office plan creation both already assume this everywhere else). This copy had drifted to
    // still honor an organizer-supplied override, which could show/promise a different installment
    // count on the storefront badge than what the real plan (Elio checkout, or this panel's own
    // event-nears-<5-days override below) actually creates — fixed to stay byte-identical.
    depositPct: INSTALLMENT_DEFAULTS.depositPct,
    count: INSTALLMENT_DEFAULTS.count,
    cadenceDays: num(raw.cadenceDays, INSTALLMENT_DEFAULTS.cadenceDays, bounds.cadenceMin, bounds.cadenceMax),
    graceDays: num(raw.graceDays, INSTALLMENT_DEFAULTS.graceDays, bounds.graceMin, bounds.graceMax),
  };
}

/** Per-ticket-type installments config from the wizard blob (additive keys only). */
function installmentConfigForType(wizard, typeId) {
  const tickets = wizardTickets(wizard);
  const idx = tickets.findIndex((t, i) => String(t.id ?? i + 1) === String(typeId));
  if (idx === -1) return null;
  return sanitizeInstallmentConfig(tickets[idx]?.installments);
}

/** Event-level tables/seats installments config (seat inventory is free-form labels). */
function seatInstallmentConfig(wizard) {
  return sanitizeInstallmentConfig(wizard?.seatInstallments);
}

function installmentsEnabledForEvent(wizard) {
  if (seatInstallmentConfig(wizard)) return true;
  return wizardTickets(wizard).some((t) => sanitizeInstallmentConfig(t?.installments));
}

/**
 * Spots secured by installment plans, dual-keyed like perType/PR holds. Plans
 * without a linked buyer_orders row hold their qty while active or completed
 * (a completed plan is a sale that never enters buyer_orders); linked orders
 * are already counted as sold, so those plans hold nothing extra.
 */
async function installmentHoldsForEvent(orgId, eventId) {
  const rows = await query(
    `SELECT ticket_type_id, ticket_type_name, SUM(qty) AS held
     FROM organizer_installment_plans
     WHERE org_id = ? AND event_id = ? AND order_id IS NULL AND status IN ('active','completed')
     GROUP BY ticket_type_id, ticket_type_name`,
    [orgId, eventId]
  );
  const m = new Map();
  for (const r of rows) {
    const held = Number(r.held) || 0;
    if (!held) continue;
    const idKey = String(r.ticket_type_id || '');
    const nameKey = String(r.ticket_type_name || '').toLowerCase();
    if (idKey) m.set(idKey, (m.get(idKey) || 0) + held);
    if (nameKey && nameKey !== idKey) m.set(nameKey, (m.get(nameKey) || 0) + held);
  }
  return m;
}

/**
 * Q77: when a defaulted plan's spot frees up, email the FIFO waitlist (oldest first, up to
 * `qty` people — one freed unit per person) with urgency, and drop a matching in-app
 * notification. Scoped to this one event/ticket-type; a waitlist row with ticket_type_id=NULL
 * means "any tier at this event" so it's eligible for any freed unit. Mirrors the buyer_orders
 * default-notification pattern (buyer_notifications insert + sendMail) just above/below it.
 */
async function notifyWaitlistOnRelease(orgId, eventId, ticketTypeId, ticketTypeName, eventTitle, qty) {
  const n = Math.max(1, Math.min(50, Math.floor(Number(qty) || 1)));
  let waiters;
  try {
    waiters = await query(
      `SELECT id, buyer_user_id, email FROM buyer_event_waitlist
       WHERE event_id = ? AND status = 'waiting' AND (ticket_type_id IS NULL OR ticket_type_id = ?)
       ORDER BY joined_at ASC LIMIT ${n}`,
      [eventId, String(ticketTypeId || '')]
    );
  } catch (e) {
    console.error('waitlist release lookup failed', e);
    return;
  }
  const title = `A spot just opened up — ${eventTitle}`;
  const body = `Good news — a "${ticketTypeName}" spot for "${eventTitle}" just came back on sale because another buyer's payment plan lapsed. You're next in line, but it's first-come-first-served again — hurry, it can go at any moment!`;
  for (const w of waiters) {
    try {
      await query(`UPDATE buyer_event_waitlist SET status = 'notified', notified_at = NOW() WHERE id = ?`, [w.id]);
      if (w.buyer_user_id) {
        await query(
          `INSERT INTO buyer_notifications (id, buyer_user_id, type, title, body, link) VALUES (?, ?, 'event', ?, ?, ?)`,
          [crypto.randomUUID(), w.buyer_user_id, title, body, `/events/${eventId}`]
        );
      }
      if (w.email) await sendMail({ to: w.email, subject: title, text: body });
    } catch (e) {
      console.error('waitlist release notify failed', e);
    }
  }
}

/**
 * Lazy default sweep: any active plan whose due date slipped past its grace
 * window defaults — the spot is released back to public sale, the buyer is
 * notified (when an order is linked) and the audit trail records it as a
 * system action. Pass null to sweep every org (hourly timer in index.js);
 * reads pass their own orgId so lists are always settled before rendering.
 */
export async function sweepInstallmentDefaults(orgId = null) {
  // A plan also defaults if its event has already started, even inside the
  // grace window — the final installment must clear before the event (Q73).
  let sql = `SELECT p.* FROM organizer_installment_plans p
             LEFT JOIN organizer_events oe ON oe.id = p.event_id
             WHERE p.status = 'active'
               AND (
                 (p.next_due_at IS NOT NULL AND DATE_ADD(p.next_due_at, INTERVAL p.grace_days DAY) < NOW())
                 OR (oe.start_at IS NOT NULL AND oe.start_at < NOW())
               )`;
  const params = [];
  if (orgId) {
    sql += ' AND p.org_id = ?';
    params.push(orgId);
  }
  const rows = await query(sql, params);
  for (const p of rows) {
    await query(
      `UPDATE organizer_installment_plans
       SET status = 'defaulted', defaulted_at = NOW(), released_qty = qty
       WHERE id = ? AND status = 'active'`,
      [p.id]
    );
    await audit(p.org_id, null, 'installment_plan_default', {
      id: p.id, buyer: p.buyer_name, type: p.ticket_type_name, qty: p.qty,
      paid: round2(Number(p.paid_cents) / 100), total: round2(Number(p.total_cents) / 100), auto: true,
    });
    if (p.order_id) {
      try {
        const [bo] = await query('SELECT buyer_user_id, event_title FROM buyer_orders WHERE id = ?', [p.order_id]);
        if (bo?.buyer_user_id) {
          await query(
            `INSERT INTO buyer_notifications (id, buyer_user_id, type, title, body, link) VALUES (?, ?, 'system', ?, ?, ?)`,
            [
              crypto.randomUUID(), bo.buyer_user_id, 'Installment plan cancelled',
              `Your payment plan for "${bo.event_title || 'your event'}" missed its due date and the reserved spot was released.`,
              '/my-tickets',
            ]
          );
        }
      } catch (e) {
        console.error('installment default notification failed', e);
      }
    }
    // Freed spots go straight back on sale on the public site — UNLESS the ticket type is
    // currently disabled/hidden by explicit organizer/admin action (visibility !== 'public'),
    // in which case the freed unit must NOT return to sale or notify anyone (Q77): it just sits
    // inert in the event's capacity pool until the organizer re-enables that type themselves.
    // publicTicketTypes() already excludes non-public types from the resync regardless, so this
    // check only gates the waitlist email (no point telling someone to hurry to buy something
    // that isn't actually for sale).
    try {
      const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [p.event_id, p.org_id]);
      if (ev && ev.status === 'live') {
        await syncEventToPublic(ev, p.org_id);
        const tickets = wizardTickets(parseWizard(ev.wizard_json));
        const t = tickets.find((tk, i) => String(tk.id ?? i + 1) === String(p.ticket_type_id))
          || tickets.find((tk) => String(tk.name || '').toLowerCase() === String(p.ticket_type_name || '').toLowerCase());
        const stillPublic = Boolean(t) && (t.visibility || 'public') === 'public';
        if (stillPublic) {
          await notifyWaitlistOnRelease(p.org_id, p.event_id, p.ticket_type_id, p.ticket_type_name, ev.title, p.qty);
        }
      }
    } catch (e) {
      console.error('installment default resync failed', e);
    }
  }
  return rows.length;
}

/**
 * Payment-due reminders (Q547/Q548): a heads-up before next_due_at (a week before, then again
 * the day before — reminder_week_sent_for / reminder_day_sent_for, added by migration 0014) plus
 * an overdue warning fired once per due date during the grace window (reminder_sent_for, the
 * original column added by migration 0013, repurposed as the "overdue" marker). Each marker
 * stores the next_due_at it fired for so a plan whose date later shifts (extend/payment) fires again.
 * Covers box-office plans (order_id IS NULL) too — those use the plan's own buyer_name/email/phone
 * instead of a linked buyer account. Hourly timer in index.js alongside sweepInstallmentDefaults.
 */
export async function sweepInstallmentReminders(orgId = null) {
  let sql = `SELECT p.*, oe.title AS event_title FROM organizer_installment_plans p
             LEFT JOIN organizer_events oe ON oe.id = p.event_id
             WHERE p.status = 'active' AND p.next_due_at IS NOT NULL`;
  const params = [];
  if (orgId) {
    sql += ' AND p.org_id = ?';
    params.push(orgId);
  }
  const rows = await query(sql, params);
  let sent = 0;
  for (const p of rows) {
    const due = new Date(p.next_due_at).getTime();
    if (!Number.isFinite(due)) continue;
    const now = Date.now();
    const graceEndsMs = due + (Number(p.grace_days) || 0) * 86400000;
    const remaining = round2(Math.max(0, Number(p.total_cents) - Number(p.paid_cents)) / 100);

    const alreadyWeek = p.reminder_week_sent_for && new Date(p.reminder_week_sent_for).getTime() === due;
    const alreadyDay = p.reminder_day_sent_for && new Date(p.reminder_day_sent_for).getTime() === due;
    const alreadyOverdue = p.reminder_sent_for && new Date(p.reminder_sent_for).getTime() === due;

    let kind = null;
    if (now >= due && now <= graceEndsMs && !alreadyOverdue) {
      kind = 'overdue';
    } else if (now >= due - 86400000 && now < due && !alreadyDay) {
      kind = 'day';
    } else if (now >= due - 7 * 86400000 && now < due - 86400000 && !alreadyWeek) {
      kind = 'week';
    }
    if (!kind) continue;

    const eventTitle = p.event_title || 'your event';
    const subject =
      kind === 'overdue'
        ? `Payment overdue — ${eventTitle}`
        : `Payment due soon — ${eventTitle}`;
    const body =
      kind === 'overdue'
        ? `Hi ${p.buyer_name}, your installment payment of $${remaining} for "${eventTitle}" was due on ${new Date(p.next_due_at).toLocaleDateString()} and is now overdue. Please pay within the grace period to avoid losing your reserved spot.`
        : `Hi ${p.buyer_name}, a reminder that your next installment payment for "${eventTitle}" is due on ${new Date(p.next_due_at).toLocaleDateString()}.`;

    if (p.buyer_email) {
      try {
        await sendMail({ to: p.buyer_email, subject, text: body });
      } catch (e) {
        console.error('installment reminder email failed', e);
      }
    }
    if (p.buyer_phone) {
      try {
        await sendWhatsApp({ to: p.buyer_phone, message: body });
      } catch (e) {
        console.error('installment reminder whatsapp failed', e);
      }
    }
    if (p.order_id) {
      try {
        const [bo] = await query('SELECT buyer_user_id FROM buyer_orders WHERE id = ?', [p.order_id]);
        if (bo?.buyer_user_id) {
          await query(
            `INSERT INTO buyer_notifications (id, buyer_user_id, type, title, body, link) VALUES (?, ?, 'system', ?, ?, ?)`,
            [crypto.randomUUID(), bo.buyer_user_id, subject, body, '/my-tickets']
          );
        }
      } catch (e) {
        console.error('installment reminder in-app notification failed', e);
      }
    }

    const col = kind === 'overdue' ? 'reminder_sent_for' : kind === 'day' ? 'reminder_day_sent_for' : 'reminder_week_sent_for';
    await query(`UPDATE organizer_installment_plans SET ${col} = ? WHERE id = ?`, [p.next_due_at, p.id]);
    sent++;
  }
  return sent;
}

/** Seat labels stored on a plan — free-form strings, parse defensively. */
function parsePlanSeats(json) {
  try {
    const v = JSON.parse(json || '[]');
    return Array.isArray(v) ? v.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/** API shape for a plan row (major units; cents stay in the DB). */
function mapInstallmentPlan(r, schedule = []) {
  const total = round2(Number(r.total_cents) / 100);
  const paid = round2(Number(r.paid_cents) / 100);
  const now = Date.now();
  const due = r.next_due_at ? new Date(r.next_due_at).getTime() : null;
  const graceMs = (Number(r.grace_days) || 0) * 86400000;
  const overdue = r.status === 'active' && due != null && due < now;
  return {
    id: r.id,
    eventId: r.event_id,
    eventTitle: r.event_title || r.event_id,
    orderId: r.order_id || undefined,
    buyerName: r.buyer_name,
    buyerEmail: r.buyer_email || undefined,
    buyerPhone: r.buyer_phone || undefined,
    ticketTypeId: r.ticket_type_id,
    ticketTypeName: r.ticket_type_name,
    qty: Number(r.qty) || 1,
    seats: parsePlanSeats(r.seats_json),
    currency: r.currency || 'USD',
    total,
    deposit: round2(Number(r.deposit_cents) / 100),
    paid,
    remaining: Math.max(0, round2(total - paid)),
    installmentsTotal: Number(r.installments_total) || 0,
    installmentsPaid: Number(r.installments_paid) || 0,
    cadenceDays: Number(r.cadence_days) || 30,
    graceDays: Number(r.grace_days) || 0,
    nextDueAt: r.next_due_at ? new Date(r.next_due_at).toISOString() : null,
    status: r.status,
    overdue,
    daysOverdue: overdue ? Math.floor((now - due) / 86400000) : 0,
    graceEndsAt: overdue ? new Date(due + graceMs).toISOString() : null,
    defaultedAt: r.defaulted_at ? new Date(r.defaulted_at).toISOString() : undefined,
    releasedQty: Number(r.released_qty) || 0,
    resalePrice: r.resale_price_cents != null ? round2(Number(r.resale_price_cents) / 100) : undefined,
    resold: Number(r.resold) || 0,
    note: r.note || undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    // Owner decision Q69 (2026-07-19): 10% grace-hour late fee total across this plan's chunks
    // (0 = none) — matches Tazaker-Elio's shapeInstallmentPlan() shape for the buyer side.
    lateFeesTotal: round2(schedule.reduce((sum, s) => sum + (Number(s.late_fee_cents) || 0), 0) / 100),
    schedule: schedule.map((s) => ({
      seq: Number(s.seq),
      amount: round2(Number(s.amount_cents) / 100),
      dueAt: s.due_at ? new Date(s.due_at).toISOString() : null,
      paidAt: s.paid_at ? new Date(s.paid_at).toISOString() : null,
      method: s.method || undefined,
      note: s.note || undefined,
      lateFee: round2(Number(s.late_fee_cents || 0) / 100),
    })),
  };
}

/** Make sure the shared `organizers` table has a row whose name matches this org (name is the only join key). */
async function ensurePublicOrganizer(orgId) {
  const [org] = await query('SELECT id, name, public_organizer_id, description FROM organizer_orgs WHERE id = ?', [orgId]);
  if (!org) return null;
  if (org.public_organizer_id) {
    const [existing] = await query('SELECT id, name FROM organizers WHERE id = ?', [org.public_organizer_id]);
    if (existing) {
      if (existing.name !== org.name) {
        await query('UPDATE organizers SET name = ?, slug = ? WHERE id = ?', [org.name, slugify(org.name), existing.id]);
      }
      return existing.id;
    }
  }
  const [byName] = await query('SELECT id FROM organizers WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))', [org.name]);
  if (byName) {
    await query('UPDATE organizer_orgs SET public_organizer_id = ? WHERE id = ?', [byName.id, orgId]);
    return byName.id;
  }
  const pubId = `op${crypto.randomBytes(6).toString('hex')}`;
  await query(
    'INSERT INTO organizers (id, name, slug, logo_url, bio, city) VALUES (?, ?, ?, ?, ?, ?)',
    [pubId, org.name, slugify(org.name), DEFAULT_ORGANIZER_LOGO, org.description || null, null]
  );
  await query('UPDATE organizer_orgs SET public_organizer_id = ? WHERE id = ?', [pubId, orgId]);
  return pubId;
}

/** Upsert this organizer event into the public `events` table (it becomes publicly listed immediately). */
async function syncEventToPublic(ev, orgId) {
  const [org] = await query('SELECT name FROM organizer_orgs WHERE id = ?', [orgId]);
  await ensurePublicOrganizer(orgId);
  const { byEvent } = await computeOrgStats(orgId);
  const perType = byEvent.get(ev.id)?.perType || new Map();
  const [holds, instHolds] = await Promise.all([
    prHoldsForEvent(orgId, ev.id),
    installmentHoldsForEvent(orgId, ev.id),
  ]);
  const w = parseWizard(ev.wizard_json);
  const tt = publicTicketTypes(w, perType, holds, instHolds);
  const prices = tt.map((t) => t.price).filter((p) => p > 0);
  const startingPrice = prices.length ? Math.floor(Math.min(...prices)) : 0;
  await query(
    `INSERT INTO events (id, title, description, image, date, venue, city, country, organizer, category, starting_price, ticket_types)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title), description = VALUES(description), image = VALUES(image), date = VALUES(date),
       venue = VALUES(venue), city = VALUES(city), country = VALUES(country), organizer = VALUES(organizer),
       category = VALUES(category), starting_price = VALUES(starting_price), ticket_types = VALUES(ticket_types)`,
    [
      ev.id,
      ev.title,
      ev.description || '',
      absolutizeImage(ev.cover_image),
      ev.start_at || null,
      ev.venue_name || '',
      ev.venue_city || '',
      PUBLIC_EVENT_COUNTRY,
      org?.name || DEFAULT_ORG_NAME,
      categoryForPublic(ev.category_type),
      startingPrice,
      JSON.stringify(tt),
    ]
  );
}

/** Remove from the public site — guarded join so only panel-owned rows can ever be deleted. */
async function removeEventFromPublic(eventId) {
  await query('DELETE e FROM events e JOIN organizer_events oe ON oe.id = e.id WHERE e.id = ?', [eventId]);
}

/* ------------------------------------------------------------------ */
/* Event mapping                                                       */
/* ------------------------------------------------------------------ */

// Tags: free-form labels, hard-capped at 5 per item, 24 chars each, case-insensitive dedupe.
const MAX_TAGS = 5;
function sanitizeTags(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of input) {
    const t = String(raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}
function parseTags(json) {
  try {
    const v = JSON.parse(json || '[]');
    return Array.isArray(v) ? v.filter((t) => typeof t === 'string').slice(0, MAX_TAGS) : [];
  } catch {
    return [];
  }
}

/** Seat labels for seat-map PR allocations: free-form ("A1", "VIP-12"), deduped, capped. */
function sanitizeSeats(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of input) {
    const s = String(raw ?? '').trim().slice(0, 16);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= 500) break;
  }
  return out;
}

function mapEventRow(row, stats = null) {
  const w = parseWizard(row.wizard_json);
  const s = stats || {};
  const tickets = wizardTickets(w);
  const ticketCapacity = tickets.reduce((sum, t) => sum + (Math.max(0, Number(t.capacity)) || 0), 0);
  return {
    id: row.id,
    title: row.title,
    pendingNote: row.pending_note || undefined,
    date: localDate(row.start_at),
    time: localTime(row.start_at),
    venue: row.venue_name || w?.dateVenue?.venue || '',
    city: row.venue_city || w?.dateVenue?.address || '',
    status: row.status,
    rejectionNote: row.rejection_note || undefined,
    ticketingMode: row.ticketing_mode === 'seat_map' ? 'seat-map' : row.ticketing_mode === 'pass' ? 'pass' : row.ticketing_mode === 'both' ? 'both' : 'normal',
    ticketsSold: s.sold ?? row.tickets_sold ?? 0,
    capacity: row.capacity || ticketCapacity || 0,
    grossRevenue: Math.round(s.gross ?? (row.gross_revenue_cents || 0) / 100),
    netRevenue: Math.round(s.net ?? (row.net_revenue_cents || 0) / 100),
    checkins: s.checkins ?? row.checkins ?? 0,
    lastUpdated: isoInstant(row.updated_at),
    publicUrl: row.status === 'live' ? `${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(row.id)}` : undefined,
    tags: parseTags(row.tags_json),
    wizard: w,
  };
}

async function startSessionForOrganizerUser(userRow) {
  const user = await ensureUserOrg(userRow);
  const { token, expiresAt } = createSessionToken();
  await query('INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)', [
    token,
    user.id,
    expiresAt,
  ]);
  await query('UPDATE organizer_users SET last_login_at = NOW() WHERE id = ?', [user.id]).catch(() => {});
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

/** Find-or-create the default root organizer for the no-login panel. */
async function ensureDefaultOrganizer() {
  const [existing] = await query(
    'SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE email = ?',
    [DEFAULT_ORG_EMAIL]
  );
  if (existing) return ensureUserOrg(existing);
  const userId = crypto.randomUUID();
  const orgId = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
  await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, DEFAULT_ORG_NAME]);
  await query(
    `INSERT INTO organizer_users (id, email, password_hash, org_id, is_root, display_name, role)
     VALUES (?, ?, ?, ?, 1, ?, 'organizer')`,
    [userId, DEFAULT_ORG_EMAIL, passwordHash, orgId, DEFAULT_ORG_NAME]
  );
  await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0) ON DUPLICATE KEY UPDATE org_id = org_id', [orgId]);
  await seedRootPermissions(userId);
  await ensurePublicOrganizer(orgId);
  return {
    id: userId,
    email: DEFAULT_ORG_EMAIL,
    org_id: orgId,
    is_root: 1,
    display_name: DEFAULT_ORG_NAME,
    role: 'organizer',
  };
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export function registerOrganizerRoutes(app) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const authLimiter = authCredentialsLimiter();
  const autoLimiter = autoLoginLimiter();
  const assistantIpLimiter = assistantBurstLimiter();
  const assistantUserRl = assistantUserLimiter();

  /** Wrap async handlers so any thrown error becomes a JSON 500 instead of an unhandled rejection.
   *  Raw messages (SQL/driver details) stay in the server log; production clients get a generic one. */
  const wrap = (fn) => async (req, res) => {
    try {
      // Phase 3 settings console: one cheap warm (60s in-process cache, fails soft) per request so
      // every settings-backed read below (installment clamp bounds, session TTL, etc.) is live.
      await warmInstallmentBounds().catch(() => {});
      await fn(req, res);
    } catch (err) {
      console.error(`${req.method} ${req.path} error:`, err);
      const message = process.env.NODE_ENV === 'production' ? 'Internal error' : err.message || 'Internal error';
      if (!res.headersSent) res.status(500).json({ message });
    }
  };

  /* ---------------- Auth ---------------- */

  // No-login panel: hands out a session for the default root organizer.
  app.post('/auth/auto', autoLimiter, wrap(async (req, res) => {
    if (!AUTO_LOGIN) return res.status(403).json({ message: 'Auto login is disabled' });
    const user = await ensureDefaultOrganizer();
    const body = await startSessionForOrganizerUser(user);
    await audit(body.orgId, body.userId, 'login', { email: body.email, via: 'auto' });
    res.json(body);
  }));

  app.post('/auth/signup', authLimiter, wrap(async (req, res) => {
    const { email, password, phoneNumber, country } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    const emailNorm = String(email).trim().toLowerCase();

    const [existing] = await query(
      'SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE email = ?',
      [emailNorm]
    );
    if (existing) {
      const match = await bcrypt.compare(String(password), existing.password_hash);
      if (!match) {
        return res.status(409).json({ message: 'This email is already registered. Open Sign in and use the correct password.' });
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
    try {
      await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, orgName]);
      await query(
        `INSERT INTO organizer_users (id, email, password_hash, phone_number, country, org_id, is_root, display_name, role)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, 'organizer')`,
        [userId, emailNorm, passwordHash, phoneNumber || null, country || null, orgId, displayName]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate')) {
        return res.status(409).json({ message: 'An account with this email already exists' });
      }
      throw err;
    }
    await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0)', [orgId]);
    await seedRootPermissions(userId);
    const body = await startSessionForOrganizerUser({
      id: userId, email: emailNorm, password_hash: passwordHash, org_id: orgId, is_root: 1,
      display_name: displayName, role: 'organizer',
    });
    await audit(orgId, userId, 'signup', { email: emailNorm, orgName });
    res.status(201).json({ ...body, existingAccount: false });
  }));

  app.post('/auth/login', authLimiter, wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const rows = await query(
      `SELECT id, email, password_hash, org_id, is_root, display_name, role,
              two_factor_enabled, two_factor_method, two_factor_secret, two_factor_email
       FROM organizer_users WHERE email = ?`,
      [String(email).trim().toLowerCase()]
    );
    if (!rows.length) return res.status(401).json({ message: 'Invalid email or password.' });
    const user = rows[0];
    const match = await bcrypt.compare(String(password), user.password_hash);
    if (!match) {
      if (user.org_id) await audit(user.org_id, user.id, 'login_failed', { email: user.email, reason: 'wrong_password' });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    // 2FA gate: password is correct, but don't issue a session until the second
    // factor is verified. Hand back a one-time challenge instead.
    if (Number(user.two_factor_enabled) === 1 && user.two_factor_method) {
      await sweep2faChallenges();
      await query("DELETE FROM organizer_2fa_challenges WHERE organizer_user_id = ? AND purpose = 'login'", [user.id]);
      const challengeId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + TWO_FA_LOGIN_TTL_MIN * 60_000);
      if (user.two_factor_method === 'email') {
        const dest = user.two_factor_email || user.email;
        const code = generateOtpCode();
        const codeHash = await bcrypt.hash(code, 10);
        await query(
          'INSERT INTO organizer_2fa_challenges (id, organizer_user_id, purpose, method, email, code_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [challengeId, user.id, 'login', 'email', dest, codeHash, expiresAt]
        );
        const { delivered } = await deliverOtpEmail(dest, code, TWO_FA_LOGIN_TTL_MIN);
        if (user.org_id) await audit(user.org_id, user.id, 'login_2fa_challenge', { email: user.email, method: 'email' });
        return res.json({ twoFactorRequired: true, method: 'email', challengeId, emailHint: maskEmail(dest), delivered, devCode: delivered ? undefined : code });
      }
      await query(
        'INSERT INTO organizer_2fa_challenges (id, organizer_user_id, purpose, method, secret, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [challengeId, user.id, 'login', 'totp', user.two_factor_secret, expiresAt]
      );
      if (user.org_id) await audit(user.org_id, user.id, 'login_2fa_challenge', { email: user.email, method: 'totp' });
      return res.json({ twoFactorRequired: true, method: 'totp', challengeId });
    }
    const body = await startSessionForOrganizerUser(user);
    await audit(body.orgId, body.userId, 'login', { email: body.email });
    res.json(body);
  }));

  // Second step of a 2FA sign-in: verify the challenge code, then issue the session.
  app.post('/auth/login/2fa', authLimiter, wrap(async (req, res) => {
    const { challengeId, code } = req.body || {};
    const tok = String(code ?? '').trim();
    const [ch] = await query("SELECT * FROM organizer_2fa_challenges WHERE id = ? AND purpose = 'login'", [String(challengeId || '')]);
    if (!ch) return res.status(400).json({ message: 'Your sign-in request expired. Start again.' });
    if (new Date(ch.expires_at).getTime() < Date.now()) {
      await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
      return res.status(400).json({ message: 'This code expired. Sign in again.' });
    }
    if (ch.attempts >= TWO_FA_MAX_ATTEMPTS) {
      await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
      return res.status(429).json({ message: 'Too many attempts. Sign in again.' });
    }
    const [user] = await query(
      'SELECT id, email, org_id, is_root, display_name, role, two_factor_secret FROM organizer_users WHERE id = ?',
      [ch.organizer_user_id]
    );
    if (!user) {
      await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
      return res.status(400).json({ message: 'Your sign-in request expired. Start again.' });
    }
    const ok =
      ch.method === 'totp'
        ? verifyTotp(ch.secret || user.two_factor_secret, tok)
        : /^\d{6}$/.test(tok) && (await bcrypt.compare(tok, ch.code_hash || ''));
    // Fall back to a one-time recovery code when the primary factor doesn't match.
    let usedBackup = false;
    let backupRemaining = -1;
    if (!ok) {
      backupRemaining = await consumeBackupCode(user.id, tok);
      usedBackup = backupRemaining >= 0;
    }
    if (!ok && !usedBackup) {
      await query('UPDATE organizer_2fa_challenges SET attempts = attempts + 1 WHERE id = ?', [ch.id]);
      if (user.org_id) await audit(user.org_id, user.id, 'login_failed', { email: user.email, reason: '2fa_code' });
      return res.status(401).json({ message: 'That code is not right. Try again.' });
    }
    await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
    const body = await startSessionForOrganizerUser(user);
    await audit(body.orgId, body.userId, 'login', {
      email: body.email, via: usedBackup ? '2fa_backup' : '2fa',
    });
    if (usedBackup && user.org_id) {
      await audit(user.org_id, user.id, '2fa_backup_used', { remaining: backupRemaining });
    }
    res.json(usedBackup ? { ...body, backupCodeUsed: true, backupCodesRemaining: backupRemaining } : body);
  }));

  app.post('/auth/logout', wrap(async (req, res) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7).trim() : null;
    if (token) {
      // Resolve the session to its user first so the sign-out is attributable.
      const [s] = await query(
        `SELECT s.organizer_user_id AS userId, u.org_id AS orgId, u.email
         FROM organizer_sessions s JOIN organizer_users u ON u.id = s.organizer_user_id
         WHERE s.token = ?`,
        [token]
      );
      await query('DELETE FROM organizer_sessions WHERE token = ?', [token]);
      if (s?.orgId) await audit(s.orgId, s.userId, 'logout', { email: s.email });
    }
    res.json({ ok: true });
  }));

  /* ---------------- Session middleware ---------------- */

  async function loadSession(req, res, next) {
    try {
      const h = req.headers.authorization || '';
      if (!h.startsWith('Bearer ')) return res.status(401).json({ message: 'Unauthorized' });
      const token = h.slice(7).trim();
      const rows = await query(
        `SELECT s.organizer_user_id AS id, s.expires_at, u.email, u.org_id, u.is_root, u.role, u.display_name,
                u.two_factor_enabled, o.name AS org_name
         FROM organizer_sessions s
         JOIN organizer_users u ON u.id = s.organizer_user_id
         LEFT JOIN organizer_orgs o ON o.id = u.org_id
         WHERE s.token = ?`,
        [token]
      );
      if (!rows.length) return res.status(401).json({ message: 'Session invalid' });
      const row = rows[0];
      if (new Date(row.expires_at) < new Date()) return res.status(401).json({ message: 'Session expired' });
      if (!row.org_id) {
        const [u] = await query(
          'SELECT id, email, password_hash, org_id, is_root, display_name, role FROM organizer_users WHERE id = ?',
          [row.id]
        );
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
        twoFactorEnabled: Number(row.two_factor_enabled) === 1,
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
        status, ticketing_mode, capacity, tickets_sold, checkins, gross_revenue_cents, net_revenue_cents, wizard_json, tags_json, series_id, duplicate_of_id, pass_days, full_pass_only)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, 0, 0, 0, 0, ?, ?, ?, ?, ?, ?)`,
      [
        newId, orgId, title, src.description, src.cover_image, src.category_type, src.start_at, src.end_at,
        src.venue_id, src.venue_name, src.venue_city, src.ticketing_mode, src.capacity, src.wizard_json, src.tags_json,
        linkedEdition ? seriesId : null, sourceId, src.pass_days, src.full_pass_only,
      ]
    );
    if (linkedEdition && seriesId && !src.series_id) {
      await query('UPDATE organizer_events SET series_id = ? WHERE id = ?', [seriesId, sourceId]);
    }
    await audit(orgId, userId, linkedEdition ? 'event_linked_edition' : 'event_duplicate', {
      from: sourceId, to: newId, fromTitle: src.title, title,
    });
    return newId;
  }

  /* ---------------- Me ---------------- */

  app.get('/organizer/me', loadSession, wrap(async (req, res) => {
    const permissions = {};
    for (const m of ORG_MODULES) permissions[m] = req.user.isRoot ? 'edit' : req.perms[m] || 'none';
    const [org] = await query('SELECT logo_url, public_organizer_id FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        displayName: req.user.displayName,
        isRoot: req.user.isRoot,
        role: req.user.role,
        twoFactorEnabled: req.user.twoFactorEnabled,
      },
      org: {
        id: req.user.orgId,
        name: req.user.orgName,
        logoUrl: org?.logo_url ? absolutizeImage(org.logo_url) : null,
        publicProfileUrl: publicProfileUrl(org?.public_organizer_id),
      },
      permissions,
    });
  }));

  // Phase 3 settings console: small whitelisted config surface for organizer-panel frontend
  // consumption (e.g. the installment plan editor). Defaults match today's hardcoded 1/90/0/30
  // exactly, so an unmodified deploy returns identical bounds to what's already hardcoded
  // client-side — see the calling agent's summary for whether any client-side mirror was
  // switched to consume this endpoint.
  app.get('/organizer/config', loadSession, wrap(async (req, res) => {
    const bounds = getInstallmentBounds();
    res.json({
      installmentCadenceDaysMin: bounds.cadenceMin,
      installmentCadenceDaysMax: bounds.cadenceMax,
      installmentGraceDaysMin: bounds.graceMin,
      installmentGraceDaysMax: bounds.graceMax,
    });
  }));

  /* ---------------- AI assistant ---------------- */

  // In-panel helper. Security: valid session required (loadSession), per-IP guard before
  // auth + per-user guard after, strict input caps, and a local topic gate that answers
  // obvious off-topic messages WITHOUT any AI call (no quota). Only genuine on-topic
  // questions reach the model, which also has a guardrail in its system prompt.
  const ASSIST_LANGS = new Set(['en', 'fr', 'ar']);
  const ASSIST_MAX_MSG_CHARS = 2000; // per message
  const ASSIST_MAX_TURNS = 10; // history turns forwarded to the model
  const ASSIST_MAX_TOTAL_CHARS = 8000; // total across history

  app.post('/organizer/assistant', assistantIpLimiter, loadSession, assistantUserRl, wrap(async (req, res) => {
    const body = req.body || {};
    const lang = ASSIST_LANGS.has(body.lang) ? body.lang : 'en';

    // Sanitize history: only user/assistant string turns, trimmed, capped in count + size.
    // Dropping any other role blocks clients from injecting a fake "system" turn.
    let total = 0;
    const messages = (Array.isArray(body.messages) ? body.messages : [])
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-ASSIST_MAX_TURNS)
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, ASSIST_MAX_MSG_CHARS) }))
      .filter((m) => {
        if (!m.content) return false;
        total += m.content.length;
        return total <= ASSIST_MAX_TOTAL_CHARS;
      });

    const last = messages[messages.length - 1];
    if (!last || last.role !== 'user') {
      return res.status(400).json({ message: 'A user message is required.' });
    }

    // 1) Local topic gate — refuse obvious off-topic instantly, no AI call, no quota.
    if (classifyMessage(last.content) === 'refuse') {
      return res.json({ configured: isAssistantConfigured(), refused: true, reply: REFUSAL_REPLY[lang] });
    }

    // 2) No key configured yet — tell the organizer how to switch it on.
    if (!isAssistantConfigured()) {
      return res.json({ configured: false, reply: NOT_CONFIGURED_REPLY[lang] });
    }

    // 3) Genuine question → model, with current-page context for "next step from here".
    const page = body.page && typeof body.page === 'object' ? body.page : {};
    const pagePath = typeof page.path === 'string' ? page.path.slice(0, 120) : '';
    const pageTitle = typeof page.title === 'string' ? page.title.slice(0, 120) : '';
    const system = buildSystemPrompt({ pagePath, pageTitle, lang });

    try {
      const reply = await callAssistant({ system, messages });
      return res.json({ configured: true, reply: (reply || '').trim() || EMPTY_REPLY[lang] });
    } catch (err) {
      if (err instanceof AssistantError && err.code === 'NOT_CONFIGURED') {
        return res.json({ configured: false, reply: NOT_CONFIGURED_REPLY[lang] });
      }
      console.error('assistant call failed:', err?.message || err);
      return res.status(502).json({ message: 'The assistant is unavailable right now. Please try again.' });
    }
  }));

  /* ---------------- Seat Map Studio — describe-to-generate ---------------- */

  // Turns a plain-language brief ("a 300-seat theatre with VIP / premium / balcony") into a
  // compact JSON layout spec that the studio expands into a real map client-side. Same
  // security envelope as the assistant (session + per-IP + per-user limits) plus the Events
  // permission. When no AI key is configured we say so and the client falls back to its
  // offline keyword generator.
  const SEATMAP_MAX_PROMPT = 1200;
  const SEATMAP_SYSTEM = [
    'You are a seating-layout generator for an event ticketing dashboard.',
    'Given a description, output ONLY a single JSON object (no prose, no markdown fences) describing the floor plan.',
    'Schema:',
    '{ "name": string, "venue"?: string, "width"?: number, "height"?: number,',
    '  "tiers": [{ "name": string, "color"?: "gold|red|blue|green|teal|violet|rust|sage|mauve|steel|clay|#hex", "price": number }],',
    '  "elements": [',
    '    { "kind": "seats", "tier"?: tierName, "rows": n, "cols": n, "curve"?: bool, "aisle"?: bool, "rowStart"?: n, "label"?: s },',
    '    { "kind": "tables", "tier"?: tierName, "gridRows"?: n, "gridCols"?: n, "count"?: n, "seats"?: n, "shape"?: "round|rect", "labelPrefix"?: "T" },',
    '    { "kind": "zone", "tier"?: tierName, "label"?: s, "capacity": n, "shape"?: "rect|ellipse" },',
    '    { "kind": "object", "object": "stage|screen|bar|dj|dancefloor|entrance|exit|restroom|wall|decor", "label"?: s },',
    '    { "kind": "text", "text": s } ] }',
    'Rules: Omit x/y — elements auto-flow top-to-bottom and are centred, in array order, so list the stage/DJ/screen FIRST.',
    'Reference tiers by their name. Use realistic sizes: rows<=40, cols<=60, tables<=60. Be concise.',
    'When given a "Current map", return the FULL updated spec reflecting the change (not just a diff).',
  ].join('\n');

  app.post('/organizer/seatmap/generate', assistantIpLimiter, loadSession, requireModule('events', 'view'), assistantUserRl, wrap(async (req, res) => {
    const body = req.body || {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, SEATMAP_MAX_PROMPT) : '';
    if (!prompt) return res.status(400).json({ message: 'Describe the layout you want.' });
    if (!isAssistantConfigured()) return res.json({ configured: false });

    const current = typeof body.current === 'string' ? body.current.trim().slice(0, 3000) : '';
    const userMsg = current
      ? `Current map:\n${current}\n\nChange request: ${prompt}\n\nReturn the FULL updated map spec as JSON.`
      : `Design request: ${prompt}\n\nReturn the map spec as JSON.`;

    try {
      const reply = await callAssistant({ system: SEATMAP_SYSTEM, messages: [{ role: 'user', content: userMsg }] });
      await audit(req.user.orgId, req.user.id, 'seatmap_generate', { promptLen: prompt.length, edit: Boolean(current) });
      return res.json({ configured: true, reply: (reply || '').trim() });
    } catch (err) {
      if (err instanceof AssistantError && err.code === 'NOT_CONFIGURED') return res.json({ configured: false });
      console.error('seatmap generate failed:', err?.message || err);
      return res.status(502).json({ message: 'The map generator is unavailable right now. Please try again.' });
    }
  }));

  /* ---------------- Dashboard ---------------- */

  app.get('/organizer/dashboard', loadSession, requireModule('dashboard', 'view'), wrap(async (req, res) => {
    const orgId = req.user.orgId;
    // Settle any plans that slipped past their grace window before counting.
    await sweepInstallmentDefaults(orgId).catch(() => {});
    const { orders, byEvent, totals } = await computeOrgStats(orgId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let salesToday = 0;
    let salesYesterday = 0;
    let salesTodayAmount = 0;
    for (const o of orders) {
      if (!o.createdAt || !SOLD_STATUSES.has(o.status)) continue;
      if (o.createdAt >= today) {
        salesToday += 1;
        salesTodayAmount = round2(salesTodayAmount + o.amount);
      } else if (o.createdAt >= yesterday) {
        salesYesterday += 1;
      }
    }

    const upcoming = await query(
      `SELECT * FROM organizer_events WHERE org_id = ? AND start_at >= NOW() AND status IN ('live','pending')
       ORDER BY start_at ASC LIMIT 5`,
      [orgId]
    );

    let pendingRefunds = 0;
    try {
      const [row] = await query(
        `SELECT COUNT(*) AS n FROM buyer_refund_requests rr
         JOIN buyer_orders bo ON bo.id = rr.order_id
         JOIN organizer_events oe ON oe.id = bo.event_id AND oe.org_id = ?
         WHERE rr.status = 'pending'`,
        [orgId]
      );
      pendingRefunds = Number(row?.n) || 0;
    } catch (e) {
      console.error('pending refunds count failed', e);
    }

    // Partial-payment tracker counters — same template as pendingRefunds.
    let installmentsActive = 0;
    let installmentsOverdue = 0;
    let installmentsOutstanding = 0;
    try {
      const [inst] = await query(
        `SELECT COUNT(*) AS active,
                COALESCE(SUM(CASE WHEN next_due_at IS NOT NULL AND next_due_at < NOW() THEN 1 ELSE 0 END), 0) AS overdue,
                COALESCE(SUM(total_cents - paid_cents), 0) AS outstanding_cents
         FROM organizer_installment_plans WHERE org_id = ? AND status = 'active'`,
        [orgId]
      );
      installmentsActive = Number(inst?.active) || 0;
      installmentsOverdue = Number(inst?.overdue) || 0;
      installmentsOutstanding = round2(Number(inst?.outstanding_cents || 0) / 100);
    } catch (e) {
      console.error('installments count failed', e);
    }

    res.json({
      pendingRefunds,
      installmentsActive,
      installmentsOverdue,
      installmentsOutstanding,
      grossRevenue: Math.round(totals.gross),
      netRevenue: Math.round(totals.net),
      lateFees: totals.lateFees || 0,
      ticketsSold: totals.sold,
      checkins: totals.checkins,
      salesToday,
      salesYesterday,
      salesTodayAmount: Math.round(salesTodayAmount),
      upcomingEvents: upcoming.map((r) => {
        const s = byEvent.get(r.id);
        const mapped = mapEventRow(r, s);
        return { id: r.id, title: r.title, date: mapped.date, ticketsSold: mapped.ticketsSold, capacity: mapped.capacity };
      }),
      recentOrders: orders.slice(0, 8).map((o) => ({
        id: o.id,
        buyer: o.buyerName,
        event: o.eventTitle,
        amount: Math.round(o.amount),
        date: o.date ? o.date.slice(0, 10) : '',
      })),
    });
  }));

  /* ---------------- Venues ---------------- */

  app.get('/organizer/venues', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const rows = await query(
      'SELECT id, name, address, city, lat, lng FROM organizer_venues WHERE org_id = ? ORDER BY name ASC',
      [req.user.orgId]
    );
    res.json(rows.map((r) => ({
      id: r.id,
      name: r.name,
      address: r.address || undefined,
      city: r.city || undefined,
      lat: r.lat != null ? Number(r.lat) : undefined,
      lng: r.lng != null ? Number(r.lng) : undefined,
    })));
  }));

  app.post('/organizer/venues', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const { name, address, city, lat, lng } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Venue name is required' });
    const id = crypto.randomUUID();
    await query(
      'INSERT INTO organizer_venues (id, org_id, name, address, city, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, req.user.orgId, String(name).slice(0, 255), address || null, city || null,
        lat != null && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : null,
        lng != null && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : null]
    );
    await audit(req.user.orgId, req.user.id, 'venue_create', { id, name });
    res.status(201).json({ id });
  }));

  app.put('/organizer/venues/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [existing] = await query('SELECT id, name FROM organizer_venues WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!existing) return res.status(404).json({ message: 'Venue not found' });
    const { name, address, city, lat, lng } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Venue name is required' });
    await query(
      'UPDATE organizer_venues SET name = ?, address = ?, city = ?, lat = ?, lng = ? WHERE id = ? AND org_id = ?',
      [String(name).slice(0, 255), address || null, city || null,
        lat != null && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : null,
        lng != null && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : null,
        req.params.id, req.user.orgId]
    );
    await audit(req.user.orgId, req.user.id, 'venue_update', { id: req.params.id, name });
    res.json({ ok: true });
  }));

  app.delete('/organizer/venues/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [existing] = await query('SELECT id, name FROM organizer_venues WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!existing) return res.status(404).json({ message: 'Venue not found' });
    // Don't orphan events: block deletion while any event still references this venue
    // (by saved id or by the denormalized venue name the wizard stores).
    const [usage] = await query(
      'SELECT COUNT(*) AS n FROM organizer_events WHERE org_id = ? AND (venue_id = ? OR venue_name = ?)',
      [req.user.orgId, req.params.id, existing.name]
    );
    const inUse = Number(usage?.n) || 0;
    if (inUse > 0) {
      return res.status(409).json({
        code: 'VENUE_IN_USE',
        message: `“${existing.name}” is used by ${inUse} event${inUse === 1 ? '' : 's'}. Reassign or remove ${inUse === 1 ? 'it' : 'them'} first.`,
      });
    }
    await query('DELETE FROM organizer_venues WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'venue_delete', { id: req.params.id, name: existing.name });
    res.json({ ok: true });
  }));

  /* ---------------- Events ---------------- */

  app.get('/organizer/events', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const [rows, { byEvent }] = await Promise.all([
      query('SELECT * FROM organizer_events WHERE org_id = ? ORDER BY updated_at DESC', [req.user.orgId]),
      computeOrgStats(req.user.orgId),
    ]);
    res.json(rows.map((r) => mapEventRow(r, byEvent.get(r.id))));
  }));

  const PUBLISHED_LIKE = new Set(['live']);
  const FORCE_STATUS_ANY = new Set(['draft', 'pending', 'unpublished', 'archived']);
  const FORCE_STATUS_ROOT = new Set(['draft', 'pending', 'unpublished', 'archived', 'live', 'rejected']);

  app.post('/organizer/events/bulk', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const { ids, action } = req.body || {};
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ message: 'ids required' });
    const results = [];
    for (const id of ids) {
      const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [id, req.user.orgId]);
      if (!ev) {
        results.push({ id, error: 'Event not found' });
        continue;
      }
      if (action === 'duplicate' || action === 'linked_edition') {
        const nid = await copyEvent(id, req.user.orgId, req.user.id, { linkedEdition: action === 'linked_edition' });
        if (nid) results.push({ id, newId: nid });
      } else if (action === 'submit' || action === 'publish') {
        const w = parseWizard(ev.wizard_json);
        if (!hasSellableInventory(w)) {
          results.push({ id, error: 'At least one sellable ticket type is required' });
          continue;
        }
        if (!hasMinDescriptionLength(w)) {
          results.push({ id, error: `Add a bit more detail to the description — at least ${MIN_EVENT_DESCRIPTION_LENGTH} characters` });
          continue;
        }
        await query(`UPDATE organizer_events SET status='pending', pending_note=? WHERE id=? AND org_id=?`, [
          'Submitted for approval', id, req.user.orgId,
        ]);
        await audit(req.user.orgId, req.user.id, 'publish_submit', { id, title: ev.title });
        results.push({ id, status: 'pending' });
      } else if (action === 'unpublish') {
        await query(`UPDATE organizer_events SET status='unpublished' WHERE id=? AND org_id=?`, [id, req.user.orgId]);
        await removeEventFromPublic(id);
        await audit(req.user.orgId, req.user.id, 'event_unpublish', { id, title: ev.title });
        results.push({ id, status: 'unpublished' });
      } else if (action === 'archive') {
        await query(`UPDATE organizer_events SET status='archived' WHERE id=? AND org_id=?`, [id, req.user.orgId]);
        await removeEventFromPublic(id);
        await audit(req.user.orgId, req.user.id, 'event_archive', { id, title: ev.title });
        results.push({ id, status: 'archived' });
      } else if (action === 'delete') {
        const orders = await getOrgOrders(req.user.orgId, id);
        const activeOrders = orders.filter((o) => o.status !== 'refunded').length;
        if (activeOrders > 0) {
          results.push({ id, error: `"${ev.title}" has ${activeOrders} paid order(s) — archive it instead` });
          continue;
        }
        await removeEventFromPublic(id);
        await query('DELETE FROM organizer_pr_links WHERE org_id = ? AND event_id = ?', [req.user.orgId, id]);
        await query('DELETE FROM organizer_pr_allocations WHERE org_id = ? AND event_id = ?', [req.user.orgId, id]);
        await query('DELETE FROM organizer_checkins WHERE org_id = ? AND event_id = ?', [req.user.orgId, id]);
        await query('DELETE FROM organizer_scanners WHERE org_id = ? AND event_id = ?', [req.user.orgId, id]);
        await query(
          `DELETE p FROM organizer_installment_payments p
           JOIN organizer_installment_plans ip ON ip.id = p.plan_id
           WHERE ip.org_id = ? AND ip.event_id = ?`,
          [req.user.orgId, id]
        );
        await query('DELETE FROM organizer_installment_plans WHERE org_id = ? AND event_id = ?', [req.user.orgId, id]);
        await query('DELETE FROM organizer_events WHERE id = ? AND org_id = ?', [id, req.user.orgId]);
        await audit(req.user.orgId, req.user.id, 'event_delete', { id, title: ev.title });
        results.push({ id, status: 'deleted' });
      } else {
        results.push({ id, error: `Unknown action: ${String(action)}` });
      }
    }
    res.json({ results });
  }));

  app.get('/organizer/events/:id', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Event not found' });
    const [{ byEvent }, holds, instHolds] = await Promise.all([
      computeOrgStats(req.user.orgId),
      prHoldsForEvent(req.user.orgId, row.id),
      installmentHoldsForEvent(req.user.orgId, row.id),
    ]);
    const stats = byEvent.get(row.id);
    const mapped = mapEventRow(row, stats);
    const perType = stats?.perType || new Map();
    const w = mapped.wizard || {};
    mapped.ticketTypes = wizardTickets(w).map((t, i) => {
      const id = String(t.id ?? i + 1);
      const nameKey = String(t.name || '').toLowerCase();
      return {
        id,
        name: String(t.name || 'General'),
        price: round2(t.price),
        capacity: Math.max(0, Number(t.capacity) || 0),
        visibility: t.visibility || 'public',
        sold: perType.get(id) || perType.get(nameKey) || 0,
        holds: holds.get(id) || holds.get(nameKey) || 0,
        installmentHolds: instHolds.get(id) || instHolds.get(nameKey) || 0,
        installmentsEnabled: Boolean(sanitizeInstallmentConfig(t.installments)),
      };
    });
    mapped.installmentsEnabled = installmentsEnabledForEvent(w);
    // IN23: per-showtime financial breakdown for a recurring event (e.g. an 8pm/10pm same-day
    // comedy show) — capacity/price come from the wizard's own occurrence list (same values
    // Tazaker-Elio/tazaker-admin materialize into event_occurrences); sold/revenue come from real
    // orders via computeOrgStats' perOccurrence bucket (one order = one showtime).
    const rec = extractRecurrence(w);
    if (rec) {
      const perOcc = stats?.perOccurrence || new Map();
      mapped.showtimes = rec.occurrences.map((o) => {
        const s = perOcc.get(o.id) || { sold: 0, gross: 0 };
        return {
          id: o.id,
          date: o.date,
          endDate: o.endDate || undefined,
          capacity: o.capacity ?? null,
          sold: s.sold,
          revenue: round2(s.gross),
        };
      });
    }
    res.json(mapped);
  }));

  app.post('/organizer/events', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const id = crypto.randomUUID();
    const wizard = req.body?.wizard || {};
    const title = String(req.body?.title || wizard?.basics?.title || 'Untitled event').slice(0, 255);
    const ticketingMode = wizard?.ticketingMode === 'seat-map' ? 'seat_map' : wizard?.ticketingMode === 'both' ? 'both' : wizard?.passMode ? 'pass' : 'normal';
    const capacityNum = Number(wizard?.capacity?.overall);
    const capacity = Number.isFinite(capacityNum) ? Math.max(0, Math.floor(capacityNum)) : 0;
    const dv = wizard.dateVenue || {};
    const startAt = dv.startDate && dv.startTime ? `${dv.startDate} ${dv.startTime}:00` : null;
    const endAt = dv.endDate && dv.endTime ? `${dv.endDate} ${dv.endTime}:00` : null;
    await query(
      `INSERT INTO organizer_events (id, org_id, title, description, cover_image, category_type, start_at, end_at, venue_name, venue_city, status, ticketing_mode, capacity, wizard_json, tags_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
      [
        id, req.user.orgId, title,
        wizard?.basics?.description || null,
        wizard?.basics?.coverImage || null,
        wizard?.basics?.category || null,
        startAt, endAt, dv.venue || null, dv.address || null,
        ticketingMode, capacity, JSON.stringify(wizard),
        JSON.stringify(sanitizeTags(req.body?.tags)),
      ]
    );
    await audit(req.user.orgId, req.user.id, 'event_create', { id, title });
    res.status(201).json({ id });
  }));

  app.put('/organizer/events/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [existing] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!existing) return res.status(404).json({ message: 'Event not found' });
    const wizard = req.body?.wizard || parseWizard(existing.wizard_json);
    const title = String(req.body?.title || wizard?.basics?.title || existing.title).slice(0, 255);
    const ticketingMode = wizard?.ticketingMode === 'seat-map' ? 'seat_map' : wizard?.ticketingMode === 'both' ? 'both' : wizard?.passMode ? 'pass' : 'normal';
    const capacityNum = Number(wizard?.capacity?.overall ?? existing.capacity ?? 0);
    const capacity = Number.isFinite(capacityNum) ? Math.max(0, Math.floor(capacityNum)) : existing.capacity || 0;
    const dv = wizard.dateVenue || {};
    const startAt = dv.startDate && dv.startTime ? `${dv.startDate} ${dv.startTime}:00` : existing.start_at;
    const endAt = dv.endDate && dv.endTime ? `${dv.endDate} ${dv.endTime}:00` : existing.end_at;

    let nextStatus = existing.status;
    if (req.body?.forceStatus) {
      const requested = String(req.body.forceStatus);
      const allowed = req.user.isRoot ? FORCE_STATUS_ROOT : FORCE_STATUS_ANY;
      if (!allowed.has(requested)) {
        return res.status(400).json({ message: `Invalid status: ${requested}` });
      }
      nextStatus = requested;
    } else if (existing.status === 'live' && req.body?.contentChanged) {
      nextStatus = 'pending';
    }

    await query(
      `UPDATE organizer_events SET title=?, description=?, cover_image=?, category_type=?, start_at=?, end_at=?, venue_name=?, venue_city=?,
       ticketing_mode=?, capacity=?, wizard_json=?, status=?, pending_note=?, tags_json=?
       WHERE id=? AND org_id=?`,
      [
        title,
        wizard?.basics?.description ?? existing.description,
        wizard?.basics?.coverImage ?? existing.cover_image,
        wizard?.basics?.category ?? existing.category_type,
        startAt, endAt,
        dv.venue ?? existing.venue_name,
        dv.address ?? existing.venue_city,
        ticketingMode, capacity, JSON.stringify(wizard), nextStatus,
        req.body?.pendingNote != null ? String(req.body.pendingNote).slice(0, 500) : existing.pending_note,
        req.body?.tags !== undefined ? JSON.stringify(sanitizeTags(req.body.tags)) : existing.tags_json,
        req.params.id, req.user.orgId,
      ]
    );

    // Audit right after the panel-DB write it documents — a public-site sync
    // failure below must not leave the committed change untracked.
    const updateDetail = { id: req.params.id, title };
    if (nextStatus !== existing.status) {
      updateDetail.from = existing.status;
      updateDetail.to = nextStatus;
      if (req.body?.forceStatus) updateDetail.forced = true;
    }
    await audit(req.user.orgId, req.user.id, 'event_update', updateDetail);

    // Keep the public site in sync with status transitions and live edits.
    const [updated] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (PUBLISHED_LIKE.has(nextStatus)) {
      await syncEventToPublic(updated, req.user.orgId);
    } else if (PUBLISHED_LIKE.has(existing.status) && !PUBLISHED_LIKE.has(nextStatus) && nextStatus !== 'pending') {
      // 'pending' from a live edit keeps the previous public version listed until re-approval.
      await removeEventFromPublic(req.params.id);
    }
    res.json({ ok: true });
  }));

  app.post('/organizer/events/:id/duplicate', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const newId = await copyEvent(req.params.id, req.user.orgId, req.user.id, { linkedEdition: false });
    if (!newId) return res.status(404).json({ message: 'Event not found' });
    res.status(201).json({ id: newId });
  }));

  app.post('/organizer/events/:id/linked-edition', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const newId = await copyEvent(req.params.id, req.user.orgId, req.user.id, { linkedEdition: true });
    if (!newId) return res.status(404).json({ message: 'Event not found' });
    res.status(201).json({ id: newId });
  }));

  /* ---------------- Event presale signup pages (IN20) ----------------
   * One config per event (event_presale_pages, UNIQUE event_id) minted with a stable
   * opaque token on first save; the public site reads `${PUBLIC_SITE_ORIGIN}/presale/:token`.
   * event_presale_* tables are unprefixed (not organizer_*) — same shared-table convention
   * as event_preview_tokens — because Elio's storefront reads/writes them directly. */

  const PRESALE_FIELD_TYPES = new Set(['text', 'email', 'phone', 'textarea']);

  function parsePresaleFields(json) {
    try {
      const v = JSON.parse(json || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  function parsePresaleData(json) {
    try {
      const v = JSON.parse(json || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }

  function sanitizePresaleFields(input) {
    if (!Array.isArray(input)) return [];
    const seen = new Set();
    const out = [];
    for (const f of input) {
      if (!f || typeof f !== 'object') continue;
      const key = String(f.key || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
      if (!key || seen.has(key)) continue;
      const type = PRESALE_FIELD_TYPES.has(f.type) ? f.type : 'text';
      const label = String(f.label || key).slice(0, 120);
      seen.add(key);
      out.push({ key, label, type, required: Boolean(f.required) });
    }
    return out.slice(0, 20);
  }

  app.get('/organizer/events/:id/presale', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const [ev] = await query('SELECT id FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const [row] = await query('SELECT * FROM event_presale_pages WHERE event_id = ?', [req.params.id]);
    if (!row) return res.json({ presale: null, signupCount: 0 });
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM event_presale_signups WHERE token = ?', [row.token]);
    res.json({
      presale: {
        token: row.token,
        enabled: Boolean(row.enabled),
        headline: row.headline || '',
        description: row.description || '',
        fields: parsePresaleFields(row.fields_json),
        publicUrl: `${PUBLIC_SITE_ORIGIN}/presale/${row.token}`,
      },
      signupCount: Number(n) || 0,
    });
  }));

  app.put('/organizer/events/:id/presale', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [ev] = await query('SELECT id FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const enabled = req.body?.enabled ? 1 : 0;
    const headline = req.body?.headline != null ? String(req.body.headline).slice(0, 255) : null;
    const description = req.body?.description != null ? String(req.body.description).slice(0, 5000) : null;
    const fields = sanitizePresaleFields(req.body?.fields);
    const fieldsJson = JSON.stringify(fields);

    const [existing] = await query('SELECT token FROM event_presale_pages WHERE event_id = ?', [req.params.id]);
    if (!existing) {
      const token = crypto.randomBytes(8).toString('hex');
      await query(
        `INSERT INTO event_presale_pages (token, event_id, org_id, enabled, headline, description, fields_json, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [token, req.params.id, req.user.orgId, enabled, headline, description, fieldsJson, req.user.id || null]
      );
      await audit(req.user.orgId, req.user.id, 'presale_create', { eventId: req.params.id, token, enabled: Boolean(enabled) });
      return res.status(201).json({ token, publicUrl: `${PUBLIC_SITE_ORIGIN}/presale/${token}` });
    }
    await query(
      'UPDATE event_presale_pages SET enabled = ?, headline = ?, description = ?, fields_json = ? WHERE event_id = ?',
      [enabled, headline, description, fieldsJson, req.params.id]
    );
    await audit(req.user.orgId, req.user.id, 'presale_update', { eventId: req.params.id, token: existing.token, enabled: Boolean(enabled) });
    res.json({ token: existing.token, publicUrl: `${PUBLIC_SITE_ORIGIN}/presale/${existing.token}` });
  }));

  app.get('/organizer/events/:id/presale/signups', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const [ev] = await query('SELECT id FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const [presale] = await query('SELECT token FROM event_presale_pages WHERE event_id = ?', [req.params.id]);
    if (!presale) return res.json([]);
    const rows = await query(
      'SELECT id, data_json, email, created_at FROM event_presale_signups WHERE token = ? ORDER BY created_at DESC',
      [presale.token]
    );
    res.json(rows.map((r) => ({
      id: r.id,
      data: parsePresaleData(r.data_json),
      email: r.email || undefined,
      createdAt: r.created_at,
    })));
  }));

  // Permanently delete an event. Events with paid orders are protected (archive keeps the
  // records); the owner can force-delete with ?force=1. Public listing + panel children
  // (PR links, scanners) are cleaned up; buyer_orders is shared with the public site and
  // is never touched.
  app.delete('/organizer/events/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const orders = await getOrgOrders(req.user.orgId, req.params.id);
    const activeOrders = orders.filter((o) => o.status !== 'refunded').length;
    const force = req.query.force === '1' && req.user.isRoot;
    if (activeOrders > 0 && !force) {
      return res.status(409).json({
        message: `"${ev.title}" has ${activeOrders} paid order(s). Archive it to keep the records${req.user.isRoot ? ', or force-delete' : ''}.`,
        orders: activeOrders,
      });
    }
    await removeEventFromPublic(req.params.id);
    await query('DELETE FROM organizer_pr_links WHERE org_id = ? AND event_id = ?', [req.user.orgId, req.params.id]);
    await query('DELETE FROM organizer_pr_allocations WHERE org_id = ? AND event_id = ?', [req.user.orgId, req.params.id]);
    await query('DELETE FROM organizer_checkins WHERE org_id = ? AND event_id = ?', [req.user.orgId, req.params.id]);
    await query('DELETE FROM organizer_scanners WHERE org_id = ? AND event_id = ?', [req.user.orgId, req.params.id]);
    await query(
      `DELETE p FROM organizer_installment_payments p
       JOIN organizer_installment_plans ip ON ip.id = p.plan_id
       WHERE ip.org_id = ? AND ip.event_id = ?`,
      [req.user.orgId, req.params.id]
    );
    await query('DELETE FROM organizer_installment_plans WHERE org_id = ? AND event_id = ?', [req.user.orgId, req.params.id]);
    await query('DELETE FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'event_delete', { id: req.params.id, title: ev.title, forced: force });
    res.json({ ok: true });
  }));

  app.post('/organizer/events/:id/publish-flow', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const { action } = req.body || {};
    const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const w = parseWizard(ev.wizard_json);

    if (action === 'submit' || action === 'publish') {
      if (!hasSellableInventory(w)) {
        return res.status(400).json({ message: 'Cannot publish without at least one sellable inventory.' });
      }
      if (!hasMinDescriptionLength(w)) {
        return res.status(400).json({ message: `Add a bit more detail to the description — at least ${MIN_EVENT_DESCRIPTION_LENGTH} characters.` });
      }
      await query(`UPDATE organizer_events SET status='pending', pending_note=? WHERE id=?`, ['Submitted for approval', req.params.id]);
      await audit(req.user.orgId, req.user.id, 'publish_submit', { id: req.params.id, title: ev.title });
      return res.json({ status: 'pending' });
    }
    if (action === 'unpublish') {
      await query(`UPDATE organizer_events SET status='unpublished' WHERE id=?`, [req.params.id]);
      await removeEventFromPublic(req.params.id);
      await audit(req.user.orgId, req.user.id, 'event_unpublish', { id: req.params.id, title: ev.title });
      return res.json({ status: 'unpublished' });
    }
    if (action === 'archive') {
      await query(`UPDATE organizer_events SET status='archived' WHERE id=?`, [req.params.id]);
      await removeEventFromPublic(req.params.id);
      await audit(req.user.orgId, req.user.id, 'event_archive', { id: req.params.id, title: ev.title });
      return res.json({ status: 'archived' });
    }
    if (action === 'approve_sim') {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only root can approve.' });
      await query(`UPDATE organizer_events SET status='live', pending_note=NULL, rejection_note=NULL WHERE id=?`, [req.params.id]);
      await audit(req.user.orgId, req.user.id, 'event_approved', { id: req.params.id, title: ev.title });
      const [live] = await query('SELECT * FROM organizer_events WHERE id = ?', [req.params.id]);
      await syncEventToPublic(live, req.user.orgId);
      return res.json({ status: 'live', publicUrl: `${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(req.params.id)}` });
    }
    if (action === 'reject_sim') {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only root can reject.' });
      const note = String(req.body?.note || 'Rejected').slice(0, 500);
      await query(`UPDATE organizer_events SET status='rejected', rejection_note=? WHERE id=?`, [note, req.params.id]);
      await removeEventFromPublic(req.params.id);
      await audit(req.user.orgId, req.user.id, 'event_rejected', { id: req.params.id, title: ev.title, note });
      return res.json({ status: 'rejected' });
    }
    return res.status(400).json({ message: 'Unknown action' });
  }));

  /* ---------------- Uploads (cover images / gallery) ---------------- */

  const uploadLimiter = uploadsLimiter();
  app.post('/organizer/uploads', uploadLimiter, loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    let saved;
    try {
      saved = await saveUploadedImage(req.body?.filename, req.body?.dataBase64);
    } catch (e) {
      return res.status(e.status || 400).json({ message: e.message });
    }
    await audit(req.user.orgId, req.user.id, 'media_upload', { name: saved.name, bytes: saved.bytes });
    res.status(201).json({ url: `${PANEL_PUBLIC_ORIGIN}/uploads/${saved.name}`, path: saved.path });
  }));

  /* ---------------- Orders & refunds ---------------- */

  app.get('/organizer/orders', loadSession, requireModule('orders', 'view'), wrap(async (req, res) => {
    const orders = await getOrgOrders(req.user.orgId, req.query.eventId || null);
    res.json(orders.map(({ createdAt, ...o }) => o));
  }));

  app.get('/organizer/refunds', loadSession, requireModule('orders', 'view'), wrap(async (req, res) => {
    const rows = await query(
      `SELECT rr.id, rr.order_id, rr.reason, rr.status, rr.created_at, rr.decided_at, rr.refundable_cents,
              bo.event_id, bo.event_title, bo.total, bo.currency, bo.items, bo.status AS order_status,
              bo.ticket_code, bo.created_at AS order_created_at, bo.buyer_name, bo.buyer_email,
              ou.display_name AS decided_by_name, ou.email AS decided_by_email
       FROM buyer_refund_requests rr
       JOIN buyer_orders bo ON bo.id = rr.order_id
       JOIN organizer_events oe ON oe.id = bo.event_id AND oe.org_id = ?
       LEFT JOIN organizer_users ou ON ou.id = rr.decided_by
       ORDER BY rr.created_at DESC LIMIT 200`,
      [req.user.orgId]
    );
    res.json(rows.map((r) => {
      const items = parseItems(r.items);
      return {
        id: r.id,
        orderId: r.order_id,
        eventId: r.event_id,
        eventTitle: r.event_title || 'Event',
        buyerName: r.buyer_name || 'Guest',
        buyerEmail: r.buyer_email || undefined,
        // Money-display fix: buyer-account.js computes the correct refundable amount at request
        // time (0 if an installment plan is still active/incomplete per Q70/Q71/Q546 forfeiture,
        // else what was actually paid) and persists it in refundable_cents. Use it when present;
        // fall back to the raw order total for pre-existing rows / non-installment orders where
        // it's null (unchanged behavior for the common case).
        amount: r.refundable_cents != null ? round2(r.refundable_cents / 100) : round2(r.total),
        currency: r.currency || 'USD',
        quantity: orderQty(items),
        ticketType: orderTicketType(items),
        ticketCode: r.ticket_code || undefined,
        orderStatus: r.order_status || 'confirmed',
        orderDate: r.order_created_at ? new Date(r.order_created_at).toISOString() : '',
        reason: r.reason || '',
        status: r.status,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
        decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
        decidedBy: r.decided_by_name || r.decided_by_email || null,
      };
    }));
  }));

  app.post('/organizer/refunds/:id/decision', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const action = String(req.body?.action || '');
    if (action !== 'approve' && action !== 'deny') return res.status(400).json({ message: 'action must be approve or deny' });
    const [rr] = await query(
      `SELECT rr.id, rr.order_id, rr.status, rr.buyer_user_id, rr.refundable_cents, bo.event_title, bo.total, bo.buyer_name
       FROM buyer_refund_requests rr
       JOIN buyer_orders bo ON bo.id = rr.order_id
       JOIN organizer_events oe ON oe.id = bo.event_id AND oe.org_id = ?
       WHERE rr.id = ?`,
      [req.user.orgId, req.params.id]
    );
    if (!rr) return res.status(404).json({ message: 'Refund request not found' });
    if (rr.status !== 'pending') return res.status(409).json({ message: `Request already ${rr.status}` });
    // Same refundable_cents fallback as GET /organizer/refunds above — the amount shown/logged on
    // approve/deny must match what the organizer was shown when deciding.
    const decidedAmount = rr.refundable_cents != null ? round2(rr.refundable_cents / 100) : round2(rr.total);

    if (action === 'approve') {
      await query(`UPDATE buyer_refund_requests SET status='approved', decided_at=NOW(), decided_by=? WHERE id=?`, [req.user.id, rr.id]);
      await query(`UPDATE buyer_orders SET status='refunded' WHERE id=?`, [rr.order_id]);
      // Q527: a fully-refunded order's coupon use goes back into the code's pool — unless the
      // coupon is currently paused/blocked, in which case the freed use is not restored.
      try {
        const [ord] = await query(`SELECT coupon_id FROM buyer_orders WHERE id=?`, [rr.order_id]);
        if (ord && ord.coupon_id) {
          const [c] = await query(`SELECT id, active, disabled_by_admin FROM organizer_coupons WHERE id=?`, [ord.coupon_id]);
          if (c && c.active && !c.disabled_by_admin) {
            await query(`UPDATE organizer_coupons SET used_count = GREATEST(used_count - 1, 0) WHERE id=?`, [c.id]);
            await query(`DELETE FROM organizer_coupon_redemptions WHERE coupon_id=? AND order_id=?`, [c.id, rr.order_id]);
          }
        }
      } catch (e) { console.error('coupon pool restore on refund failed', e); }
      // If this order was backed by an active installment plan, the approved refund means the
      // buyer no longer holds inventory — cancel the plan and release its held spot (same effect
      // as a manual cancel: released_qty = qty), so the seats return to public availability.
      const linkedPlans = await query(
        `SELECT id, buyer_name FROM organizer_installment_plans WHERE org_id=? AND order_id=? AND status='active'`,
        [req.user.orgId, rr.order_id]
      );
      for (const p of linkedPlans) {
        await query(
          `UPDATE organizer_installment_plans SET status='cancelled', released_qty=qty, next_due_at=NULL WHERE id=? AND org_id=?`,
          [p.id, req.user.orgId]
        );
        await audit(req.user.orgId, req.user.id, 'installment_plan_cancel', {
          id: p.id, buyer: p.buyer_name, event: rr.event_title, reason: 'refund approved', auto: true,
        });
      }
    } else {
      await query(`UPDATE buyer_refund_requests SET status='denied', decided_at=NOW(), decided_by=? WHERE id=?`, [req.user.id, rr.id]);
      await query(`UPDATE buyer_orders SET status='confirmed' WHERE id=? AND status='refund_requested'`, [rr.order_id]);
    }
    // Notify the buyer through the public site's own notification feed (additive insert).
    try {
      await query(
        `INSERT INTO buyer_notifications (id, buyer_user_id, type, title, body, link) VALUES (?, ?, 'refund', ?, ?, ?)`,
        [
          crypto.randomUUID(),
          rr.buyer_user_id,
          action === 'approve' ? 'Refund approved' : 'Refund request declined',
          action === 'approve'
            ? `Your refund for "${rr.event_title}" ($${decidedAmount}) was approved by the organizer.`
            : `Your refund request for "${rr.event_title}" was declined by the organizer.`,
          '/my-tickets',
        ]
      );
    } catch (e) {
      console.error('buyer notification insert failed', e);
    }
    await audit(req.user.orgId, req.user.id, action === 'approve' ? 'refund_approved' : 'refund_denied', {
      refundId: rr.id, orderId: rr.order_id, buyer: rr.buyer_name, event: rr.event_title, amount: decidedAmount,
    });
    res.json({ ok: true, status: action === 'approve' ? 'approved' : 'denied' });
  }));

  /* ---------------- Installment plans (orders module) ---------------- */

  /** Schedule rows for a set of plan ids, grouped (one org-scoped query, filtered in JS). */
  async function schedulesForPlans(orgId, planIds) {
    if (!planIds.length) return new Map();
    const rows = await query(
      'SELECT * FROM organizer_installment_payments WHERE org_id = ? ORDER BY plan_id, seq',
      [orgId]
    );
    const wanted = new Set(planIds);
    const m = new Map();
    for (const r of rows) {
      if (!wanted.has(r.plan_id)) continue;
      if (!m.has(r.plan_id)) m.set(r.plan_id, []);
      m.get(r.plan_id).push(r);
    }
    return m;
  }

  app.get('/organizer/installments', loadSession, requireModule('orders', 'view'), wrap(async (req, res) => {
    // Lazy settle: anything past its grace window defaults before the list renders.
    await sweepInstallmentDefaults(req.user.orgId).catch(() => {});
    let sql = `SELECT ip.*, oe.title AS event_title
               FROM organizer_installment_plans ip
               LEFT JOIN organizer_events oe ON oe.id = ip.event_id
               WHERE ip.org_id = ?`;
    const params = [req.user.orgId];
    if (req.query.eventId) {
      sql += ' AND ip.event_id = ?';
      params.push(String(req.query.eventId));
    }
    if (req.query.status && INSTALLMENT_PLAN_STATUSES.has(String(req.query.status))) {
      sql += ' AND ip.status = ?';
      params.push(String(req.query.status));
    }
    sql += ' ORDER BY ip.created_at DESC LIMIT 500';
    const rows = await query(sql, params);
    const schedules = await schedulesForPlans(req.user.orgId, rows.map((r) => r.id));
    res.json(rows.map((r) => mapInstallmentPlan(r, schedules.get(r.id) || [])));
  }));

  /**
   * Record a new payment plan (box-office style — the panel has no payment
   * processor, so the organizer logs the deposit they actually received and
   * the spot is held back from public sale until the plan completes or dies).
   */
  app.post('/organizer/installments', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const body = req.body || {};
    const eventId = String(body.eventId || '');
    const buyerName = String(body.buyerName || '').trim().slice(0, 255);
    if (!buyerName) return res.status(400).json({ message: 'Buyer name is required' });
    const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [eventId, req.user.orgId]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    const w = parseWizard(ev.wizard_json);
    const tickets = wizardTickets(w);
    const idx = tickets.findIndex((t, i) => String(t.id ?? i + 1) === String(body.ticketTypeId));
    if (idx === -1) return res.status(400).json({ message: `Ticket type not found on "${ev.title}"` });
    const t = tickets[idx];
    const typeId = String(t.id ?? idx + 1);
    const typeName = String(t.name || 'General').slice(0, 255);

    const seats = sanitizeSeats(body.seats);
    const qty = seats.length ? seats.length : Math.max(0, Math.floor(Number(body.qty) || 0));
    if (!qty) return res.status(400).json({ message: `Quantity required for ${typeName}` });

    // Q550: box office can only log a plan where installments are ALREADY enabled for this ticket
    // type online — no phantom always-enabled fallback, matching the owner's explicit "No — only
    // where installments are enabled for everyone."
    const cfg = (seats.length ? seatInstallmentConfig(w) : null) || installmentConfigForType(w, typeId);
    if (!cfg) {
      return res.status(400).json({ message: `Installments are not enabled for "${typeName}" — enable them in the ticket type settings first.` });
    }
    const clamp = (v, def, min, max) => {
      const n = Math.floor(Number(v));
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
    };
    const depositPct = clamp(body.depositPct, cfg.depositPct, 5, 95);
    let count = clamp(body.installments, cfg.count, 1, 12);
    const cadenceDays = clamp(body.cadenceDays, cfg.cadenceDays, 1, 90);
    const graceDays = clamp(body.graceDays, cfg.graceDays, 0, 30);
    // Q62/Q73: fewer cuts as the event nears, refuse the plan outright if even 2 cuts can't finish
    // before the event starts — "must complete before the event" is a hard rule.
    if (ev.start_at) {
      const daysUntilEvent = (new Date(ev.start_at).getTime() - Date.now()) / 86400000;
      if (daysUntilEvent < 5) count = Math.min(count, 2);
      if (daysUntilEvent < count * cadenceDays) {
        return res.status(400).json({ message: 'Too close to the event date for a payment plan.' });
      }
    }

    // Availability check — identical math to PR allocations (capacity − sold − all holds).
    const [{ byEvent }, holds, instHolds] = await Promise.all([
      computeOrgStats(req.user.orgId),
      prHoldsForEvent(req.user.orgId, eventId),
      installmentHoldsForEvent(req.user.orgId, eventId),
    ]);
    const perType = byEvent.get(eventId)?.perType || new Map();
    const nameKey = typeName.toLowerCase();
    const capacity = Math.max(0, Math.floor(Number(t.capacity) || 0));
    const sold = perType.get(typeId) || perType.get(nameKey) || 0;
    const held = (holds.get(typeId) || holds.get(nameKey) || 0)
      + (instHolds.get(typeId) || instHolds.get(nameKey) || 0);
    const available = Math.max(0, capacity - sold - held);
    if (qty > available) {
      return res.status(400).json({
        message: `Only ${available} of "${typeName}" left on "${ev.title}" (capacity ${capacity}, sold ${sold}, already reserved ${held}).`,
      });
    }

    // Q552: organizer cannot set a custom total different from the listed ticket price.
    const unitTotal = (Number(t.price) || 0) * qty;
    const totalCents = Math.max(0, Math.round(unitTotal * 100));
    if (!totalCents) return res.status(400).json({ message: 'Plan total must be greater than zero' });
    const depositCents = Math.round((totalCents * depositPct) / 100);
    const chunk = Math.floor((totalCents - depositCents) / count);

    const planId = `IP${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const firstDue = body.firstDueAt && !Number.isNaN(new Date(body.firstDueAt).getTime())
      ? new Date(body.firstDueAt)
      : new Date(Date.now() + cadenceDays * 86400000);

    await query(
      `INSERT INTO organizer_installment_plans
         (id, org_id, event_id, order_id, buyer_name, buyer_email, buyer_phone, ticket_type_id, ticket_type_name,
          qty, seats_json, currency, total_cents, deposit_cents, paid_cents, installments_total, installments_paid,
          cadence_days, grace_days, next_due_at, status, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'active', ?, ?)`,
      [
        planId, req.user.orgId, eventId, body.orderId ? String(body.orderId).slice(0, 40) : null,
        buyerName,
        body.buyerEmail ? String(body.buyerEmail).trim().slice(0, 255) : null,
        body.buyerPhone ? String(body.buyerPhone).trim().slice(0, 50) : null,
        typeId, typeName, qty,
        seats.length ? JSON.stringify(seats) : null,
        'USD', totalCents, depositCents, depositCents, count,
        cadenceDays, graceDays, firstDue,
        body.note ? String(body.note).slice(0, 500) : null,
        req.user.id,
      ]
    );

    // Full schedule up front: seq 0 = deposit (paid now — it secured the spot),
    // then equal chunks every cadence; the last chunk absorbs the rounding.
    const payRows = [[0, depositCents, null, new Date()]];
    for (let i = 1; i <= count; i++) {
      const amount = i === count ? totalCents - depositCents - chunk * (count - 1) : chunk;
      payRows.push([i, amount, new Date(firstDue.getTime() + (i - 1) * cadenceDays * 86400000), null]);
    }
    for (const [seq, amountCents, dueAt, paidAt] of payRows) {
      await query(
        `INSERT INTO organizer_installment_payments (id, org_id, plan_id, seq, amount_cents, due_at, paid_at, method, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `IPP${crypto.randomBytes(5).toString('hex').toUpperCase()}`, req.user.orgId, planId, seq, amountCents,
          dueAt, paidAt, paidAt ? String(body.method || 'cash').slice(0, 24) : null, paidAt ? req.user.id : null,
        ]
      );
    }

    await audit(req.user.orgId, req.user.id, 'installment_plan_create', {
      id: planId, buyer: buyerName, event: ev.title, type: typeName, qty,
      total: round2(totalCents / 100), deposit: round2(depositCents / 100), installments: count,
    });
    await resyncIfLive(eventId, req.user.orgId);
    const [row] = await query(
      `SELECT ip.*, oe.title AS event_title FROM organizer_installment_plans ip
       LEFT JOIN organizer_events oe ON oe.id = ip.event_id WHERE ip.id = ?`,
      [planId]
    );
    const schedules = await schedulesForPlans(req.user.orgId, [planId]);
    res.status(201).json(mapInstallmentPlan(row, schedules.get(planId) || []));
  }));

  /** Shared loader + refreshed response for the per-plan mutations below. */
  async function loadPlan(req, res) {
    const [row] = await query(
      `SELECT ip.*, oe.title AS event_title FROM organizer_installment_plans ip
       LEFT JOIN organizer_events oe ON oe.id = ip.event_id
       WHERE ip.id = ? AND ip.org_id = ?`,
      [req.params.id, req.user.orgId]
    );
    if (!row) res.status(404).json({ message: 'Installment plan not found' });
    return row || null;
  }
  async function respondWithPlan(req, res, status = 200) {
    const [row] = await query(
      `SELECT ip.*, oe.title AS event_title FROM organizer_installment_plans ip
       LEFT JOIN organizer_events oe ON oe.id = ip.event_id
       WHERE ip.id = ? AND ip.org_id = ?`,
      [req.params.id, req.user.orgId]
    );
    const schedules = await schedulesForPlans(req.user.orgId, [row.id]);
    res.status(status).json(mapInstallmentPlan(row, schedules.get(row.id) || []));
  }

  // Record the next chunk as received. Completing the last chunk completes the plan.
  app.post('/organizer/installments/:id/payments', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const plan = await loadPlan(req, res);
    if (!plan) return;
    if (plan.status !== 'active') return res.status(409).json({ message: `Plan is ${plan.status} — no payments can be recorded` });
    const [next] = await query(
      'SELECT * FROM organizer_installment_payments WHERE org_id = ? AND plan_id = ? AND paid_at IS NULL ORDER BY seq ASC LIMIT 1',
      [req.user.orgId, plan.id]
    );
    if (!next) return res.status(409).json({ message: 'Nothing left to pay on this plan' });
    const amountCents = Number(req.body?.amount) > 0 ? Math.round(Number(req.body.amount) * 100) : Number(next.amount_cents);
    const method = String(req.body?.method || 'cash').slice(0, 24);
    // Payment method is locked to whatever was first recorded on this plan — a buyer can't
    // switch payment rails mid-plan (fraud/reconciliation guard).
    const [firstPayment] = await query(
      'SELECT method FROM organizer_installment_payments WHERE org_id = ? AND plan_id = ? AND method IS NOT NULL ORDER BY created_at ASC LIMIT 1',
      [req.user.orgId, plan.id]
    );
    if (firstPayment?.method && firstPayment.method !== method) {
      return res.status(400).json({ message: `This plan's payment method is locked to "${firstPayment.method}" — record with the same method as the first payment.` });
    }
    await query(
      'UPDATE organizer_installment_payments SET paid_at = NOW(), amount_cents = ?, method = ?, note = ?, recorded_by = ? WHERE id = ?',
      [amountCents, method, req.body?.note ? String(req.body.note).slice(0, 255) : null, req.user.id, next.id]
    );
    const [agg] = await query(
      `SELECT COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN amount_cents ELSE 0 END), 0) AS paid_cents,
              SUM(CASE WHEN paid_at IS NOT NULL AND seq > 0 THEN 1 ELSE 0 END) AS paid_chunks,
              MIN(CASE WHEN paid_at IS NULL THEN due_at END) AS next_due
       FROM organizer_installment_payments WHERE org_id = ? AND plan_id = ?`,
      [req.user.orgId, plan.id]
    );
    const done = agg.next_due == null;
    await query(
      `UPDATE organizer_installment_plans
       SET paid_cents = ?, installments_paid = ?, next_due_at = ?, status = ?
       WHERE id = ? AND org_id = ?`,
      [Number(agg.paid_cents) || 0, Number(agg.paid_chunks) || 0, done ? null : agg.next_due, done ? 'completed' : 'active', plan.id, req.user.orgId]
    );
    await audit(req.user.orgId, req.user.id, 'installment_payment_record', {
      id: plan.id, buyer: plan.buyer_name, event: plan.event_title, seq: next.seq,
      amount: round2(amountCents / 100), method, completed: done,
    });
    await respondWithPlan(req, res);
  }));

  // Q554: no mercy lever — the schedule is fixed once agreed, so the due-date-extend endpoint
  // that used to live here was removed (frontend button was already removed earlier).

  // Cancel an active plan — the held spot returns to public sale immediately.
  app.post('/organizer/installments/:id/cancel', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const plan = await loadPlan(req, res);
    if (!plan) return;
    if (plan.status !== 'active') return res.status(409).json({ message: `Plan is already ${plan.status}` });
    await query(
      `UPDATE organizer_installment_plans SET status = 'cancelled', released_qty = qty, next_due_at = NULL WHERE id = ? AND org_id = ?`,
      [plan.id, req.user.orgId]
    );
    await audit(req.user.orgId, req.user.id, 'installment_plan_cancel', {
      id: plan.id, buyer: plan.buyer_name, event: plan.event_title, type: plan.ticket_type_name, qty: plan.qty,
      paid: round2(Number(plan.paid_cents) / 100), reason: req.body?.reason ? String(req.body.reason).slice(0, 255) : undefined,
    });
    await resyncIfLive(plan.event_id, req.user.orgId);
    await respondWithPlan(req, res);
  }));

  // Mark defaulted now instead of waiting out the grace window.
  app.post('/organizer/installments/:id/default', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const plan = await loadPlan(req, res);
    if (!plan) return;
    if (plan.status !== 'active') return res.status(409).json({ message: `Plan is already ${plan.status}` });
    await query(
      `UPDATE organizer_installment_plans SET status = 'defaulted', defaulted_at = NOW(), released_qty = qty WHERE id = ? AND org_id = ?`,
      [plan.id, req.user.orgId]
    );
    await audit(req.user.orgId, req.user.id, 'installment_plan_default', {
      id: plan.id, buyer: plan.buyer_name, event: plan.event_title, type: plan.ticket_type_name, qty: plan.qty,
      paid: round2(Number(plan.paid_cents) / 100), total: round2(Number(plan.total_cents) / 100), auto: false,
    });
    await resyncIfLive(plan.event_id, req.user.orgId);
    await respondWithPlan(req, res);
  }));

  // Track what happened to released spots: how many were resold, at what new price.
  app.post('/organizer/installments/:id/resale', loadSession, requireModule('orders', 'edit'), wrap(async (req, res) => {
    const plan = await loadPlan(req, res);
    if (!plan) return;
    if (plan.status !== 'defaulted' && plan.status !== 'cancelled') {
      return res.status(409).json({ message: 'Only released (defaulted/cancelled) plans can record resales' });
    }
    const qty = Math.floor(Number(req.body?.qty));
    if (!Number.isFinite(qty) || qty < 0 || qty > Number(plan.qty)) {
      return res.status(400).json({ message: `Resold count must be between 0 and ${plan.qty}` });
    }
    const price = Number(req.body?.price);
    const priceCents = Number.isFinite(price) && price > 0 ? Math.round(price * 100) : plan.resale_price_cents;
    await query(
      'UPDATE organizer_installment_plans SET resold = ?, resale_price_cents = ? WHERE id = ? AND org_id = ?',
      [qty, priceCents ?? null, plan.id, req.user.orgId]
    );
    await audit(req.user.orgId, req.user.id, 'installment_resale_record', {
      id: plan.id, event: plan.event_title, type: plan.ticket_type_name, resold: qty,
      price: priceCents != null ? round2(Number(priceCents) / 100) : undefined,
    });
    await respondWithPlan(req, res);
  }));

  /* ---------------- Attendees & check-in ---------------- */

  async function attendeeRows(orgId, eventId = null) {
    const [orders, checkRows] = await Promise.all([getOrgOrders(orgId, eventId), getOrgCheckins(orgId)]);
    const checked = new Map(checkRows.map((c) => [c.order_id, c]));
    return orders
      .filter((o) => SOLD_STATUSES.has(o.status))
      .map((o) => {
        const c = checked.get(o.id);
        return {
          id: o.id,
          orderId: o.id,
          name: o.buyerName,
          email: o.email || '',
          phone: o.phone || '',
          eventId: o.eventId,
          eventTitle: o.eventTitle,
          ticketType: o.ticketType,
          quantity: o.quantity,
          ticketCode: o.ticketCode,
          checkedIn: Boolean(c),
          checkInTime: c?.created_at ? new Date(c.created_at).toISOString() : null,
        };
      });
  }

  app.get('/organizer/attendees', loadSession, requireModule('attendees', 'view'), wrap(async (req, res) => {
    res.json(await attendeeRows(req.user.orgId, req.query.eventId || null));
  }));

  async function checkInOrder(orgId, order, { source, scannerId, userId }) {
    // An order on a payment plan only gets in once the plan is fully paid —
    // enforced here so every check-in path (manual + scanner) shares the guard.
    const [plan] = await query(
      `SELECT id, status, total_cents, paid_cents FROM organizer_installment_plans
       WHERE org_id = ? AND order_id = ? AND status IN ('active','defaulted','cancelled') LIMIT 1`,
      [orgId, order.id]
    );
    if (plan) {
      const owed = round2(Math.max(0, Number(plan.total_cents) - Number(plan.paid_cents)) / 100);
      await audit(orgId, userId, 'checkin_denied', {
        orderId: order.id, buyer: order.buyerName, event: order.eventTitle, reason: 'not fully paid',
      });
      const err = new Error(`Payment plan is not settled ($${owed} still owed) — entry denied`);
      err.status = 409;
      err.order = order;
      throw err;
    }
    const id = `CHK${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    try {
      await query(
        `INSERT INTO organizer_checkins (id, org_id, event_id, order_id, ticket_code, qty, source, scanner_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, orgId, order.eventId, order.id, order.ticketCode || null, order.quantity, source, scannerId || null]
      );
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') return { duplicate: true };
      throw e;
    }
    if (scannerId) {
      await query('UPDATE organizer_scanners SET scans = scans + 1, last_active = NOW(), status = ? WHERE id = ? AND org_id = ?', [
        'online', scannerId, orgId,
      ]).catch(() => {});
    }
    await audit(orgId, userId, 'checkin', {
      orderId: order.id, eventId: order.eventId, buyer: order.buyerName, event: order.eventTitle, qty: order.quantity, source,
      scannerId: scannerId || null,
    });
    return { duplicate: false };
  }

  app.post('/organizer/attendees/:orderId/checkin', loadSession, requireModule('attendees', 'edit'), wrap(async (req, res) => {
    const checked = req.body?.checked !== false;
    const orders = await getOrgOrders(req.user.orgId);
    const order = orders.find((o) => o.id === req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (checked) {
      let duplicate;
      try {
        ({ duplicate } = await checkInOrder(req.user.orgId, order, { source: 'manual', userId: req.user.id }));
      } catch (e) {
        if (e.status === 409) return res.status(409).json({ message: e.message, order: e.order });
        throw e;
      }
      if (duplicate) {
        await audit(req.user.orgId, req.user.id, 'checkin_duplicate', {
          orderId: order.id, buyer: order.buyerName, event: order.eventTitle, source: 'manual',
        });
      }
      return res.json({ ok: true, checkedIn: true, duplicate });
    }
    const undone = await query('DELETE FROM organizer_checkins WHERE org_id = ? AND order_id = ?', [req.user.orgId, req.params.orderId]);
    if (undone.affectedRows > 0) {
      await audit(req.user.orgId, req.user.id, 'checkin_undo', {
        orderId: req.params.orderId, buyer: order.buyerName, event: order.eventTitle,
      });
    }
    res.json({ ok: true, checkedIn: false });
  }));

  // Web scanner: validate a ticket code (TZ-XXXX…) and check the order in.
  app.post('/organizer/checkin', loadSession, requireModule('checkin', 'edit'), wrap(async (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ message: 'Ticket code is required' });
    const scannerId = req.body?.scannerId || null;
    const orders = await getOrgOrders(req.user.orgId);
    const order = orders.find((o) => (o.ticketCode || '').toUpperCase() === code || o.id.toUpperCase() === code);
    if (!order) return res.status(404).json({ message: 'Ticket code not found for your events' });
    if (order.status === 'refunded' || order.status === 'cancelled') {
      await audit(req.user.orgId, req.user.id, 'checkin_denied', {
        orderId: order.id, buyer: order.buyerName, event: order.eventTitle, reason: order.status,
      });
      return res.status(409).json({ message: `Order is ${order.status} — entry denied`, order });
    }
    // Payment-plan settlement is enforced inside checkInOrder() so every path shares the guard.
    let duplicate;
    try {
      ({ duplicate } = await checkInOrder(req.user.orgId, order, { source: 'scanner', scannerId, userId: req.user.id }));
    } catch (e) {
      if (e.status === 409) return res.status(409).json({ message: e.message, order: e.order });
      throw e;
    }
    if (duplicate) {
      await audit(req.user.orgId, req.user.id, 'checkin_duplicate', {
        orderId: order.id, buyer: order.buyerName, event: order.eventTitle, source: 'scanner',
      });
    }
    res.json({
      ok: true,
      duplicate,
      order: {
        id: order.id, buyerName: order.buyerName, eventTitle: order.eventTitle,
        ticketType: order.ticketType, quantity: order.quantity, status: order.status,
      },
    });
  }));

  app.get('/organizer/checkin/recent', loadSession, requireModule('checkin', 'view'), wrap(async (req, res) => {
    const rows = await query(
      `SELECT c.id, c.order_id, c.event_id, c.qty, c.source, c.created_at, oe.title AS event_title, bo.buyer_name
       FROM organizer_checkins c
       LEFT JOIN organizer_events oe ON oe.id = c.event_id
       LEFT JOIN buyer_orders bo ON bo.id = c.order_id
       WHERE c.org_id = ? ORDER BY c.created_at DESC LIMIT 20`,
      [req.user.orgId]
    );
    res.json(rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      eventId: r.event_id,
      eventTitle: r.event_title || 'Event',
      buyerName: r.buyer_name || 'Guest',
      qty: r.qty,
      source: r.source,
      time: r.created_at ? new Date(r.created_at).toISOString() : '',
    })));
  }));

  app.get('/organizer/checkin/scanners', loadSession, requireModule('checkin', 'view'), wrap(async (req, res) => {
    const rows = await query(
      `SELECT s.*, oe.title AS event_title FROM organizer_scanners s
       LEFT JOIN organizer_events oe ON oe.id = s.event_id
       WHERE s.org_id = ? ORDER BY s.created_at DESC`,
      [req.user.orgId]
    );
    res.json(rows.map((r) => ({
      id: r.id,
      name: r.name,
      eventId: r.event_id || undefined,
      event: r.event_title || 'All events',
      tag: r.tag,
      status: r.status,
      scans: r.scans,
      lastActive: r.last_active ? new Date(r.last_active).toISOString() : null,
    })));
  }));

  app.post('/organizer/checkin/scanners', loadSession, requireModule('checkin', 'edit'), wrap(async (req, res) => {
    const { name, eventId, tag } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Scanner name is required' });
    const id = crypto.randomUUID();
    await query(
      'INSERT INTO organizer_scanners (id, org_id, name, event_id, tag) VALUES (?, ?, ?, ?, ?)',
      [id, req.user.orgId, String(name).slice(0, 255), eventId || null, String(tag || 'gate:main').slice(0, 40)]
    );
    await audit(req.user.orgId, req.user.id, 'scanner_create', { id, name });
    res.status(201).json({ id });
  }));

  app.delete('/organizer/checkin/scanners/:id', loadSession, requireModule('checkin', 'edit'), wrap(async (req, res) => {
    const [scanner] = await query('SELECT name FROM organizer_scanners WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await query('DELETE FROM organizer_scanners WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (scanner) await audit(req.user.orgId, req.user.id, 'scanner_delete', { id: req.params.id, name: scanner.name });
    res.json({ ok: true });
  }));

  /* ---------------- PR ---------------- */

  /** Real per-account PR numbers, derived from inventory allocations. */
  function allocAccountStats(allocs) {
    const byAccount = new Map();
    for (const al of allocs) {
      if (!byAccount.has(al.pr_account_id)) {
        byAccount.set(al.pr_account_id, { sold: 0, allocated: 0, owedCents: 0, perEvent: new Map() });
      }
      const s = byAccount.get(al.pr_account_id);
      const sold = Number(al.sold) || 0;
      s.sold += sold;
      s.allocated += Number(al.qty) || 0;
      s.owedCents += Math.round(sold * Number(al.unit_price_cents || 0) * (Number(al.commission) || 0) / 100);
      if (al.event_title) s.perEvent.set(al.event_title, (s.perEvent.get(al.event_title) || 0) + sold);
    }
    return byAccount;
  }

  app.get('/organizer/pr', loadSession, requireModule('pr', 'view'), wrap(async (req, res) => {
    const accounts = await query('SELECT * FROM organizer_pr_accounts WHERE org_id = ? ORDER BY created_at DESC', [req.user.orgId]);
    const [links, allocs] = await Promise.all([
      query(
        `SELECT l.pr_account_id, l.active, l.event_id, oe.title FROM organizer_pr_links l
         LEFT JOIN organizer_events oe ON oe.id = l.event_id WHERE l.org_id = ?`,
        [req.user.orgId]
      ),
      query(
        `SELECT al.pr_account_id, al.qty, al.sold, al.unit_price_cents, al.commission, oe.title AS event_title
         FROM organizer_pr_allocations al LEFT JOIN organizer_events oe ON oe.id = al.event_id
         WHERE al.org_id = ?`,
        [req.user.orgId]
      ),
    ]);
    const stats = allocAccountStats(allocs);
    res.json(accounts.map((a) => {
      const mine = links.filter((l) => l.pr_account_id === a.id);
      const s = stats.get(a.id);
      const topEvent = s && s.perEvent.size
        ? [...s.perEvent.entries()].sort((x, y) => y[1] - x[1])[0][0]
        : mine[0]?.title || '—';
      return {
        id: a.id,
        name: a.name,
        email: a.email || '',
        activeLinks: mine.filter((l) => l.active).length,
        ticketsAllocated: s?.allocated || 0,
        ticketsSold: s?.sold || 0,
        commissionOwed: round2((s?.owedCents || 0) / 100),
        topEvent,
        status: a.status,
        tags: parseTags(a.tags_json),
      };
    }));
  }));

  app.post('/organizer/pr', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const { name, email } = req.body || {};
    if (!name) return res.status(400).json({ message: 'PR name is required' });
    const id = crypto.randomUUID();
    await query('INSERT INTO organizer_pr_accounts (id, org_id, name, email, tags_json) VALUES (?, ?, ?, ?, ?)', [
      id, req.user.orgId, String(name).slice(0, 255), email ? String(email).trim().toLowerCase().slice(0, 255) : null,
      JSON.stringify(sanitizeTags(req.body?.tags)),
    ]);
    await audit(req.user.orgId, req.user.id, 'pr_account_create', { id, name });
    res.status(201).json({ id });
  }));

  app.patch('/organizer/pr/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_pr_accounts WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'PR account not found' });
    const status = req.body?.status != null ? (req.body.status === 'inactive' ? 'inactive' : 'active') : row.status;
    const tagsJson = req.body?.tags !== undefined ? JSON.stringify(sanitizeTags(req.body.tags)) : row.tags_json;
    await query('UPDATE organizer_pr_accounts SET status = ?, tags_json = ? WHERE id = ? AND org_id = ?', [
      status, tagsJson, req.params.id, req.user.orgId,
    ]);
    await audit(req.user.orgId, req.user.id, 'pr_account_update', { id: req.params.id, name: row.name, status });
    res.json({ ok: true });
  }));

  app.delete('/organizer/pr/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [account] = await query('SELECT name FROM organizer_pr_accounts WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    // Deleting the promoter releases every hold they had — collect affected
    // events first so live ones get their public availability back.
    const allocs = await query(
      'SELECT DISTINCT event_id FROM organizer_pr_allocations WHERE pr_account_id = ? AND org_id = ?',
      [req.params.id, req.user.orgId]
    );
    await query('DELETE FROM organizer_pr_allocations WHERE pr_account_id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await query('DELETE FROM organizer_pr_accounts WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await query('UPDATE organizer_pr_links SET pr_account_id = NULL WHERE pr_account_id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (account) {
      await audit(req.user.orgId, req.user.id, 'pr_account_delete', { id: req.params.id, name: account.name, releasedEvents: allocs.length });
    }
    for (const a of allocs) {
      await resyncIfLive(a.event_id, req.user.orgId);
    }
    res.json({ ok: true });
  }));

  app.get('/organizer/pr/links', loadSession, requireModule('pr', 'view'), wrap(async (req, res) => {
    let sql = `SELECT l.*, a.name AS account_name, oe.title AS event_title FROM organizer_pr_links l
               LEFT JOIN organizer_pr_accounts a ON a.id = l.pr_account_id
               LEFT JOIN organizer_events oe ON oe.id = l.event_id
               WHERE l.org_id = ?`;
    const params = [req.user.orgId];
    if (req.query.eventId) {
      sql += ' AND l.event_id = ?';
      params.push(req.query.eventId);
    }
    sql += ' ORDER BY l.created_at DESC';
    const rows = await query(sql, params);
    res.json(rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      accountName: r.account_name || undefined,
      eventId: r.event_id || undefined,
      eventTitle: r.event_title || undefined,
      commission: r.commission,
      quota: r.quota,
      sold: 0,
      expiry: r.expiry ? localDate(r.expiry) : '—',
      active: Boolean(r.active),
      tags: parseTags(r.tags_json),
      url: r.event_id ? `${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(r.event_id)}?pr=${encodeURIComponent(r.code)}` : undefined,
    })));
  }));

  app.post('/organizer/pr/links', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const { name, eventId, prAccountId, commission, quota, expiry } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Link name is required' });
    const id = crypto.randomUUID();
    const code = `PR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    await query(
      `INSERT INTO organizer_pr_links (id, org_id, pr_account_id, event_id, code, name, commission, quota, expiry, tags_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, req.user.orgId, prAccountId || null, eventId || null, code, String(name).slice(0, 255),
        Math.min(100, Math.max(0, Math.floor(Number(commission) || 0))),
        Math.max(0, Math.floor(Number(quota) || 0)),
        expiry || null,
        JSON.stringify(sanitizeTags(req.body?.tags)),
      ]
    );
    await audit(req.user.orgId, req.user.id, 'pr_link_create', { id, code, name: String(name).slice(0, 255), eventId: eventId || null });
    res.status(201).json({ id, code });
  }));

  app.patch('/organizer/pr/links/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_pr_links WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'PR link not found' });
    const active = req.body?.active != null ? (req.body.active ? 1 : 0) : row.active;
    const tagsJson = req.body?.tags !== undefined ? JSON.stringify(sanitizeTags(req.body.tags)) : row.tags_json;
    await query('UPDATE organizer_pr_links SET active = ?, tags_json = ? WHERE id = ? AND org_id = ?', [
      active, tagsJson, req.params.id, req.user.orgId,
    ]);
    await audit(req.user.orgId, req.user.id, 'pr_link_update', { id: req.params.id, code: row.code, name: row.name, active: Boolean(active) });
    res.json({ ok: true });
  }));

  app.delete('/organizer/pr/links/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_pr_links WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'PR link not found' });
    await query('DELETE FROM organizer_pr_links WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'pr_link_delete', { id: req.params.id, code: row.code, name: row.name });
    res.json({ ok: true });
  }));

  /* ---------------- PR inventory allocations ---------------- */

  function parseSeats(json) {
    try {
      const v = JSON.parse(json || '[]');
      return Array.isArray(v) ? v.filter((s) => typeof s === 'string') : [];
    } catch {
      return [];
    }
  }

  function mapAllocation(r) {
    const qty = Number(r.qty) || 0;
    const sold = Math.min(Number(r.sold) || 0, qty);
    const unitPrice = round2(Number(r.unit_price_cents || 0) / 100);
    const commission = Number(r.commission) || 0;
    return {
      id: r.id,
      accountId: r.pr_account_id,
      accountName: r.account_name || '—',
      linkId: r.pr_link_id || undefined,
      linkCode: r.link_code || undefined,
      eventId: r.event_id,
      eventTitle: r.event_title || r.event_id,
      eventStatus: r.event_status || undefined,
      ticketingMode: r.ticketing_mode === 'seat_map' ? 'seat-map' : 'normal',
      ticketTypeId: r.ticket_type_id,
      ticketTypeName: r.ticket_type_name,
      unitPrice,
      qty,
      sold,
      remaining: Math.max(0, qty - sold),
      commission,
      value: round2(qty * unitPrice),
      soldValue: round2(sold * unitPrice),
      commissionOwed: round2(sold * unitPrice * commission / 100),
      seats: parseSeats(r.seats_json),
      status: r.status,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    };
  }

  async function resyncIfLive(eventId, orgId) {
    const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [eventId, orgId]);
    if (ev && ev.status === 'live') await syncEventToPublic(ev, orgId);
  }

  app.get('/organizer/pr/allocations', loadSession, requireModule('pr', 'view'), wrap(async (req, res) => {
    let sql = `SELECT al.*, a.name AS account_name, oe.title AS event_title, oe.status AS event_status,
                      oe.ticketing_mode, l.code AS link_code
               FROM organizer_pr_allocations al
               LEFT JOIN organizer_pr_accounts a ON a.id = al.pr_account_id
               LEFT JOIN organizer_events oe ON oe.id = al.event_id
               LEFT JOIN organizer_pr_links l ON l.id = al.pr_link_id
               WHERE al.org_id = ?`;
    const params = [req.user.orgId];
    if (req.query.accountId) { sql += ' AND al.pr_account_id = ?'; params.push(req.query.accountId); }
    if (req.query.eventId) { sql += ' AND al.event_id = ?'; params.push(req.query.eventId); }
    sql += ' ORDER BY al.created_at DESC';
    const rows = await query(sql, params);
    res.json(rows.map(mapAllocation));
  }));

  /**
   * Allocate tickets to a promoter — the heart of the PR module. One request can
   * cover several events; each item reserves qty of a ticket type (validated
   * against what's actually still available: capacity − sold − existing holds).
   * Live events are re-synced so the public site's availability drops instantly.
   */
  app.post('/organizer/pr/allocations', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const { prAccountId, newAccountName, commission, expiry, createLinks, items } = req.body || {};
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ message: 'At least one allocation item is required' });
    if (items.length > 50) return res.status(400).json({ message: 'Too many items in one allocation' });

    // Resolve the promoter (creation of a new account is deferred until after
    // validation so a rejected allocation never leaves an empty account behind).
    let accountId = prAccountId || null;
    let accountName = '';
    if (accountId) {
      const [acc] = await query('SELECT * FROM organizer_pr_accounts WHERE id = ? AND org_id = ?', [accountId, req.user.orgId]);
      if (!acc) return res.status(404).json({ message: 'PR account not found' });
      accountName = acc.name;
    } else if (newAccountName && String(newAccountName).trim()) {
      accountName = String(newAccountName).trim().slice(0, 255);
    } else {
      return res.status(400).json({ message: 'Choose a PR account or provide a new account name' });
    }

    const comm = Math.min(100, Math.max(0, Math.floor(Number(commission) || 0)));
    if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(String(expiry))) {
      return res.status(400).json({ message: 'Expiry must be a date (YYYY-MM-DD)' });
    }

    // Validate every item against real availability before writing anything.
    // pendingByKey tracks quantities already claimed by earlier items in THIS
    // request, so two items for the same ticket type can't both pass against
    // the same pre-insert snapshot.
    const pendingByKey = new Map();
    const prepared = [];
    for (const item of items) {
      const eventId = String(item?.eventId || '');
      const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [eventId, req.user.orgId]);
      if (!ev) return res.status(404).json({ message: `Event not found: ${eventId}` });
      const w = parseWizard(ev.wizard_json);
      const tickets = wizardTickets(w);
      const idx = tickets.findIndex((t, i) => String(t.id ?? i + 1) === String(item?.ticketTypeId));
      if (idx === -1) return res.status(400).json({ message: `Ticket type not found on "${ev.title}"` });
      const t = tickets[idx];
      const typeId = String(t.id ?? idx + 1);
      const typeName = String(t.name || 'General').slice(0, 255);

      const seats = sanitizeSeats(item?.seats);
      const qty = seats.length ? seats.length : Math.max(0, Math.floor(Number(item?.qty) || 0));
      if (!qty) return res.status(400).json({ message: `Quantity required for ${typeName} on "${ev.title}"` });

      const [{ byEvent }, holds, instHolds] = await Promise.all([
        computeOrgStats(req.user.orgId),
        prHoldsForEvent(req.user.orgId, eventId),
        installmentHoldsForEvent(req.user.orgId, eventId),
      ]);
      const perType = byEvent.get(eventId)?.perType || new Map();
      const capacity = Math.max(0, Math.floor(Number(t.capacity) || 0));
      const sold = perType.get(typeId) || perType.get(typeName.toLowerCase()) || 0;
      const held = (holds.get(typeId) || holds.get(typeName.toLowerCase()) || 0)
        + (instHolds.get(typeId) || instHolds.get(typeName.toLowerCase()) || 0);
      const pendKey = `${eventId}:${typeId}`;
      const pending = pendingByKey.get(pendKey) || 0;
      const available = Math.max(0, capacity - sold - held - pending);
      if (qty > available) {
        return res.status(400).json({
          message: `Only ${available} of "${typeName}" left on "${ev.title}" (capacity ${capacity}, sold ${sold}, already reserved ${held + pending}).`,
        });
      }
      pendingByKey.set(pendKey, pending + qty);
      prepared.push({ ev, typeId, typeName, qty, seats, unitPriceCents: Math.round((Number(t.price) || 0) * 100) });
    }

    // Everything validated — create the inline account now if requested.
    if (!accountId) {
      accountId = crypto.randomUUID();
      await query('INSERT INTO organizer_pr_accounts (id, org_id, name) VALUES (?, ?, ?)', [accountId, req.user.orgId, accountName]);
      await audit(req.user.orgId, req.user.id, 'pr_account_create', { id: accountId, name: accountName });
    }

    // Optionally create one tracking link per distinct event.
    const linkByEvent = new Map();
    if (createLinks) {
      for (const p of prepared) {
        if (linkByEvent.has(p.ev.id)) continue;
        const linkId = crypto.randomUUID();
        const code = `PR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        await query(
          `INSERT INTO organizer_pr_links (id, org_id, pr_account_id, event_id, code, name, commission, quota, expiry)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [linkId, req.user.orgId, accountId, p.ev.id, code, `${accountName} — ${p.ev.title}`.slice(0, 255), comm, 0, expiry || null]
        );
        await audit(req.user.orgId, req.user.id, 'pr_link_create', {
          id: linkId, code, name: `${accountName} — ${p.ev.title}`.slice(0, 255), eventId: p.ev.id, via: 'allocation',
        });
        linkByEvent.set(p.ev.id, { id: linkId, code });
      }
    }

    const created = [];
    for (const p of prepared) {
      const id = crypto.randomUUID();
      await query(
        `INSERT INTO organizer_pr_allocations
           (id, org_id, pr_account_id, pr_link_id, event_id, ticket_type_id, ticket_type_name, unit_price_cents, qty, sold, commission, seats_json, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'active')`,
        [
          id, req.user.orgId, accountId, linkByEvent.get(p.ev.id)?.id || null, p.ev.id,
          p.typeId, p.typeName, p.unitPriceCents, p.qty, comm,
          p.seats.length ? JSON.stringify(p.seats) : null,
        ]
      );
      created.push({ id, eventId: p.ev.id, ticketTypeId: p.typeId, qty: p.qty });
      await audit(req.user.orgId, req.user.id, 'pr_allocation_create', {
        id, account: accountName, event: p.ev.title, type: p.typeName, qty: p.qty,
      });
    }

    // Drop public availability for every affected live event.
    for (const eventId of new Set(prepared.map((p) => p.ev.id))) {
      await resyncIfLive(eventId, req.user.orgId);
    }

    res.status(201).json({
      accountId,
      created,
      links: [...linkByEvent.entries()].map(([eventId, l]) => ({ eventId, ...l })),
    });
  }));

  // Record PR sales (sets the absolute sold count) or close the allocation
  // (returns unsold tickets to public sale; sold units stay off the market).
  app.patch('/organizer/pr/allocations/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_pr_allocations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Allocation not found' });
    let sold = Number(row.sold) || 0;
    let status = row.status;
    if (req.body?.sold !== undefined) {
      const v = Math.floor(Number(req.body.sold));
      if (!Number.isFinite(v) || v < 0 || v > row.qty) {
        return res.status(400).json({ message: `Sold must be between 0 and ${row.qty}` });
      }
      sold = v;
    }
    if (req.body?.status !== undefined) {
      const v = String(req.body.status);
      if (!['active', 'closed'].includes(v)) return res.status(400).json({ message: 'Invalid status' });
      status = v;
    }

    // Reopening re-holds the unsold remainder — make sure those tickets are
    // actually still free (the public site may have sold them meanwhile).
    if (status === 'active' && row.status === 'closed') {
      const reHold = Math.max(0, Number(row.qty) - Math.min(Number(row.sold) || 0, Number(row.qty)));
      if (reHold > 0) {
        const [ev] = await query('SELECT * FROM organizer_events WHERE id = ? AND org_id = ?', [row.event_id, req.user.orgId]);
        if (ev) {
          const w = parseWizard(ev.wizard_json);
          const tickets = wizardTickets(w);
          const idx = tickets.findIndex((t, i) => String(t.id ?? i + 1) === String(row.ticket_type_id));
          if (idx !== -1) {
            const t = tickets[idx];
            const [{ byEvent }, holds, instHolds] = await Promise.all([
              computeOrgStats(req.user.orgId),
              prHoldsForEvent(req.user.orgId, row.event_id),
              installmentHoldsForEvent(req.user.orgId, row.event_id),
            ]);
            const perType = byEvent.get(row.event_id)?.perType || new Map();
            const capacity = Math.max(0, Math.floor(Number(t.capacity) || 0));
            const idKey = String(row.ticket_type_id);
            const nameKey = String(row.ticket_type_name || '').toLowerCase();
            const soldPub = perType.get(idKey) || perType.get(nameKey) || 0;
            const held = (holds.get(idKey) || holds.get(nameKey) || 0)
              + (instHolds.get(idKey) || instHolds.get(nameKey) || 0);
            const available = Math.max(0, capacity - soldPub - held);
            if (reHold > available) {
              return res.status(400).json({
                message: `Cannot reopen — only ${available} of "${row.ticket_type_name}" still free, but this allocation would re-hold ${reHold}.`,
              });
            }
          }
        }
      }
    }

    await query('UPDATE organizer_pr_allocations SET sold = ?, status = ? WHERE id = ? AND org_id = ?', [
      sold, status, req.params.id, req.user.orgId,
    ]);
    await audit(req.user.orgId, req.user.id, 'pr_allocation_update', {
      id: req.params.id, type: row.ticket_type_name, qty: row.qty, sold, status,
    });
    // A closed allocation holds only its sold units, so a sold change there
    // moves the public hold too — resync on status change OR closed-sold change.
    const soldChanged = sold !== (Number(row.sold) || 0);
    if (status !== row.status || (status === 'closed' && soldChanged)) {
      await resyncIfLive(row.event_id, req.user.orgId);
    }
    res.json({ ok: true, sold, status });
  }));

  // Deleting releases the full hold — only allowed while nothing was sold.
  app.delete('/organizer/pr/allocations/:id', loadSession, requireModule('pr', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_pr_allocations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Allocation not found' });
    if (Number(row.sold) > 0) {
      return res.status(409).json({ message: 'This allocation has recorded sales — close it instead so sold tickets stay accounted for.' });
    }
    await query('DELETE FROM organizer_pr_allocations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'pr_allocation_delete', {
      id: req.params.id, eventId: row.event_id, type: row.ticket_type_name, qty: row.qty,
    });
    await resyncIfLive(row.event_id, req.user.orgId);
    res.json({ ok: true });
  }));

  /* ---------------- Coupons (organizer discount codes) ---------------- */
  // Restoration note (2026-07-19): this block + the matching organizerApi.ts functions/types were
  // lost from a concurrent-edit overwrite (see memory/brain/Cross-Project Gotchas.md — org-panel
  // uncommitted tree). Rebuilt from VendorCoupons.tsx's call shape + organizer_coupons' live schema
  // (migrations 0003/0015-0018/0020) + the parallel /admin/coupons implementation in tazaker-admin.
  function parseJsonArr(json) {
    try {
      const v = JSON.parse(json || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  function mapCouponRow(r) {
    const eventIds = parseJsonArr(r.event_ids_json);
    return {
      id: r.id,
      eventId: r.event_id,
      eventIds: eventIds.length ? eventIds : (r.event_id ? [r.event_id] : []),
      eventTitle: r.event_title || undefined,
      code: r.code,
      name: r.name,
      discountType: r.discount_type,
      discountValue: Number(r.discount_value),
      minPurchase: r.min_purchase != null ? Number(r.min_purchase) : null,
      maxDiscount: r.max_discount != null ? Number(r.max_discount) : null,
      maxUses: r.max_uses != null ? Number(r.max_uses) : null,
      usedCount: Number(r.used_count || 0),
      perUserLimit: r.per_user_limit != null ? Number(r.per_user_limit) : null,
      ticketTypeIds: parseJsonArr(r.ticket_type_ids_json),
      seats: parseJsonArr(r.seats_json),
      usageMode: r.usage_mode || 'per_order',
      startsAt: r.starts_at ? isoInstant(r.starts_at) : null,
      expiresAt: r.expires_at ? isoInstant(r.expires_at) : null,
      active: Number(r.active) === 1,
      disabledByAdmin: Number(r.disabled_by_admin) === 1,
      approvalStatus: r.approval_status || 'approved',
      approvalNotes: r.approval_notes || null,
      createdAt: isoInstant(r.created_at),
    };
  }

  app.get('/organizer/coupons', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const rows = await query(
      `SELECT c.*, oe.title AS event_title FROM organizer_coupons c
       LEFT JOIN organizer_events oe ON oe.id = c.event_id
       WHERE c.org_id = ? AND c.deleted_at IS NULL
       ORDER BY c.created_at DESC LIMIT 1000`,
      [req.user.orgId],
    ).catch(() => []);
    res.json(rows.map(mapCouponRow));
  }));

  app.post('/organizer/coupons', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const b = req.body || {};
    const eventIds = (Array.isArray(b.eventIds) ? b.eventIds : (b.eventId ? [b.eventId] : []))
      .map((v) => String(v)).filter(Boolean);
    if (!eventIds.length) return res.status(400).json({ message: 'Select at least one event.' });
    const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    const name = String(b.name || '').trim().slice(0, 255);
    if (!code || !name) return res.status(400).json({ message: 'Code and name are required.' });
    const discountType = String(b.discountType || 'percent').toLowerCase() === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Math.max(0, Number(b.discountValue) || 0);
    if (discountValue <= 0) return res.status(400).json({ message: 'Discount value must be greater than zero.' });
    if (discountType === 'percent' && discountValue > 100) {
      return res.status(400).json({ message: 'Percent discount cannot exceed 100.' });
    }
    // Every event in scope must belong to this org — no cross-org coupon scoping.
    const owned = await query(
      `SELECT id FROM organizer_events WHERE org_id = ? AND id IN (${eventIds.map(() => '?').join(',')})`,
      [req.user.orgId, ...eventIds],
    );
    if (owned.length !== eventIds.length) return res.status(400).json({ message: 'One or more selected events are invalid.' });
    const [dup] = await query('SELECT id FROM organizer_coupons WHERE UPPER(code) = ? AND deleted_at IS NULL', [code]);
    if (dup) return res.status(409).json({ message: 'This promo code is already in use.' });
    const id = crypto.randomUUID();
    await query(
      `INSERT INTO organizer_coupons
         (id, org_id, event_id, event_ids_json, code, name, discount_type, discount_value, min_purchase, max_discount,
          max_uses, per_user_limit, ticket_type_ids_json, seats_json, usage_mode, starts_at, expires_at, active, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        id, req.user.orgId, eventIds[0], eventIds.length > 1 ? JSON.stringify(eventIds) : null,
        code, name, discountType, discountValue,
        b.minPurchase != null ? Math.max(0, Number(b.minPurchase)) : null,
        b.maxDiscount != null ? Math.max(0, Number(b.maxDiscount)) : null,
        b.maxUses != null ? Math.max(1, Math.round(Number(b.maxUses))) : null,
        b.perUserLimit != null ? Math.max(1, Math.round(Number(b.perUserLimit))) : null,
        Array.isArray(b.ticketTypeIds) && b.ticketTypeIds.length ? JSON.stringify(b.ticketTypeIds) : null,
        Array.isArray(b.seats) && b.seats.length ? JSON.stringify(b.seats) : null,
        String(b.usageMode) === 'per_ticket' ? 'per_ticket' : 'per_order',
        b.startsAt ? new Date(b.startsAt) : null,
        b.expiresAt ? new Date(b.expiresAt) : null,
        b.active === false ? 0 : 1,
      ],
    );
    await audit(req.user.orgId, req.user.id, 'coupon_create', { id, code, name, eventIds });
    const [row] = await query(
      `SELECT c.*, oe.title AS event_title FROM organizer_coupons c
       LEFT JOIN organizer_events oe ON oe.id = c.event_id WHERE c.id = ?`,
      [id],
    );
    res.status(201).json(mapCouponRow(row));
  }));

  app.patch('/organizer/coupons/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_coupons WHERE id = ? AND org_id = ? AND deleted_at IS NULL', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Promo code not found.' });
    const b = req.body || {};
    const sets = [];
    const params = [];
    if (b.code !== undefined) {
      const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
      if (!code) return res.status(400).json({ message: 'Code is required.' });
      const [dup] = await query('SELECT id FROM organizer_coupons WHERE UPPER(code) = ? AND id <> ? AND deleted_at IS NULL', [code, req.params.id]);
      if (dup) return res.status(409).json({ message: 'This promo code is already in use.' });
      sets.push('code = ?'); params.push(code);
    }
    if (b.name !== undefined) { sets.push('name = ?'); params.push(String(b.name).trim().slice(0, 255)); }
    if (b.discountType !== undefined) {
      const dt = String(b.discountType).toLowerCase() === 'fixed' ? 'fixed' : 'percent';
      sets.push('discount_type = ?'); params.push(dt);
    }
    if (b.discountValue !== undefined) {
      const v = Math.max(0, Number(b.discountValue) || 0);
      if (v <= 0) return res.status(400).json({ message: 'Discount value must be greater than zero.' });
      sets.push('discount_value = ?'); params.push(v);
    }
    if (b.minPurchase !== undefined) { sets.push('min_purchase = ?'); params.push(b.minPurchase != null ? Math.max(0, Number(b.minPurchase)) : null); }
    if (b.maxDiscount !== undefined) { sets.push('max_discount = ?'); params.push(b.maxDiscount != null ? Math.max(0, Number(b.maxDiscount)) : null); }
    if (b.maxUses !== undefined) { sets.push('max_uses = ?'); params.push(b.maxUses != null ? Math.max(1, Math.round(Number(b.maxUses))) : null); }
    if (b.perUserLimit !== undefined) { sets.push('per_user_limit = ?'); params.push(b.perUserLimit != null ? Math.max(1, Math.round(Number(b.perUserLimit))) : null); }
    if (b.eventIds !== undefined) {
      const eventIds = (Array.isArray(b.eventIds) ? b.eventIds : []).map((v) => String(v)).filter(Boolean);
      if (!eventIds.length) return res.status(400).json({ message: 'Select at least one event.' });
      const owned = await query(
        `SELECT id FROM organizer_events WHERE org_id = ? AND id IN (${eventIds.map(() => '?').join(',')})`,
        [req.user.orgId, ...eventIds],
      );
      if (owned.length !== eventIds.length) return res.status(400).json({ message: 'One or more selected events are invalid.' });
      sets.push('event_id = ?'); params.push(eventIds[0]);
      sets.push('event_ids_json = ?'); params.push(eventIds.length > 1 ? JSON.stringify(eventIds) : null);
    }
    if (b.ticketTypeIds !== undefined) { sets.push('ticket_type_ids_json = ?'); params.push(Array.isArray(b.ticketTypeIds) && b.ticketTypeIds.length ? JSON.stringify(b.ticketTypeIds) : null); }
    if (b.seats !== undefined) { sets.push('seats_json = ?'); params.push(Array.isArray(b.seats) && b.seats.length ? JSON.stringify(b.seats) : null); }
    if (b.usageMode !== undefined) { sets.push('usage_mode = ?'); params.push(String(b.usageMode) === 'per_ticket' ? 'per_ticket' : 'per_order'); }
    if (b.startsAt !== undefined) { sets.push('starts_at = ?'); params.push(b.startsAt ? new Date(b.startsAt) : null); }
    if (b.expiresAt !== undefined) { sets.push('expires_at = ?'); params.push(b.expiresAt ? new Date(b.expiresAt) : null); }
    if (b.active !== undefined) { sets.push('active = ?'); params.push(b.active ? 1 : 0); }
    if (sets.length === 0) return res.json(mapCouponRow(row));
    params.push(req.params.id, req.user.orgId);
    await query(`UPDATE organizer_coupons SET ${sets.join(', ')} WHERE id = ? AND org_id = ?`, params);
    await audit(req.user.orgId, req.user.id, 'coupon_update', { id: req.params.id, code: b.code || row.code });
    const [updated] = await query(
      `SELECT c.*, oe.title AS event_title FROM organizer_coupons c
       LEFT JOIN organizer_events oe ON oe.id = c.event_id WHERE c.id = ?`,
      [req.params.id],
    );
    res.json(mapCouponRow(updated));
  }));

  // Q531: soft-delete — the row stays for tazaker-admin's own view, just hidden from the organizer.
  app.delete('/organizer/coupons/:id', loadSession, requireModule('events', 'edit'), wrap(async (req, res) => {
    const [row] = await query('SELECT * FROM organizer_coupons WHERE id = ? AND org_id = ? AND deleted_at IS NULL', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Promo code not found.' });
    await query('UPDATE organizer_coupons SET deleted_at = NOW() WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'coupon_delete', { id: req.params.id, code: row.code });
    res.json({ ok: true });
  }));

  // Q536: per-code redemption log — buyer, discount amount, date.
  app.get('/organizer/coupons/:id/redemptions', loadSession, requireModule('events', 'view'), wrap(async (req, res) => {
    const [coupon] = await query('SELECT id FROM organizer_coupons WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!coupon) return res.status(404).json({ message: 'Promo code not found.' });
    const rows = await query(
      `SELECT r.*, bo.buyer_name, bo.buyer_email FROM organizer_coupon_redemptions r
       LEFT JOIN buyer_orders bo ON bo.id = r.order_id
       WHERE r.coupon_id = ? ORDER BY r.created_at DESC LIMIT 500`,
      [req.params.id],
    ).catch(() => []);
    res.json({
      redemptions: rows.map((r) => ({
        id: r.id,
        orderId: r.order_id,
        buyerName: r.buyer_name || null,
        buyerEmail: r.buyer_email || null,
        discountAmount: Number(r.discount_amount),
        redeemedAt: isoInstant(r.created_at),
      })),
    });
  }));

  /* ---------------- Analytics & reports ---------------- */

  app.get('/organizer/analytics', loadSession, requireModule('analytics', 'view'), wrap(async (req, res) => {
    const range = String(req.query.range || 'last-30');
    const eventId = req.query.eventId && req.query.eventId !== 'all' ? String(req.query.eventId) : null;
    const days = range === 'last-7' ? 7 : range === 'last-90' ? 90 : range === 'all-time' ? null : 30;

    const { orders } = await computeOrgStats(req.user.orgId);
    const sold = orders.filter((o) => SOLD_STATUSES.has(o.status) && (!eventId || o.eventId === eventId));

    const now = new Date();
    const windowStart = days ? new Date(now.getTime() - days * 86400000) : null;
    const prevStart = days ? new Date(now.getTime() - 2 * days * 86400000) : null;
    const inWindow = sold.filter((o) => !windowStart || (o.createdAt && o.createdAt >= windowStart));
    const inPrev = days ? sold.filter((o) => o.createdAt && o.createdAt >= prevStart && o.createdAt < windowStart) : [];

    const sum = (list, f) => round2(list.reduce((s, o) => s + f(o), 0));
    const revenue = sum(inWindow, (o) => o.amount);
    const prevRevenue = sum(inPrev, (o) => o.amount);
    const tickets = inWindow.reduce((s, o) => s + o.quantity, 0);
    const prevTickets = inPrev.reduce((s, o) => s + o.quantity, 0);
    const uniq = (list) => new Set(list.map((o) => (o.email || o.buyerName).toLowerCase())).size;
    const attendees = uniq(inWindow);
    const prevAttendees = uniq(inPrev);
    const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0);

    const evRows = await query('SELECT id, title, created_at FROM organizer_events WHERE org_id = ?', [req.user.orgId]);
    const eventsNew = evRows.filter((e) => !windowStart || new Date(e.created_at) >= windowStart).length;

    // Series: daily buckets up to 31 days, else monthly.
    const buckets = new Map();
    const monthly = !days || days > 31;
    for (const o of inWindow) {
      if (!o.createdAt) continue;
      const key = monthly
        ? `${o.createdAt.getFullYear()}-${String(o.createdAt.getMonth() + 1).padStart(2, '0')}`
        : localDate(o.createdAt);
      const b = buckets.get(key) || { revenue: 0, tickets: 0 };
      b.revenue = round2(b.revenue + o.amount);
      b.tickets += o.quantity;
      buckets.set(key, b);
    }
    const series = [...buckets.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([label, v]) => ({ label, revenue: v.revenue, tickets: v.tickets }));

    // Top events by revenue inside the window.
    const perEvent = new Map();
    for (const o of inWindow) {
      const e = perEvent.get(o.eventId) || { id: o.eventId, name: o.eventTitle, tickets: 0, revenue: 0 };
      e.tickets += o.quantity;
      e.revenue = round2(e.revenue + o.amount);
      perEvent.set(o.eventId, e);
    }
    const topEvents = [...perEvent.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    // Repeat attendees (all-time, by email).
    const byBuyer = new Map();
    for (const o of sold) {
      const key = (o.email || o.buyerName).toLowerCase();
      const b = byBuyer.get(key) || { name: o.buyerName, email: o.email || '', events: new Set(), totalSpent: 0 };
      b.events.add(o.eventId);
      b.totalSpent = round2(b.totalSpent + o.amount);
      byBuyer.set(key, b);
    }
    const repeatAttendees = [...byBuyer.values()]
      .filter((b) => b.events.size >= 2)
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 8)
      .map((b) => ({ name: b.name, email: b.email, eventsAttended: b.events.size, totalSpent: b.totalSpent }));

    res.json({
      totals: {
        revenue,
        ticketsSold: tickets,
        uniqueAttendees: attendees,
        eventCount: evRows.length,
        revenueDeltaPct: pct(revenue, prevRevenue),
        ticketsDeltaPct: pct(tickets, prevTickets),
        attendeesDeltaPct: pct(attendees, prevAttendees),
        eventsNew,
      },
      series,
      topEvents,
      repeatAttendees,
    });
  }));

  app.get('/organizer/reports', loadSession, requireModule('analytics', 'view'), wrap(async (req, res) => {
    const rows = await query('SELECT * FROM organizer_reports WHERE org_id = ? ORDER BY created_at DESC', [req.user.orgId]);
    res.json(rows.map((r) => ({
      id: r.id,
      name: r.name,
      frequency: r.frequency,
      recipients: r.recipients || '',
      lastSent: r.last_sent ? new Date(r.last_sent).toISOString() : null,
    })));
  }));

  app.post('/organizer/reports', loadSession, requireModule('analytics', 'edit'), wrap(async (req, res) => {
    const { name, frequency, recipients } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Report name is required' });
    const id = crypto.randomUUID();
    const freq = ['daily', 'weekly', 'monthly'].includes(frequency) ? frequency : 'weekly';
    await query('INSERT INTO organizer_reports (id, org_id, name, frequency, recipients) VALUES (?, ?, ?, ?, ?)', [
      id, req.user.orgId, String(name).slice(0, 255), freq, recipients ? String(recipients).slice(0, 500) : null,
    ]);
    await audit(req.user.orgId, req.user.id, 'report_create', { id, name });
    res.status(201).json({ id });
  }));

  app.delete('/organizer/reports/:id', loadSession, requireModule('analytics', 'edit'), wrap(async (req, res) => {
    const [report] = await query('SELECT name FROM organizer_reports WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await query('DELETE FROM organizer_reports WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (report) await audit(req.user.orgId, req.user.id, 'report_delete', { id: req.params.id, name: report.name });
    res.json({ ok: true });
  }));

  /* ---------------- Finance ---------------- */

  async function computeFinance(orgId) {
    const { totals } = await computeOrgStats(orgId);
    const wd = await query('SELECT * FROM organizer_withdrawals WHERE org_id = ? ORDER BY created_at DESC', [orgId]);
    const reservedCents = wd
      .filter((w) => ['pending', 'approved', 'paid'].includes(w.status))
      .reduce((s, w) => s + Number(w.amount_cents || 0), 0);
    const balanceCents = Math.max(0, Math.round(totals.net * 100) - reservedCents);
    await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance_cents = VALUES(balance_cents)', [
      orgId, balanceCents,
    ]).catch(() => {});
    return { totals, withdrawals: wd, balanceCents };
  }

  app.get('/organizer/finance/wallet', loadSession, requireModule('finance', 'view'), wrap(async (req, res) => {
    const { totals, balanceCents } = await computeFinance(req.user.orgId);
    const [owed] = await query(
      `SELECT COALESCE(SUM(ROUND(LEAST(sold, qty) * unit_price_cents * commission / 100)), 0) AS owed_cents,
              COALESCE(SUM(LEAST(sold, qty) * unit_price_cents), 0) AS pr_sales_cents
       FROM organizer_pr_allocations WHERE org_id = ?`,
      [req.user.orgId]
    );
    res.json({
      balanceCents,
      balance: round2(balanceCents / 100),
      grossRevenue: totals.gross,
      netRevenue: totals.net,
      lateFees: totals.lateFees || 0,
      // PR money is informational: PR sales happen outside the public checkout,
      // so they are not part of the withdrawable balance.
      prSales: round2(Number(owed?.pr_sales_cents || 0) / 100),
      prCommissionOwed: round2(Number(owed?.owed_cents || 0) / 100),
    });
  }));

  app.get('/organizer/finance/withdrawals', loadSession, requireModule('finance', 'view'), wrap(async (req, res) => {
    const { withdrawals } = await computeFinance(req.user.orgId);
    res.json(withdrawals.map((w) => ({
      id: w.id,
      amount: round2(w.amount_cents / 100),
      destination: w.destination,
      phone: w.phone || '',
      note: w.note || '',
      status: w.status,
      date: w.created_at ? new Date(w.created_at).toISOString().slice(0, 10) : '',
    })));
  }));

  app.post('/organizer/finance/withdrawals', loadSession, requireModule('finance', 'edit'), wrap(async (req, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ message: 'Amount must be a positive number' });
    const destination = String(req.body?.destination || '').trim();
    if (!destination) return res.status(400).json({ message: 'Payout destination is required' });
    // When a saved destination is referenced, make sure it actually belongs to this org —
    // never persist a dangling/foreign destination_id.
    if (req.body?.destinationId) {
      const [dest] = await query('SELECT id FROM organizer_payout_destinations WHERE id = ? AND org_id = ?', [req.body.destinationId, req.user.orgId]);
      if (!dest) return res.status(400).json({ message: 'Payout destination not found' });
    }
    const { balanceCents } = await computeFinance(req.user.orgId);
    const amountCents = Math.round(amount * 100);
    if (amountCents > balanceCents) {
      return res.status(400).json({ message: `Amount exceeds available balance ($${round2(balanceCents / 100)})` });
    }
    const id = `W${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await query(
      `INSERT INTO organizer_withdrawals (id, org_id, amount_cents, destination, destination_id, phone, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, req.user.orgId, amountCents, destination.slice(0, 255), req.body?.destinationId || null,
        req.body?.phone ? String(req.body.phone).slice(0, 50) : null,
        req.body?.note ? String(req.body.note).slice(0, 500) : null]
    );
    await audit(req.user.orgId, req.user.id, 'withdrawal_request', { id, amount, destination: maskDestination(destination) });
    res.status(201).json({ id, status: 'pending' });
  }));

  app.patch('/organizer/finance/withdrawals/:id', loadSession, requireModule('finance', 'edit'), wrap(async (req, res) => {
    const status = String(req.body?.status || '');
    const [row] = await query('SELECT * FROM organizer_withdrawals WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Withdrawal not found' });
    if (status === 'cancelled') {
      // Anyone with finance edit can cancel a request that hasn't been processed yet —
      // cancelling releases the reserved amount back into the balance.
      if (row.status !== 'pending') return res.status(400).json({ message: 'Only pending withdrawals can be cancelled.' });
    } else if (['approved', 'paid', 'rejected'].includes(status)) {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can process withdrawals.' });
    } else {
      return res.status(400).json({ message: 'Invalid status' });
    }
    await query('UPDATE organizer_withdrawals SET status = ? WHERE id = ? AND org_id = ?', [status, req.params.id, req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'withdrawal_update', {
      id: req.params.id, status, amount: round2(Number(row.amount_cents || 0) / 100), destination: maskDestination(row.destination),
    });
    res.json({ ok: true });
  }));

  app.get('/organizer/finance/destinations', loadSession, requireModule('finance', 'view'), wrap(async (req, res) => {
    const rows = await query('SELECT * FROM organizer_payout_destinations WHERE org_id = ? ORDER BY created_at ASC', [req.user.orgId]);
    res.json(rows.map((r) => ({ id: r.id, type: r.type, details: r.details })));
  }));

  app.post('/organizer/finance/destinations', loadSession, requireModule('finance', 'edit'), wrap(async (req, res) => {
    const { type, details } = req.body || {};
    if (!type || !details) return res.status(400).json({ message: 'Type and details are required' });
    const id = crypto.randomUUID();
    await query('INSERT INTO organizer_payout_destinations (id, org_id, type, details) VALUES (?, ?, ?, ?)', [
      id, req.user.orgId, String(type).slice(0, 40), String(details).slice(0, 255),
    ]);
    await audit(req.user.orgId, req.user.id, 'payout_destination_create', { id, type: String(type).slice(0, 40), details: maskTail(details) });
    res.status(201).json({ id });
  }));

  app.patch('/organizer/finance/destinations/:id', loadSession, requireModule('finance', 'edit'), wrap(async (req, res) => {
    const { type, details } = req.body || {};
    if (!type && !details) return res.status(400).json({ message: 'Nothing to update' });
    const [row] = await query('SELECT * FROM organizer_payout_destinations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (!row) return res.status(404).json({ message: 'Destination not found' });
    await query('UPDATE organizer_payout_destinations SET type = ?, details = ? WHERE id = ? AND org_id = ?', [
      type ? String(type).slice(0, 40) : row.type,
      details ? String(details).slice(0, 255) : row.details,
      req.params.id, req.user.orgId,
    ]);
    await audit(req.user.orgId, req.user.id, 'payout_destination_update', {
      id: req.params.id,
      type: type ? String(type).slice(0, 40) : row.type,
      details: maskTail(details ? String(details) : row.details),
    });
    res.json({ ok: true });
  }));

  app.delete('/organizer/finance/destinations/:id', loadSession, requireModule('finance', 'edit'), wrap(async (req, res) => {
    const [dest] = await query('SELECT type, details FROM organizer_payout_destinations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    await query('DELETE FROM organizer_payout_destinations WHERE id = ? AND org_id = ?', [req.params.id, req.user.orgId]);
    if (dest) {
      await audit(req.user.orgId, req.user.id, 'payout_destination_delete', {
        id: req.params.id, type: dest.type, details: maskTail(dest.details),
      });
    }
    res.json({ ok: true });
  }));

  /* ---------------- Audit ---------------- */

  app.get('/organizer/audit', loadSession, requireModule('audit', 'view'), wrap(async (req, res) => {
    const userId = req.query.userId || null;
    let sql = `SELECT a.id, a.user_id AS userId, a.action, a.detail, a.created_at AS createdAt, u.display_name AS userName
               FROM organizer_audit a
               LEFT JOIN organizer_users u ON u.id = a.user_id
               WHERE a.org_id = ? AND a.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`;
    const params = [req.user.orgId];
    if (userId) {
      sql += ' AND a.user_id = ?';
      params.push(userId);
    }
    sql += ' ORDER BY a.created_at DESC LIMIT 200';
    const rows = await query(sql, params);
    res.json(rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      userName: r.userName || undefined,
      action: r.action,
      detail: r.detail,
      createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : '',
    })));
  }));

  /* ---------------- Team ---------------- */

  app.get('/organizer/team', loadSession, requireModule('users', 'view'), wrap(async (req, res) => {
    const rows = await query(
      `SELECT u.id, u.email, u.display_name AS displayName, u.is_root AS isRoot, u.role, u.last_login_at AS lastLogin
       FROM organizer_users u WHERE u.org_id = ?`,
      [req.user.orgId]
    );
    const out = [];
    for (const r of rows) {
      const perms = await getPermissions(r.id);
      out.push({
        id: r.id,
        email: r.email,
        displayName: r.displayName || r.email.split('@')[0],
        isRoot: Number(r.isRoot) === 1,
        role: r.role,
        lastLogin: r.lastLogin ? new Date(r.lastLogin).toISOString() : null,
        permissions: perms,
      });
    }
    res.json(out);
  }));

  app.post('/organizer/team', loadSession, requireModule('users', 'edit'), wrap(async (req, res) => {
    if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can add team members.' });
    const { email, password, displayName, permissions } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
    if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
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
    const granted = {};
    for (const m of ORG_MODULES) {
      const lvl = perms[m] === 'edit' || perms[m] === 'view' ? perms[m] : 'none';
      if (lvl !== 'none') granted[m] = lvl;
      await query(
        `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE level = VALUES(level)`,
        [id, m, lvl]
      );
    }
    await audit(req.user.orgId, req.user.id, 'team_user_create', {
      id, email: String(email).trim().toLowerCase(), name: displayName || undefined, permissions: granted,
    });
    res.status(201).json({ id });
  }));

  app.patch('/organizer/team/:userId', loadSession, requireModule('users', 'edit'), wrap(async (req, res) => {
    if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can update permissions.' });
    const { permissions } = req.body || {};
    if (!permissions || typeof permissions !== 'object') return res.status(400).json({ message: 'permissions object required' });
    const [member] = await query('SELECT id, is_root, email FROM organizer_users WHERE id = ? AND org_id = ?', [
      req.params.userId, req.user.orgId,
    ]);
    if (!member || Number(member.is_root) === 1) return res.status(400).json({ message: 'Invalid user' });
    const before = await getPermissions(member.id);
    const changed = {};
    for (const m of ORG_MODULES) {
      const lvl = permissions[m] === 'edit' || permissions[m] === 'view' ? permissions[m] : 'none';
      if ((before[m] || 'none') !== lvl) changed[m] = `${before[m] || 'none'} → ${lvl}`;
      await query(
        `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE level = VALUES(level)`,
        [member.id, m, lvl]
      );
    }
    await audit(req.user.orgId, req.user.id, 'permission_update', { userId: member.id, email: member.email, changed });
    res.json({ ok: true });
  }));

  app.delete('/organizer/team/:userId', loadSession, requireModule('users', 'edit'), wrap(async (req, res) => {
    if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can remove team members.' });
    const [member] = await query('SELECT id, is_root, email FROM organizer_users WHERE id = ? AND org_id = ?', [
      req.params.userId, req.user.orgId,
    ]);
    if (!member) return res.status(404).json({ message: 'User not found' });
    if (Number(member.is_root) === 1) return res.status(400).json({ message: 'Cannot remove the organization owner' });
    await query('DELETE FROM organizer_users WHERE id = ?', [member.id]); // cascades sessions + permissions
    await audit(req.user.orgId, req.user.id, 'team_user_delete', { id: member.id, email: member.email });
    res.json({ ok: true });
  }));

  /* ---------------- Settings ---------------- */

  function parseNotify(json) {
    const defaults = { emailOrders: true, smsOrders: false, emailMarketing: false };
    if (!json) return defaults;
    try {
      return { ...defaults, ...JSON.parse(json) };
    } catch {
      return defaults;
    }
  }

  app.get('/organizer/settings', loadSession, requireModule('settings', 'view'), wrap(async (req, res) => {
    const [org] = await query(
      'SELECT name, phone, website, description, city, address, socials_json, notify_json, logo_url, public_organizer_id, created_at FROM organizer_orgs WHERE id = ?',
      [req.user.orgId]
    );
    const [user] = await query('SELECT email, display_name, two_factor_enabled, two_factor_method, two_factor_email, two_factor_backup_codes, password_changed_at FROM organizer_users WHERE id = ?', [req.user.id]);
    res.json({
      organizationName: org?.name || '',
      displayName: user?.display_name || req.user.displayName || '',
      email: user?.email || req.user.email,
      phone: org?.phone || '',
      website: org?.website || '',
      description: org?.description || '',
      city: org?.city || '',
      address: org?.address || '',
      logoUrl: org?.logo_url ? absolutizeImage(org.logo_url) : null,
      socials: parseSocials(org?.socials_json),
      publicProfileUrl: publicProfileUrl(org?.public_organizer_id),
      memberSince: org?.created_at ? new Date(org.created_at).toISOString() : null,
      notifications: parseNotify(org?.notify_json),
      security: twoFactorState(user),
    });
  }));

  app.put('/organizer/settings', loadSession, requireModule('settings', 'edit'), wrap(async (req, res) => {
    const { organizationName, phone, website, description, city, address, socials } = req.body || {};
    const [org] = await query(
      'SELECT id, name, phone, website, description, city, address, socials_json, public_organizer_id FROM organizer_orgs WHERE id = ?',
      [req.user.orgId]
    );
    if (!org) return res.status(404).json({ message: 'Organization not found' });

    let newName = org.name;
    if (organizationName != null && String(organizationName).trim() && String(organizationName).trim() !== org.name) {
      if (!req.user.isRoot) return res.status(403).json({ message: 'Only the organization owner can rename the organization.' });
      newName = String(organizationName).trim().slice(0, 255);
    }
    // Field-level partial update: only overwrite a column when its key is present in the body.
    const nextPhone = phone !== undefined ? (phone != null ? String(phone).slice(0, 50) : null) : org.phone;
    const nextWebsite = website !== undefined ? (website != null ? String(website).slice(0, 255) : null) : org.website;
    const nextDesc = description !== undefined ? (description != null ? String(description).slice(0, 2000) : null) : org.description;
    const nextCity = city !== undefined ? (city != null ? String(city).slice(0, 255) : null) : org.city;
    const nextAddress = address !== undefined ? (address != null ? String(address).slice(0, 500) : null) : org.address;
    const nextSocials =
      socials !== undefined
        ? JSON.stringify({ ...parseSocials(org.socials_json), ...sanitizeSocials(socials) })
        : org.socials_json;
    await query(
      'UPDATE organizer_orgs SET name = ?, phone = ?, website = ?, description = ?, city = ?, address = ?, socials_json = ? WHERE id = ?',
      [newName, nextPhone, nextWebsite, nextDesc, nextCity, nextAddress, nextSocials, req.user.orgId]
    );

    let pubId = org.public_organizer_id;
    if (newName !== org.name) {
      // Propagate the rename to the public site: organizers row + the name string on our published events.
      pubId = await ensurePublicOrganizer(req.user.orgId);
      await query(
        'UPDATE events e JOIN organizer_events oe ON oe.id = e.id AND oe.org_id = ? SET e.organizer = ?',
        [req.user.orgId, newName]
      );
    }
    // Keep the public organizer page in sync — only when one already exists (don't auto-publish).
    if (pubId) {
      await query('UPDATE organizers SET bio = ?, city = ? WHERE id = ?', [nextDesc || null, nextCity || null, pubId]);
    }
    const changed = [];
    if (newName !== org.name) changed.push('name');
    if (phone !== undefined && String(nextPhone ?? '') !== String(org.phone ?? '')) changed.push('phone');
    if (website !== undefined && String(nextWebsite ?? '') !== String(org.website ?? '')) changed.push('website');
    if (description !== undefined && String(nextDesc ?? '') !== String(org.description ?? '')) changed.push('description');
    if (city !== undefined && String(nextCity ?? '') !== String(org.city ?? '')) changed.push('city');
    if (address !== undefined && String(nextAddress ?? '') !== String(org.address ?? '')) changed.push('address');
    if (socials !== undefined && nextSocials !== org.socials_json) changed.push('socials');
    await audit(req.user.orgId, req.user.id, 'settings_update', {
      organizationName: newName,
      from: newName !== org.name ? org.name : undefined,
      changed,
    });
    res.json({ ok: true });
  }));

  app.put('/organizer/settings/notifications', loadSession, requireModule('settings', 'edit'), wrap(async (req, res) => {
    const { emailOrders, smsOrders, emailMarketing } = req.body || {};
    const notify = {
      emailOrders: Boolean(emailOrders),
      smsOrders: Boolean(smsOrders),
      emailMarketing: Boolean(emailMarketing),
    };
    await query('UPDATE organizer_orgs SET notify_json = ? WHERE id = ?', [JSON.stringify(notify), req.user.orgId]);
    await audit(req.user.orgId, req.user.id, 'notifications_update', notify);
    res.json({ ok: true });
  }));

  app.post('/organizer/settings/password', loadSession, wrap(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password are required' });
    if (String(newPassword).length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
    const [user] = await query('SELECT id, password_hash FROM organizer_users WHERE id = ?', [req.user.id]);
    const match = await bcrypt.compare(String(currentPassword), user.password_hash);
    if (!match) return res.status(401).json({ message: 'Current password is incorrect' });
    const hash = await bcrypt.hash(String(newPassword), 10);
    await query('UPDATE organizer_users SET password_hash = ?, password_changed_at = NOW() WHERE id = ?', [hash, req.user.id]);
    // Security: a password change invalidates every OTHER session (keep the one that made the
    // change) — a stolen/old session can't outlive the credential it was created with.
    const revoke = await query('DELETE FROM organizer_sessions WHERE organizer_user_id = ? AND token <> ?', [req.user.id, req.sessionToken]);
    await audit(req.user.orgId, req.user.id, 'password_change', { sessionsRevoked: revoke?.affectedRows ?? 0 });
    res.json({ ok: true });
  }));

  /* ---------------- Two-factor enrollment ----------------
   * Enabling 2FA is a verified two-step flow — you can't flip it on without
   * proving you hold the second factor:
   *   1. POST /organizer/2fa/enroll/start  → pick a method, get a secret/code
   *   2. POST /organizer/2fa/enroll/verify → submit a code; only then is it on
   * Disabling needs no code (the session already proves identity). */

  app.post('/organizer/2fa/enroll/start', loadSession, wrap(async (req, res) => {
    await sweep2faChallenges();
    const method = req.body?.method === 'email' ? 'email' : 'totp';
    // One pending enrollment at a time — restarting replaces any prior attempt.
    await query("DELETE FROM organizer_2fa_challenges WHERE organizer_user_id = ? AND purpose = 'enroll'", [req.user.id]);
    const challengeId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + TWO_FA_ENROLL_TTL_MIN * 60_000);

    if (method === 'totp') {
      const secret = generateBase32Secret();
      await query(
        'INSERT INTO organizer_2fa_challenges (id, organizer_user_id, purpose, method, secret, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [challengeId, req.user.id, 'enroll', 'totp', secret, expiresAt]
      );
      return res.json({
        challengeId,
        method: 'totp',
        secret,
        otpauthUri: otpauthUri({ secret, label: req.user.email || 'organizer', issuer: TWO_FA_ISSUER }),
        expiresInSeconds: TWO_FA_ENROLL_TTL_MIN * 60,
      });
    }

    const dest = String(req.body?.email || req.user.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(dest)) return res.status(400).json({ message: 'Enter a valid email address.' });
    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, 10);
    await query(
      'INSERT INTO organizer_2fa_challenges (id, organizer_user_id, purpose, method, email, code_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [challengeId, req.user.id, 'enroll', 'email', dest, codeHash, expiresAt]
    );
    const { delivered } = await deliverOtpEmail(dest, code, TWO_FA_ENROLL_TTL_MIN);
    res.json({
      challengeId,
      method: 'email',
      email: dest,
      emailHint: maskEmail(dest),
      delivered,
      devCode: delivered ? undefined : code,
      expiresInSeconds: TWO_FA_ENROLL_TTL_MIN * 60,
    });
  }));

  app.post('/organizer/2fa/enroll/resend', loadSession, wrap(async (req, res) => {
    const [ch] = await query(
      "SELECT * FROM organizer_2fa_challenges WHERE id = ? AND organizer_user_id = ? AND purpose = 'enroll' AND method = 'email'",
      [String(req.body?.challengeId || ''), req.user.id]
    );
    if (!ch) return res.status(400).json({ message: 'Start setup again — this request expired.' });
    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + TWO_FA_ENROLL_TTL_MIN * 60_000);
    await query('UPDATE organizer_2fa_challenges SET code_hash = ?, attempts = 0, expires_at = ? WHERE id = ?', [codeHash, expiresAt, ch.id]);
    const { delivered } = await deliverOtpEmail(ch.email, code, TWO_FA_ENROLL_TTL_MIN);
    res.json({ ok: true, delivered, devCode: delivered ? undefined : code });
  }));

  app.post('/organizer/2fa/enroll/verify', loadSession, wrap(async (req, res) => {
    const tok = String(req.body?.code ?? '').trim();
    const [ch] = await query(
      "SELECT * FROM organizer_2fa_challenges WHERE id = ? AND organizer_user_id = ? AND purpose = 'enroll'",
      [String(req.body?.challengeId || ''), req.user.id]
    );
    if (!ch) return res.status(400).json({ message: 'Start setup again — this request expired.' });
    if (new Date(ch.expires_at).getTime() < Date.now()) {
      await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
      return res.status(400).json({ message: 'This code expired. Start setup again.' });
    }
    if (ch.attempts >= TWO_FA_MAX_ATTEMPTS) {
      await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
      return res.status(429).json({ message: 'Too many attempts. Start setup again.' });
    }
    const ok =
      ch.method === 'totp'
        ? verifyTotp(ch.secret, tok)
        : /^\d{6}$/.test(tok) && (await bcrypt.compare(tok, ch.code_hash || ''));
    if (!ok) {
      await query('UPDATE organizer_2fa_challenges SET attempts = attempts + 1 WHERE id = ?', [ch.id]);
      return res.status(400).json({ message: 'That code is not right. Try again.' });
    }
    if (ch.method === 'totp') {
      await query(
        'UPDATE organizer_users SET two_factor_enabled = 1, two_factor_method = ?, two_factor_secret = ?, two_factor_email = NULL WHERE id = ?',
        ['totp', ch.secret, req.user.id]
      );
    } else {
      await query(
        'UPDATE organizer_users SET two_factor_enabled = 1, two_factor_method = ?, two_factor_secret = NULL, two_factor_email = ? WHERE id = ?',
        ['email', ch.email, req.user.id]
      );
    }
    await query('DELETE FROM organizer_2fa_challenges WHERE id = ?', [ch.id]);
    // Issue a fresh set of one-time recovery codes — shown to the user exactly once here.
    const backupCodes = generateBackupCodes();
    await query('UPDATE organizer_users SET two_factor_backup_codes = ? WHERE id = ?', [
      JSON.stringify(await hashBackupCodes(backupCodes)), req.user.id,
    ]);
    await audit(req.user.orgId, req.user.id, '2fa_enabled', {
      method: ch.method, email: ch.method === 'email' ? ch.email : undefined, backupCodesIssued: backupCodes.length,
    });
    res.json({
      ok: true,
      twoFactorEnabled: true,
      twoFactorMethod: ch.method,
      twoFactorEmail: ch.method === 'email' ? maskEmail(ch.email) : null,
      backupCodes,
      backupCodesRemaining: backupCodes.length,
    });
  }));

  // Disable 2FA — the session already proves identity, so no code is required.
  // Kept at the legacy path so any older client calling it still works.
  app.post('/organizer/settings/2fa', loadSession, wrap(async (req, res) => {
    if (req.body?.enabled) return res.status(400).json({ message: 'Two-factor must be turned on through setup.' });
    await query(
      'UPDATE organizer_users SET two_factor_enabled = 0, two_factor_method = NULL, two_factor_secret = NULL, two_factor_email = NULL, two_factor_backup_codes = NULL WHERE id = ?',
      [req.user.id]
    );
    await query("DELETE FROM organizer_2fa_challenges WHERE organizer_user_id = ?", [req.user.id]);
    await audit(req.user.orgId, req.user.id, '2fa_disabled', {});
    res.json({ ok: true, twoFactorEnabled: false });
  }));

  /** Regenerate recovery codes — invalidates the old set and returns a fresh one (shown once). */
  app.post('/organizer/2fa/backup-codes/regenerate', loadSession, wrap(async (req, res) => {
    const [user] = await query('SELECT two_factor_enabled FROM organizer_users WHERE id = ?', [req.user.id]);
    if (Number(user?.two_factor_enabled) !== 1) {
      return res.status(400).json({ message: 'Turn on two-factor authentication first.' });
    }
    const codes = generateBackupCodes();
    await query('UPDATE organizer_users SET two_factor_backup_codes = ? WHERE id = ?', [
      JSON.stringify(await hashBackupCodes(codes)), req.user.id,
    ]);
    await audit(req.user.orgId, req.user.id, 'backup_codes_regenerate', { count: codes.length });
    res.json({ ok: true, codes, backupCodesRemaining: codes.length });
  }));

  /* ---------------- Account (personal) ----------------
   * These are gated by loadSession only (not the `settings` module) so every signed-in
   * organizer can always manage their own profile, security and sessions regardless of
   * their module permissions. The profile picture lives on the org (one organizer = one
   * brand) and propagates to the public organizer page when one exists. */

  app.get('/organizer/account', loadSession, wrap(async (req, res) => {
    const [org] = await query('SELECT name, logo_url, public_organizer_id, created_at FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
    const [user] = await query('SELECT email, display_name, role, two_factor_enabled, two_factor_method, two_factor_email, two_factor_backup_codes, password_changed_at FROM organizer_users WHERE id = ?', [req.user.id]);
    res.json({
      displayName: user?.display_name || req.user.displayName || '',
      email: user?.email || req.user.email,
      role: user?.role || req.user.role,
      isRoot: req.user.isRoot,
      organizationName: org?.name || '',
      logoUrl: org?.logo_url ? absolutizeImage(org.logo_url) : null,
      publicProfileUrl: publicProfileUrl(org?.public_organizer_id),
      memberSince: org?.created_at ? new Date(org.created_at).toISOString() : null,
      security: twoFactorState(user),
    });
  }));

  app.put('/organizer/account', loadSession, wrap(async (req, res) => {
    const { displayName } = req.body || {};
    if (displayName == null || !String(displayName).trim()) return res.status(400).json({ message: 'Display name is required' });
    const name = String(displayName).trim().slice(0, 255);
    await query('UPDATE organizer_users SET display_name = ? WHERE id = ?', [name, req.user.id]);
    await audit(req.user.orgId, req.user.id, 'account_update', { displayName: name });
    res.json({ ok: true, displayName: name });
  }));

  app.post('/organizer/account/logo', uploadLimiter, loadSession, wrap(async (req, res) => {
    let saved;
    try {
      saved = await saveUploadedImage(req.body?.filename, req.body?.dataBase64);
    } catch (e) {
      return res.status(e.status || 400).json({ message: e.message });
    }
    await query('UPDATE organizer_orgs SET logo_url = ? WHERE id = ?', [saved.path, req.user.orgId]);
    const absolute = absolutizeImage(saved.path);
    const [org] = await query('SELECT public_organizer_id FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
    if (org?.public_organizer_id) {
      await query('UPDATE organizers SET logo_url = ? WHERE id = ?', [absolute, org.public_organizer_id]);
    }
    await audit(req.user.orgId, req.user.id, 'logo_update', { name: saved.name });
    res.status(201).json({ url: absolute });
  }));

  app.delete('/organizer/account/logo', loadSession, wrap(async (req, res) => {
    await query('UPDATE organizer_orgs SET logo_url = NULL WHERE id = ?', [req.user.orgId]);
    const [org] = await query('SELECT public_organizer_id FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
    if (org?.public_organizer_id) {
      await query('UPDATE organizers SET logo_url = ? WHERE id = ?', [DEFAULT_ORGANIZER_LOGO, org.public_organizer_id]);
    }
    await audit(req.user.orgId, req.user.id, 'logo_remove', {});
    res.json({ ok: true });
  }));

  app.post('/organizer/account/email', authLimiter, loadSession, wrap(async (req, res) => {
    const { currentPassword, newEmail } = req.body || {};
    if (!currentPassword || !newEmail) return res.status(400).json({ message: 'Current password and new email are required' });
    const email = String(newEmail).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
    const [user] = await query('SELECT id, email, password_hash FROM organizer_users WHERE id = ?', [req.user.id]);
    const match = await bcrypt.compare(String(currentPassword), user.password_hash);
    if (!match) return res.status(401).json({ message: 'Password is incorrect' });
    if (email !== user.email) {
      const [taken] = await query('SELECT id FROM organizer_users WHERE email = ? AND id <> ?', [email, req.user.id]);
      if (taken) return res.status(409).json({ message: 'That email is already in use' });
    }
    await query('UPDATE organizer_users SET email = ? WHERE id = ?', [email, req.user.id]);
    // Keep the email-2FA destination in sync, but only when it mirrored the old account email —
    // a deliberately different 2FA address (set during enrollment) is left untouched so codes
    // never silently start going to the wrong inbox.
    let twoFactorRebound = false;
    if (user.email && email !== user.email) {
      const r = await query(
        "UPDATE organizer_users SET two_factor_email = ? WHERE id = ? AND two_factor_method = 'email' AND two_factor_email = ?",
        [email, req.user.id, user.email]
      );
      twoFactorRebound = (r?.affectedRows ?? 0) > 0;
    }
    await audit(req.user.orgId, req.user.id, 'email_change', { from: user.email, to: email, twoFactorRebound });
    res.json({ ok: true, email });
  }));

  app.get('/organizer/account/sessions', loadSession, wrap(async (req, res) => {
    const rows = await query('SELECT * FROM organizer_sessions WHERE organizer_user_id = ?', [req.user.id]);
    const list = rows.map((r) => ({
      id: sessionPublicId(r.token),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
      current: r.token === req.sessionToken,
    }));
    list.sort((a, b) =>
      a.current === b.current ? String(b.expiresAt || '').localeCompare(String(a.expiresAt || '')) : a.current ? -1 : 1
    );
    res.json(list);
  }));

  app.delete('/organizer/account/sessions/:id', loadSession, wrap(async (req, res) => {
    const rows = await query('SELECT token FROM organizer_sessions WHERE organizer_user_id = ?', [req.user.id]);
    const match = rows.find((r) => sessionPublicId(r.token) === req.params.id);
    if (!match) return res.status(404).json({ message: 'Session not found' });
    await query('DELETE FROM organizer_sessions WHERE token = ?', [match.token]);
    await audit(req.user.orgId, req.user.id, 'session_revoke', { current: match.token === req.sessionToken });
    res.json({ ok: true });
  }));

  app.post('/organizer/account/sessions/revoke-others', loadSession, wrap(async (req, res) => {
    const result = await query('DELETE FROM organizer_sessions WHERE organizer_user_id = ? AND token <> ?', [req.user.id, req.sessionToken]);
    const revoked = result?.affectedRows ?? 0;
    await audit(req.user.orgId, req.user.id, 'sessions_revoke_others', { revoked });
    res.json({ ok: true, revoked });
  }));

  app.get('/organizer/account/export', loadSession, wrap(async (req, res) => {
    const exportedAt = new Date().toISOString();
    // Exporting the full org/personal dataset is a sensitive action — record who pulled it.
    await audit(req.user.orgId, req.user.id, 'account_export', { scope: req.user.isRoot ? 'organization' : 'user' });
    if (req.user.isRoot) {
      const [org] = await query(
        'SELECT id, name, phone, website, description, city, address, socials_json, notify_json, logo_url, public_organizer_id, created_at FROM organizer_orgs WHERE id = ?',
        [req.user.orgId]
      );
      const team = await query(
        'SELECT id, email, display_name, role, is_root, last_login_at, created_at FROM organizer_users WHERE org_id = ?',
        [req.user.orgId]
      );
      const venues = await query(
        'SELECT id, name, address, city, lat, lng FROM organizer_venues WHERE org_id = ? ORDER BY name ASC',
        [req.user.orgId]
      );
      const eventRows = await query('SELECT * FROM organizer_events WHERE org_id = ?', [req.user.orgId]);
      const orders = await getOrgOrders(req.user.orgId, null);
      const installmentRows = await query(
        `SELECT ip.*, oe.title AS event_title FROM organizer_installment_plans ip
         LEFT JOIN organizer_events oe ON oe.id = ip.event_id
         WHERE ip.org_id = ? ORDER BY ip.created_at DESC LIMIT 500`,
        [req.user.orgId]
      );
      const auditRows = await query(
        'SELECT id, user_id, action, detail, created_at FROM organizer_audit WHERE org_id = ? ORDER BY id DESC LIMIT 500',
        [req.user.orgId]
      );
      res.json({
        exportedAt,
        organization: org
          ? {
              id: org.id,
              name: org.name,
              phone: org.phone,
              website: org.website,
              description: org.description,
              city: org.city,
              address: org.address,
              socials: parseSocials(org.socials_json),
              logoUrl: org.logo_url ? absolutizeImage(org.logo_url) : null,
              publicProfileUrl: publicProfileUrl(org.public_organizer_id),
              memberSince: org.created_at ? new Date(org.created_at).toISOString() : null,
            }
          : null,
        notifications: parseNotify(org?.notify_json),
        team,
        venues,
        events: eventRows.map((r) => mapEventRow(r)),
        orders: orders.map(({ createdAt, ...o }) => o),
        installmentPlans: installmentRows.map((r) => mapInstallmentPlan(r)),
        audit: auditRows,
      });
    } else {
      const [user] = await query(
        'SELECT id, email, display_name, role, last_login_at, created_at FROM organizer_users WHERE id = ?',
        [req.user.id]
      );
      const [org] = await query('SELECT notify_json FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
      const venues = await query(
        'SELECT id, name, address, city, lat, lng FROM organizer_venues WHERE org_id = ? ORDER BY name ASC',
        [req.user.orgId]
      );
      const auditRows = await query(
        'SELECT id, action, detail, created_at FROM organizer_audit WHERE org_id = ? AND user_id = ? ORDER BY id DESC LIMIT 500',
        [req.user.orgId, req.user.id]
      );
      res.json({ exportedAt, profile: user || null, notifications: parseNotify(org?.notify_json), venues, audit: auditRows });
    }
  }));

  app.delete('/organizer/account', loadSession, wrap(async (req, res) => {
    // Permanent deletion is root-only. No team member can delete the account, and no
    // permission level grants it — only the owner (is_root) passes this gate.
    if (!req.user.isRoot) {
      return res.status(403).json({ code: 'ROOT_ONLY', message: 'Only the organization owner can permanently delete the account.' });
    }
    const confirm = String(req.body?.confirmName || '').trim();
    const [org] = await query('SELECT id, name, public_organizer_id FROM organizer_orgs WHERE id = ?', [req.user.orgId]);
    if (!org) return res.status(404).json({ message: 'Organization not found' });
    if (confirm.toLowerCase() !== String(org.name).trim().toLowerCase()) {
      return res.status(400).json({ message: 'Type the organization name exactly to confirm.' });
    }
    // Audit before the rows disappear (organizer_audit has no FK, so the trail survives).
    await audit(req.user.orgId, req.user.id, 'account_delete', { scope: 'organization', org: org.name });
    await query('DELETE e FROM events e JOIN organizer_events oe ON oe.id = e.id WHERE oe.org_id = ?', [req.user.orgId]);
    if (org.public_organizer_id) await query('DELETE FROM organizers WHERE id = ?', [org.public_organizer_id]);
    await query('DELETE FROM organizer_users WHERE org_id = ?', [req.user.orgId]); // cascades sessions + permissions
    await query('DELETE FROM organizer_orgs WHERE id = ?', [req.user.orgId]); // cascades panel-owned tables
    return res.json({ ok: true, scope: 'organization' });
  }));
}
