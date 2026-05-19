import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
<<<<<<< HEAD
import { query } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';
import { registerOrganizerRoutes } from './organizerRoutes.js';
=======
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as jose from 'jose';
import { query } from './db.js';
import {
  corsMiddleware,
  helmetMiddleware,
  authCredentialsLimiter,
  oauthFlowLimiter,
  getAllowedOrigins,
} from './security-middleware.js';
>>>>>>> may18-v1-migrateV4

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

/** Behind reverse proxy (ALB, nginx): set TRUST_PROXY=1 so req.ip + rate limits use client IP. */
if (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

const authCredLimiter = authCredentialsLimiter();
const oauthLim = oauthFlowLimiter();

app.use(helmetMiddleware());
app.use(corsMiddleware());

/** Base URL of this API as seen by browsers (OAuth redirect_uri must match Google / Apple console). */
const API_PUBLIC_URL = (process.env.API_PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
/** Where to send users after OAuth (SPA origin), e.g. http://localhost:8080 */
const WEB_APP_ORIGIN = (process.env.WEB_APP_ORIGIN || 'http://localhost:8080').replace(/\/$/, '');

const APPLE_JWKS = jose.createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// If a browser hits an API path directly (Accept: text/html), redirect to the SPA so they see the app, not raw JSON
const apiPathsToSpa = { '/artists': '/artists', '/events': '/events', '/organizers': '/organizers' };
app.get(['/artists', '/events', '/organizers'], (req, res, next) => {
  const accept = req.get('Accept') || '';
  if (accept.includes('text/html')) {
    const pathTo = apiPathsToSpa[req.path] || '/';
    return res.redirect(302, pathTo);
  }
  next();
});

<<<<<<< HEAD
registerOrganizerRoutes(app);
=======
/** Organizer /vendor session length (login, signup, OAuth). */
const SESSION_MINUTES = Number(process.env.ORGANIZER_SESSION_MINUTES) || 10;

function createSession(userId) {
  const token = `org_${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000);
  return { token, expiresAt };
}

async function grantOrganizerSession(userId) {
  const { token, expiresAt } = createSession(userId);
  await query(
    'INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)',
    [token, userId, expiresAt]
  );
  return { token, expiresAt };
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    out[k] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function sanitizeReturnTo(s) {
  if (!s || typeof s !== 'string') return '/';
  const t = decodeURIComponent(s.trim()).slice(0, 512);
  if (!t.startsWith('/') || t.startsWith('//')) return '/';
  return t;
}

function setOAuthCsrfCookies(res, state, returnTo) {
  const base = 'Path=/; HttpOnly; SameSite=Lax; Max-Age=600';
  res.append('Set-Cookie', `oauth_csrf=${encodeURIComponent(state)}; ${base}`);
  res.append('Set-Cookie', `oauth_return_to=${encodeURIComponent(returnTo)}; ${base}`);
}

function clearOAuthCsrfCookies(res) {
  const base = 'Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
  res.append('Set-Cookie', `oauth_csrf=; ${base}`);
  res.append('Set-Cookie', `oauth_return_to=; ${base}`);
}

function redirectOAuthSuccess(res, { token, expiresAt, email, returnTo }) {
  clearOAuthCsrfCookies(res);
  const p = new URLSearchParams();
  p.set('organizer_oauth', '1');
  p.set('token', token);
  p.set('expiresAt', expiresAt);
  if (email) p.set('email', email);
  p.set('returnTo', returnTo);
  res.redirect(302, `${WEB_APP_ORIGIN}/vendor/auth#${p.toString()}`);
}

function redirectOAuthError(res, message) {
  clearOAuthCsrfCookies(res);
  const p = new URLSearchParams();
  p.set('organizer_oauth', '1');
  p.set('error', String(message).slice(0, 280));
  res.redirect(302, `${WEB_APP_ORIGIN}/vendor/auth#${p.toString()}`);
}

async function findOrCreateUserFromGoogle({ sub, email, emailVerified }) {
  if (!emailVerified || !email) {
    throw new Error('Google did not return a verified email');
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  let rows = await query('SELECT id, email FROM organizer_users WHERE google_sub = ?', [sub]);
  if (rows?.length) return rows[0];
  rows = await query('SELECT id, email FROM organizer_users WHERE email = ?', [normalizedEmail]);
  if (rows?.length) {
    await query('UPDATE organizer_users SET google_sub = ? WHERE id = ?', [sub, rows[0].id]);
    return rows[0];
  }
  const id = crypto.randomUUID();
  const password_hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  await query(
    `INSERT INTO organizer_users (id, email, password_hash, first_name, last_name, phone_number, country, google_sub, apple_sub)
     VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, NULL)`,
    [id, normalizedEmail, password_hash, sub]
  );
  return { id, email: normalizedEmail };
}

async function findOrCreateUserFromApple({ sub, email }) {
  let rows = await query('SELECT id, email FROM organizer_users WHERE apple_sub = ?', [sub]);
  if (rows?.length) return rows[0];
  let normalizedEmail = email ? String(email).trim().toLowerCase() : null;
  if (!normalizedEmail) {
    normalizedEmail = `apple_${sub.replace(/[^a-zA-Z0-9]/g, '').slice(0, 48)}@appleid.local`;
  }
  rows = await query('SELECT id, email FROM organizer_users WHERE email = ?', [normalizedEmail]);
  if (rows?.length) {
    await query('UPDATE organizer_users SET apple_sub = ? WHERE id = ?', [sub, rows[0].id]);
    return rows[0];
  }
  const id = crypto.randomUUID();
  const password_hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  await query(
    `INSERT INTO organizer_users (id, email, password_hash, first_name, last_name, phone_number, country, google_sub, apple_sub)
     VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, ?)`,
    [id, normalizedEmail, password_hash, sub]
  );
  return { id, email: normalizedEmail };
}

async function signAppleClientSecret() {
  const teamId = process.env.APPLE_TEAM_ID;
  const clientId = process.env.APPLE_CLIENT_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const rawKey = process.env.APPLE_PRIVATE_KEY;
  if (!teamId || !clientId || !keyId || !rawKey) {
    throw new Error('Apple Sign In environment variables are incomplete');
  }
  const privateKey = await jose.importPKCS8(rawKey.replace(/\\n/g, '\n'), 'ES256');
  const now = Math.floor(Date.now() / 1000);
  return new jose.SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(teamId)
    .setSubject(clientId)
    .setAudience('https://appleid.apple.com')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);
}

async function ensureOrganizerNameColumns() {
  for (const sql of [
    'ALTER TABLE organizer_users ADD COLUMN first_name VARCHAR(255) NULL',
    'ALTER TABLE organizer_users ADD COLUMN last_name VARCHAR(255) NULL',
  ]) {
    try {
      await query(sql);
    } catch (err) {
      if (!String(err.message || err).includes('Duplicate column')) {
        console.warn('[schema] organizer name columns:', err.message || err);
      }
    }
  }
}

async function ensureOAuthColumns() {
  const alters = [
    'ALTER TABLE organizer_users ADD COLUMN google_sub VARCHAR(255) NULL',
    'ALTER TABLE organizer_users ADD COLUMN apple_sub VARCHAR(255) NULL',
  ];
  for (const sql of alters) {
    try {
      await query(sql);
    } catch (err) {
      if (!String(err.message || err).includes('Duplicate column')) {
        console.warn('[oauth] schema:', err.message || err);
      }
    }
  }
  for (const sql of [
    'CREATE UNIQUE INDEX organizer_users_google_sub_uq ON organizer_users (google_sub)',
    'CREATE UNIQUE INDEX organizer_users_apple_sub_uq ON organizer_users (apple_sub)',
  ]) {
    try {
      await query(sql);
    } catch (_) {
      /* index may already exist */
    }
  }
}

// Buyer tables: created on startup so /auth/buyer/* works without running seed.
async function ensureBuyerTables() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS buyer_users (
       id VARCHAR(36) PRIMARY KEY,
       email VARCHAR(255) NOT NULL UNIQUE,
       password_hash VARCHAR(255) NOT NULL,
       first_name VARCHAR(255) NULL,
       last_name VARCHAR(255) NULL,
       phone VARCHAR(50) NULL,
       phone_country VARCHAR(8) NULL,
       google_sub VARCHAR(255) NULL,
       apple_sub VARCHAR(255) NULL,
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       UNIQUE KEY uq_buyer_google_sub (google_sub),
       UNIQUE KEY uq_buyer_apple_sub (apple_sub)
     )`,
    `CREATE TABLE IF NOT EXISTS buyer_sessions (
       token VARCHAR(64) PRIMARY KEY,
       buyer_user_id VARCHAR(36) NOT NULL,
       expires_at DATETIME NOT NULL,
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       FOREIGN KEY (buyer_user_id) REFERENCES buyer_users(id) ON DELETE CASCADE
     )`,
  ];
  for (const sql of statements) {
    try {
      await query(sql);
    } catch (err) {
      console.warn('[buyer] schema:', err.message || err);
    }
  }
}

/** Buyer session length. Falls back to organizer minutes when not set. */
const BUYER_SESSION_MINUTES = Number(process.env.BUYER_SESSION_MINUTES) || SESSION_MINUTES;

function createBuyerSession(userId) {
  const token = `buy_${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + BUYER_SESSION_MINUTES * 60 * 1000);
  return { token, expiresAt };
}

// POST /auth/signup — create organizer account in DB and start a timed session (see SESSION_MINUTES)
app.post('/auth/signup', authCredLimiter, async (req, res) => {
  try {
    const { email, password, phoneNumber, country, firstName, lastName } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const given = String(firstName || '').trim();
    const family = String(lastName || '').trim();
    if (!given || !family) {
      return res.status(400).json({ message: 'First name and last name are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const id = crypto.randomUUID();
    const password_hash = await bcrypt.hash(String(password), 10);
    await query(
      `INSERT INTO organizer_users (id, email, password_hash, first_name, last_name, phone_number, country)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, String(email).trim().toLowerCase(), password_hash, given, family, phoneNumber || null, country || null]
    );
    const { token, expiresAt } = createSession(id);
    await query(
      'INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, id, expiresAt]
    );
    res.status(201).json({
      token,
      email: String(email).trim().toLowerCase(),
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate')) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('POST /auth/signup error:', err);
    res.status(500).json({ message: err.message || 'Signup failed' });
  }
});

// POST /auth/login — only succeed if user exists; start a timed session (see SESSION_MINUTES)
app.post('/auth/login', authCredLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const rows = await query(
      'SELECT id, email, password_hash FROM organizer_users WHERE email = ?',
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
    const { token, expiresAt } = createSession(user.id);
    await query(
      'INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, user.id, expiresAt]
    );
    res.json({
      token,
      email: user.email,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error('POST /auth/login error:', err);
    res.status(500).json({ message: err.message || 'Login failed' });
  }
});

// POST /auth/buyer/signup — create buyer account in DB and start a timed buyer session
app.post('/auth/buyer/signup', authCredLimiter, async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone, phoneCountry } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const given = String(firstName || '').trim();
    const family = String(lastName || '').trim();
    if (!given || !family) {
      return res.status(400).json({ message: 'First name and last name are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const id = crypto.randomUUID();
    const password_hash = await bcrypt.hash(String(password), 10);
    await query(
      `INSERT INTO buyer_users (id, email, password_hash, first_name, last_name, phone, phone_country)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, String(email).trim().toLowerCase(), password_hash, given, family, phone || null, phoneCountry || null]
    );
    const { token, expiresAt } = createBuyerSession(id);
    await query(
      'INSERT INTO buyer_sessions (token, buyer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, id, expiresAt]
    );
    res.status(201).json({
      token,
      email: String(email).trim().toLowerCase(),
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate')) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('POST /auth/buyer/signup error:', err);
    res.status(500).json({ message: err.message || 'Signup failed' });
  }
});

// POST /auth/buyer/login — only succeed if buyer exists; start a timed buyer session
app.post('/auth/buyer/login', authCredLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const rows = await query(
      'SELECT id, email, password_hash FROM buyer_users WHERE email = ?',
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
    const { token, expiresAt } = createBuyerSession(user.id);
    await query(
      'INSERT INTO buyer_sessions (token, buyer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, user.id, expiresAt]
    );
    res.json({
      token,
      email: user.email,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error('POST /auth/buyer/login error:', err);
    res.status(500).json({ message: err.message || 'Login failed' });
  }
});

// --- OAuth: Google & Apple (organizer /vendor/auth) ---
// Google Cloud: OAuth client type "Web", authorized redirect URI = `${API_PUBLIC_URL}/auth/google/callback`
// Apple: Services ID, Sign in with Apple, redirect URL = `${API_PUBLIC_URL}/auth/apple/callback`, key .p8 for client secret JWT

app.get('/auth/google/start', oauthLim, (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return res
      .status(503)
      .type('html')
      .send(
        '<p>Google sign-in is not configured.</p><p>Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> on the API server, and add this redirect URI in Google Cloud Console: <code>' +
          API_PUBLIC_URL +
          '/auth/google/callback</code></p>'
      );
  }
  const returnTo = sanitizeReturnTo(req.query.returnTo || '/');
  const state = crypto.randomBytes(24).toString('hex');
  setOAuthCsrfCookies(res, state, returnTo);
  const redirectUri = `${API_PUBLIC_URL}/auth/google/callback`;
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('access_type', 'online');
  url.searchParams.set('prompt', 'select_account');
  res.redirect(302, url.toString());
});

app.get('/auth/google/callback', oauthLim, async (req, res) => {
  try {
    const { code, state: qState, error, error_description: errDesc } = req.query;
    const cookies = parseCookies(req);
    if (error) {
      return redirectOAuthError(res, errDesc || error || 'Google authorization failed');
    }
    if (!code || !qState || qState !== cookies.oauth_csrf) {
      return redirectOAuthError(res, 'Invalid or expired sign-in session. Please try again.');
    }
    const returnTo = sanitizeReturnTo(cookies.oauth_return_to || '/');
    const redirectUri = `${API_PUBLIC_URL}/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      const t = await tokenRes.text();
      console.error('Google token exchange:', t);
      return redirectOAuthError(res, 'Could not complete Google sign-in');
    }
    const tokens = await tokenRes.json();
    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userRes.ok) {
      return redirectOAuthError(res, 'Could not load Google profile');
    }
    const profile = await userRes.json();
    const user = await findOrCreateUserFromGoogle({
      sub: profile.sub,
      email: profile.email,
      emailVerified: !!profile.email_verified,
    });
    const { token, expiresAt } = await grantOrganizerSession(user.id);
    redirectOAuthSuccess(res, {
      token,
      expiresAt: expiresAt.toISOString(),
      email: user.email,
      returnTo,
    });
  } catch (err) {
    console.error('GET /auth/google/callback', err);
    redirectOAuthError(res, err.message || 'Google sign-in failed');
  }
});

app.get('/auth/apple/start', oauthLim, (req, res) => {
  const { APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY } = process.env;
  if (!APPLE_CLIENT_ID || !APPLE_TEAM_ID || !APPLE_KEY_ID || !APPLE_PRIVATE_KEY) {
    return res
      .status(503)
      .type('html')
      .send(
        '<p>Apple sign-in is not configured.</p><p>Set <code>APPLE_CLIENT_ID</code>, <code>APPLE_TEAM_ID</code>, <code>APPLE_KEY_ID</code>, and <code>APPLE_PRIVATE_KEY</code> (PEM, use \\n for newlines in env). Redirect URL in Apple Developer: <code>' +
          API_PUBLIC_URL +
          '/auth/apple/callback</code></p>'
      );
  }
  const returnTo = sanitizeReturnTo(req.query.returnTo || '/');
  const state = crypto.randomBytes(24).toString('hex');
  setOAuthCsrfCookies(res, state, returnTo);
  const redirectUri = `${API_PUBLIC_URL}/auth/apple/callback`;
  const url = new URL('https://appleid.apple.com/auth/authorize');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('response_mode', 'form_post');
  url.searchParams.set('client_id', APPLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'name email');
  url.searchParams.set('state', state);
  res.redirect(302, url.toString());
});

app.post('/auth/apple/callback', oauthLim, async (req, res) => {
  try {
    const body = req.body || {};
    const { code, state: qState, error, user: userField, error_description: errDesc } = body;
    const cookies = parseCookies(req);
    if (error) {
      return redirectOAuthError(res, errDesc || error || 'Apple authorization failed');
    }
    if (!code || !qState || qState !== cookies.oauth_csrf) {
      return redirectOAuthError(res, 'Invalid or expired sign-in session. Please try again.');
    }
    const returnTo = sanitizeReturnTo(cookies.oauth_return_to || '/');
    const redirectUri = `${API_PUBLIC_URL}/auth/apple/callback`;
    const clientSecret = await signAppleClientSecret();
    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.APPLE_CLIENT_ID,
        client_secret: clientSecret,
        code: String(code),
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error('Apple token exchange:', tokenJson);
      return redirectOAuthError(res, 'Could not complete Apple sign-in');
    }
    const idToken = tokenJson.id_token;
    if (!idToken) {
      return redirectOAuthError(res, 'Apple did not return an ID token');
    }
    const { payload } = await jose.jwtVerify(idToken, APPLE_JWKS, {
      issuer: 'https://appleid.apple.com',
      audience: process.env.APPLE_CLIENT_ID,
    });
    const sub = payload.sub;
    let email = typeof payload.email === 'string' ? payload.email : null;
    if (!email && userField) {
      try {
        const u = typeof userField === 'string' ? JSON.parse(userField) : userField;
        email = u?.email || null;
      } catch (_) {
        /* ignore */
      }
    }
    const user = await findOrCreateUserFromApple({ sub, email });
    const { token, expiresAt } = await grantOrganizerSession(user.id);
    redirectOAuthSuccess(res, {
      token,
      expiresAt: expiresAt.toISOString(),
      email: user.email,
      returnTo,
    });
  } catch (err) {
    console.error('POST /auth/apple/callback', err);
    redirectOAuthError(res, err.message || 'Apple sign-in failed');
  }
});

// Dist folder (Tazaker-Elio/dist) when running from server/src
const DIST = path.resolve(__dirname, '../../dist');
>>>>>>> may18-v1-migrateV4

// GET /organizers
app.get('/organizers', async (req, res) => {
  try {
    const rows = await query('SELECT id, name, slug, logo_url, bio, city FROM organizers ORDER BY name ASC');
    res.json(rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, logoUrl: r.logo_url, bio: r.bio, city: r.city })));
  } catch (err) {
    console.error('GET /organizers error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

<<<<<<< HEAD
function parseInstagramHandle(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/instagram\.com\/([^/?]+)/i);
  return m ? m[1] : null;
}

=======
// GET /artists — ordered by priority ASC (lower = earlier; use negative values to pin featured acts first), then name
>>>>>>> may18-v1-migrateV4
app.get('/artists', async (req, res) => {
  try {
    const rows = await query(
      'SELECT id, name, slug, image_url, bio, genre, instagram_url, COALESCE(priority, 0) AS priority FROM artists ORDER BY COALESCE(priority, 0) ASC, name ASC'
    );
    res.json(rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      imageUrl: r.image_url,
      bio: r.bio,
      genre: r.genre || null,
      instagramUrl: r.instagram_url || null,
      instagramHandle: parseInstagramHandle(r.instagram_url),
      priority: r.priority,
    })));
  } catch (err) {
    console.error('GET /artists error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

app.get('/artists/:id', async (req, res) => {
  try {
    const [row] = await query(
      'SELECT id, name, slug, image_url, bio, COALESCE(priority, 0) AS priority, instagram_url FROM artists WHERE id = ?',
      [req.params.id]
    );
    if (!row) return res.status(404).json({ message: 'Artist not found' });
    const instagramUrl = row.instagram_url || null;
    res.json({
      id: row.id,
      name: row.name,
      slug: row.slug,
      imageUrl: row.image_url,
      bio: row.bio,
      priority: row.priority,
      instagramUrl,
      instagramHandle: parseInstagramHandle(instagramUrl),
    });
  } catch (err) {
    console.error('GET /artists/:id error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

app.get('/events', async (req, res) => {
  try {
    const { category, city } = req.query;
    let sql = 'SELECT id, title, description, image, date, venue, city, organizer, category, starting_price, ticket_types FROM events WHERE 1=1';
    const params = [];

    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (city && city !== 'all') {
      sql += ' AND LOWER(city) = LOWER(?)';
      params.push(city.replace(/-/g, ' '));
    }

    sql += ' ORDER BY date ASC';

    const rows = await query(sql, params);

    const events = rows.map((row) => ({
      id: String(row.id),
      title: row.title,
      image: row.image,
      date: row.date,
      venue: row.venue,
      city: row.city,
      startingPrice: row.starting_price ?? 0,
      organizer: row.organizer,
      category: row.category,
    }));

    res.json(events);
  } catch (err) {
    console.error('GET /events error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

app.get('/events/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      'SELECT id, title, description, image, date, venue, city, organizer, category, starting_price, ticket_types FROM events WHERE id = ?',
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const row = rows[0];
    let ticketTypes = [];
    if (row.ticket_types) {
      try {
        ticketTypes = typeof row.ticket_types === 'string' ? JSON.parse(row.ticket_types) : row.ticket_types;
      } catch (_) {}
    }

    res.json({
      id: String(row.id),
      title: row.title,
      description: row.description || '',
      image: row.image,
      date: row.date,
      venue: row.venue,
      city: row.city,
      organizer: row.organizer,
      category: row.category,
      ticketTypes: ticketTypes.map((t) => ({
        id: String(t.id),
        name: t.name,
        price: t.price,
        available: t.available ?? 0,
        capacity: t.capacity ?? 0,
      })),
    });
  } catch (err) {
    console.error('GET /events/:id error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

const DIST = path.resolve(__dirname, '../../dist');

app.use(express.static(DIST));

app.get('*', (req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

<<<<<<< HEAD
async function start() {
  await ensureOrganizerSchema();
  app.listen(PORT, () => {
    console.log(`Tazaker API running at http://localhost:${PORT}`);
    console.log(`Serve site + images from same server. Open http://YOUR_IP_OR_DOMAIN:${PORT}`);
  });
}

start().catch((err) => {
=======
async function startServer() {
  await ensureOrganizerNameColumns();
  await ensureOAuthColumns();
  await ensureBuyerTables();
  app.listen(PORT, () => {
    console.log(`Tazaker API running at http://localhost:${PORT}`);
    console.log(`Serve site + images from same server. Open http://YOUR_IP_OR_DOMAIN:${PORT}`);
    console.log(`CORS allowed origins: ${getAllowedOrigins().join(', ') || '(none)'}`);
    if (process.env.GOOGLE_CLIENT_ID) {
      console.log(`OAuth: Google callback ${API_PUBLIC_URL}/auth/google/callback → ${WEB_APP_ORIGIN}`);
    }
  });
}

startServer().catch((err) => {
>>>>>>> may18-v1-migrateV4
  console.error('Server failed to start:', err);
  process.exit(1);
});
