import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

/** Comma-separated browser origins allowed to call the API (SPA dev + prod). */
export function getAllowedOrigins() {
  const raw =
    process.env.CORS_ALLOWED_ORIGINS || process.env.WEB_APP_ORIGIN || 'http://localhost:8080';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

/**
 * CORS: env allowlist + same-host reflection (Origin matches Host / X-Forwarded-Host).
 * Stops random sites calling the API while fixing production when CORS_* env was not updated.
 */
export function corsMiddleware() {
  const allowed = new Set(getAllowedOrigins());
  return cors((req, callback) => {
    callback(null, {
      credentials: true,
      origin(requestOrigin, cb) {
        if (!requestOrigin) return cb(null, true);
        if (allowed.has(requestOrigin)) return cb(null, true);
        const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
        if (!host) return cb(null, false);
        try {
          const u = new URL(requestOrigin);
          if (u.host === host) return cb(null, true);
        } catch {
          /* ignore */
        }
        return cb(null, false);
      },
    });
  });
}

function extraConnectSrc() {
  const raw = process.env.CSP_CONNECT_SRC_EXTRA || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Helmet defaults + CSP that matches the Vite-built SPA. The built index.html has
 * no inline scripts, so script-src stays strict; style 'unsafe-inline' is required
 * by React/Radix inline style attributes. Google Fonts (stylesheet + woff2) must be
 * allowlisted or fonts break when Node serves the SPA fallback instead of nginx.
 * Tighten CSP_CONNECT_SRC_EXTRA if the app calls APIs on another host.
 */
export function helmetMiddleware() {
  return helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
        mediaSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        workerSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", 'blob:', 'data:', ...extraConnectSrc()],
      },
    },
  });
}

/** Login/signup: only failed attempts count — real users are not capped after a successful sign-in. */
export function authCredentialsLimiter() {
  const max = Number(process.env.RL_AUTH_CREDENTIALS_MAX) || 80;
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: 'Too many failed attempts. Try again in a few minutes.' },
  });
}

/** Media uploads: 8MB base64 bodies are expensive — cap per IP, far above any real usage. */
export function uploadsLimiter() {
  const max = Number(process.env.RL_UPLOADS_MAX) || 300;
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many uploads. Try again in a few minutes.' },
  });
}

/**
 * Auto-login endpoint: counts ALL requests (not just failed ones) because it always
 * returns 200 — the skipSuccessfulRequests of authCredentialsLimiter would never fire.
 * 30/15-min is far above any real organizer panel usage; blocks session-flood scripting.
 */
export function autoLoginLimiter() {
  const max = Number(process.env.RL_AUTO_LOGIN_MAX) || 30;
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests. Try again in a few minutes.' },
  });
}

/** OAuth start + callback: generous for real traffic; still caps scripted abuse per IP. */
export function oauthFlowLimiter() {
  const max = Number(process.env.RL_OAUTH_MAX) || 800;
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many sign-in attempts. Try again shortly.' },
  });
}

/**
 * AI assistant — per-IP guard that runs BEFORE auth, so an anonymous flood can't even
 * reach the session lookup / DB. Generous vs. a real person typing questions.
 */
export function assistantBurstLimiter() {
  const max = Number(process.env.RL_ASSISTANT_IP_MAX) || 100;
  return rateLimit({
    windowMs: 10 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down.' },
  });
}

/**
 * AI assistant — per-organizer guard that runs AFTER auth (keyed by user id), so one
 * account can't burn the shared AI quota even from many IPs. Tune with RL_ASSISTANT_MAX.
 */
export function assistantUserLimiter() {
  const max = Number(process.env.RL_ASSISTANT_MAX) || 40;
  return rateLimit({
    windowMs: 10 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // Keyed by organizer id (always set — this runs after loadSession). Prefixed so the
    // value never looks like a raw IP (keeps express-rate-limit's IPv6 validator quiet).
    keyGenerator: (req) => `u:${req.user?.id || 'anon'}`,
    message: { message: 'You have sent a lot of messages. Please wait a moment.' },
  });
}
