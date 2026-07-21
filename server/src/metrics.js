// In-process Prometheus metrics — exposed at GET /internal/metrics. nginx never routes
// /internal/* to any backend (confirmed per-site config), and this handler also checks the
// socket is loopback as defense in depth. Standard Prometheus text exposition format — this is
// the deliberate seam for whatever external scraper gets wired up later, so the format must stay
// strictly standard, nothing app-specific about the wire shape.
import client from 'prom-client';

const APP_NAME = 'org-panel';

export const register = new client.Registry();
register.setDefaultLabels({ app: APP_NAME });
client.collectDefaultMetrics({ register }); // process cpu/mem/event-loop-lag/gc/handles, built in

export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests handled',
  labelNames: ['method', 'status_class'],
  registers: [register],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

// Set by index.js via setDbPool() once the real mysql2 pool exists. Reads mysql2's undocumented
// internal pool arrays for observability only — never used for any control-flow decision, so a
// shape change in a future mysql2 version just makes the gauge report 0, nothing breaks.
let _pool = null;
export function setDbPool(pool) {
  _pool = pool;
}
function poolCounts() {
  const inner = _pool?.pool || _pool;
  const all = inner?._allConnections?.length;
  const free = inner?._freeConnections?.length;
  const queued = inner?._connectionQueue?.length;
  return {
    active: Number.isFinite(all) && Number.isFinite(free) ? Math.max(all - free, 0) : 0,
    idle: Number.isFinite(free) ? free : 0,
    waiting: Number.isFinite(queued) ? queued : 0,
  };
}
// eslint-disable-next-line no-new
new client.Gauge({
  name: 'db_pool_active',
  help: 'Active (checked-out) DB connections',
  registers: [register],
  collect() {
    this.set(poolCounts().active);
  },
});
// eslint-disable-next-line no-new
new client.Gauge({
  name: 'db_pool_idle',
  help: 'Idle (free) DB connections',
  registers: [register],
  collect() {
    this.set(poolCounts().idle);
  },
});
// eslint-disable-next-line no-new
new client.Gauge({
  name: 'db_pool_waiting',
  help: 'Requests queued waiting for a free DB connection',
  registers: [register],
  collect() {
    this.set(poolCounts().waiting);
  },
});

export const ordersCreatedTotal = new client.Counter({
  name: 'orders_created_total',
  help: 'Total orders created',
  registers: [register],
});
export const orderRevenueCentsTotal = new client.Counter({
  name: 'order_revenue_cents_total',
  help: 'Total order revenue in cents',
  registers: [register],
});
export const checkoutFailuresTotal = new client.Counter({
  name: 'checkout_failures_total',
  help: 'Total checkout attempts that failed',
  labelNames: ['reason'],
  registers: [register],
});
export const refundsDecidedTotal = new client.Counter({
  name: 'refunds_decided_total',
  help: 'Total refund decisions',
  labelNames: ['decision', 'decided_by'],
  registers: [register],
});
export const checkinsTotal = new client.Counter({
  name: 'checkins_total',
  help: 'Total check-in scans',
  labelNames: ['result'],
  registers: [register],
});
export const loginFailuresTotal = new client.Counter({
  name: 'login_failures_total',
  help: 'Total login failures',
  labelNames: ['realm'],
  registers: [register],
});
export const rateLimitHitsTotal = new client.Counter({
  name: 'rate_limit_hits_total',
  help: 'Total requests rejected by a rate limiter',
  labelNames: ['limiter'],
  registers: [register],
});

/** Mount early (can share the same position as requestLoggerMiddleware — order between the two
 * doesn't matter, both are pure observers). */
export function metricsMiddleware() {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
      const statusClass = `${Math.floor(res.statusCode / 100)}xx`;
      httpRequestsTotal.inc({ method: req.method, status_class: statusClass });
      httpRequestDurationSeconds.observe({ method: req.method }, durationSec);
    });
    next();
  };
}

function isLoopback(req) {
  const ip = req.socket?.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

/** Mount at GET /internal/metrics. Answers only loopback callers; everyone else gets a plain 404
 * (nginx never proxies /internal/* anyway — this is defense in depth on top of that). */
export function internalMetricsHandler() {
  return async (req, res) => {
    if (!isLoopback(req)) return res.status(404).end();
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  };
}
