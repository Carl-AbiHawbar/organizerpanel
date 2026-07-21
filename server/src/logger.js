// Structured NDJSON logging: requests / errors / business events, each to its own date-stamped
// file under this app's logs/ dir. journald keeps getting the existing console output unchanged
// (that stays the quick `journalctl -u <unit>` tool) — this is the separate structured pipeline
// meant for later ingestion by something external, without any rework when that day comes.
import pino from 'pino';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const APP_NAME = 'org-panel';
const LOG_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../logs');

fs.mkdirSync(LOG_DIR, { recursive: true });

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Writable stream that reopens the underlying file when the calendar date rolls over. Backed by
 * fs.createWriteStream, which buffers writes asynchronously — safe to call from any request path,
 * including checkout, without blocking the event loop.
 */
class DailyFile {
  constructor(prefix) {
    this.prefix = prefix;
    this.date = null;
    this.stream = null;
    this._open();
  }
  _open() {
    const d = todayStamp();
    if (d === this.date) return;
    this.date = d;
    const next = fs.createWriteStream(path.join(LOG_DIR, `${this.prefix}-${d}.ndjson`), { flags: 'a' });
    const prev = this.stream;
    this.stream = next;
    if (prev) prev.end();
  }
  write(chunk) {
    this._open();
    return this.stream.write(chunk);
  }
}

// Hard non-negotiable: never let a call site accidentally log a secret. Pino redacts these paths
// wherever they appear in a logged object, replacing the value with '[redacted]'.
const REDACT_PATHS = [
  'password', '*.password', 'req.body.password',
  'token', '*.token', 'accessToken', '*.accessToken', 'refreshToken', '*.refreshToken',
  'otp', '*.otp', 'code', '*.code', 'passcode', '*.passcode', 'secret', '*.secret',
  'card', '*.card', 'cardNumber', '*.cardNumber', 'cvv', '*.cvv',
  'resetToken', '*.resetToken', 'resetLink', '*.resetLink',
  'req.headers.authorization', 'req.headers.cookie',
];

function makeLogger(prefix) {
  const dest = new DailyFile(prefix);
  return pino(
    {
      level: 'trace',
      base: { app: APP_NAME },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: { paths: REDACT_PATHS, censor: '[redacted]' },
    },
    dest,
  );
}

export const requestLog = makeLogger('requests');
export const errorLog = makeLogger('errors');
export const eventLog = makeLogger('events');

/** "jo•••@example.com" — mirrors mailer.js's maskEmail; never log a full email address. */
export function maskEmail(email) {
  const s = String(email || '');
  const at = s.indexOf('@');
  if (at <= 0) return '•••';
  return `${s.slice(0, Math.min(2, at))}•••${s.slice(at)}`;
}

/** Keeps only the last 2 digits of a phone number — never log a full number. */
export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length <= 2) return '••';
  return `••••${digits.slice(-2)}`;
}

const EXCLUDED_EXACT = new Set(['/health', '/api/health']);
const STATIC_ASSET_RE = /\.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?|map)$/i;
function isExcluded(reqPath) {
  if (EXCLUDED_EXACT.has(reqPath)) return true;
  if (reqPath.startsWith('/internal/')) return true;
  return STATIC_ASSET_RE.test(reqPath);
}

// Set by index.js via setIdentityResolver() so the request log can attach realm+user id
// (buyer/org/admin — id only, NEVER email) without this module knowing each app's auth shape.
let _identityResolver = null;
export function setIdentityResolver(fn) {
  _identityResolver = fn;
}
function resolveIdentity(req, res) {
  try {
    return (_identityResolver && _identityResolver(req, res)) || {};
  } catch {
    return {};
  }
}

/**
 * Mount FIRST, before routes. Pure observer — never mutates the request or response. Never logs
 * request/response bodies. Never logs query strings on auth-related paths (tokens/codes can
 * appear there).
 */
export function requestLoggerMiddleware() {
  return (req, res, next) => {
    const reqId = crypto.randomUUID();
    req.reqId = reqId;
    res.setHeader('X-Request-Id', reqId);
    if (req.method === 'OPTIONS' || isExcluded(req.path)) return next();
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const identity = resolveIdentity(req, res);
      requestLog.info(
        {
          req_id: reqId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          duration_ms: Math.round(durationMs * 100) / 100,
          ip: req.ip,
          ...identity,
          bytes: Number(res.getHeader('content-length')) || undefined,
        },
        'request',
      );
      if (durationMs > 1000) {
        errorLog.warn(
          { req_id: reqId, method: req.method, path: req.path, duration_ms: Math.round(durationMs) },
          'slow_request',
        );
      }
    });
    next();
  };
}

/**
 * Mount AFTER routes, immediately before the app's existing error handler(s). Only observes and
 * logs, then calls next(err) unchanged — the existing error response behavior is untouched.
 */
export function errorLoggerMiddleware() {
  return (err, req, res, next) => {
    errorLog.error(
      {
        req_id: req.reqId,
        method: req.method,
        path: req.path,
        err: { message: err?.message, stack: err?.stack, status: err?.status || err?.statusCode },
      },
      'unhandled_error',
    );
    next(err);
  };
}

function writeFatalSync(event, err) {
  try {
    const line =
      JSON.stringify({
        ts: new Date().toISOString(),
        app: APP_NAME,
        level: 'fatal',
        msg: event,
        err: { message: err?.message, stack: err?.stack },
      }) + '\n';
    fs.appendFileSync(path.join(LOG_DIR, `errors-${todayStamp()}.ndjson`), line);
  } catch {
    // best-effort only — must never block process exit on the crash path
  }
}

/**
 * Call once at startup. Logs a fatal line (synchronous write — the one deliberate exception to
 * async-only logging, since the process is about to die and an async write could be lost) then
 * exits, preserving the existing crash/restart behavior (systemd Restart=always recovers).
 */
export function installProcessErrorLogging() {
  process.on('uncaughtException', (err) => {
    writeFatalSync('uncaughtException', err);
    process.exit(1);
  });
  process.on('unhandledRejection', (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    writeFatalSync('unhandledRejection', err);
    process.exit(1);
  });
}
