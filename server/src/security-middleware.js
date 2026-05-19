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
 * Helmet defaults + CSP that matches the Vite-built SPA (inline boot script in index.html).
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
        fontSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
        mediaSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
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
