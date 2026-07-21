// Org Panel API — organizer-only backend.
// Provides organizer auth (/auth/signup, /auth/login, /auth/logout) and the
// organizer portal (/organizer/*) via organizerRoutes.js. No public ticket
// catalog, no buyer accounts, no OAuth — this server exists only for the
// organizer dashboard. Shares the tazaker_dev MySQL DB (see db.js).
import express from 'express';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import { corsMiddleware, helmetMiddleware } from './security-middleware.js';
import { ensureOrganizerSchema } from './organizerSchema.js';
import { registerOrganizerRoutes, sweepInstallmentDefaults, sweepInstallmentReminders } from './organizerRoutes.js';
import { query } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

// Behind nginx: trust the proxy so client IPs / rate limits are correct.
if (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

app.use(helmetMiddleware());
app.use(corsMiddleware());
// Gzip JSON/static responses (events/orders payloads shrink ~70-80%). nginx may
// also gzip; compression no-ops when the response is already encoded.
app.use(compression());
// Uploads send base64 (8 MB decoded ≈ 11 MB encoded); all other routes use a conservative limit.
const _jsonSmall = express.json({ limit: '1mb' });
const _jsonLarge = express.json({ limit: '15mb' });
const _LARGE_BODY_PATHS = new Set(['/organizer/uploads', '/organizer/account/logo']);
app.use((req, res, next) => (_LARGE_BODY_PATHS.has(req.path) ? _jsonLarge : _jsonSmall)(req, res, next));
app.use(express.urlencoded({ extended: true }));

// Organizer auth + portal: /auth/auto|signup|login|logout, /organizer/*
registerOrganizerRoutes(app);

// Uploaded media (cover images) — also proxied by nginx at /uploads/.
const UPLOADS = path.resolve(__dirname, '../../uploads');
app.use('/uploads', express.static(UPLOADS, { maxAge: '365d', immutable: true }));

// Serve the built organizer dashboard (nginx normally serves these directly;
// this is a fallback) and let the SPA handle client-side routing.
const DIST = path.resolve(__dirname, '../../dist');
app.use(express.static(DIST));
app.get('*', (req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

/** Expired sessions are rejected at auth time; this just keeps the table from growing forever. */
async function purgeExpiredSessions() {
  try {
    await query('DELETE FROM organizer_sessions WHERE expires_at < NOW()');
  } catch (e) {
    console.error('session purge failed', e);
  }
}

/** Reads also sweep lazily; this hourly pass catches orgs nobody is looking at. */
async function sweepInstallments() {
  try {
    await sweepInstallmentDefaults();
  } catch (e) {
    console.error('installment sweep failed', e);
  }
  try {
    await sweepInstallmentReminders();
  } catch (e) {
    console.error('installment reminder sweep failed', e);
  }
}

async function startServer() {
  await ensureOrganizerSchema();
  await purgeExpiredSessions();
  await sweepInstallments();
  setInterval(purgeExpiredSessions, 60 * 60 * 1000).unref();
  setInterval(sweepInstallments, 60 * 60 * 1000).unref();
  // AWS Activate audit 2026-07-21 (H36): was binding all interfaces (Node default with no host
  // arg), confirmed externally reachable on the public IP — nginx already proxies via
  // 127.0.0.1:3002 (organizer-tazaker site config), so 0.0.0.0 only opened a direct,
  // firewall-unprotected path. BIND_HOST override kept for a future non-loopback deploy.
  const BIND_HOST = process.env.BIND_HOST || '127.0.0.1';
  app.listen(PORT, BIND_HOST, () => {
    console.log(`Org Panel API running at http://${BIND_HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
