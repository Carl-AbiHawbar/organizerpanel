/**
 * Server-side installment math — mirror of src/lib/installmentMath.ts (keep in sync).
 */
import { warmSettingsCache, getSettingNumber } from './settingsClient.js';

export const INSTALLMENT_DEFAULTS = { depositPct: 25, count: 3, cadenceDays: 30, graceDays: 0 };

// Phase 3 settings console: installments.cadence_days_min/max + grace_days_min/max are admin-
// configurable clamp BOUNDS (depositPct=25/count=3 stay platform-fixed forever, Q62/Q63 — never
// wired here). Defaults below match today's hardcoded clampInt(...,1,90)/(...,0,30) exactly, so an
// unmodified deploy (no platform_settings rows) clamps identically to before this change. Mirror
// of Tazaker-Elio's copy — key names must stay letter-for-letter identical across both repos.
let _boundsCache = { cadenceMin: 1, cadenceMax: 90, graceMin: 0, graceMax: 30 };

/** Call once near the top of a request before sanitizeInstallmentConfig, mirrors settingsClient's own pattern. */
export async function warmInstallmentBounds() {
  await warmSettingsCache();
  _boundsCache = {
    cadenceMin: getSettingNumber('installments.cadence_days_min', 1),
    cadenceMax: getSettingNumber('installments.cadence_days_max', 90),
    graceMin: getSettingNumber('installments.grace_days_min', 0),
    graceMax: getSettingNumber('installments.grace_days_max', 30),
  };
}

/** Synchronous accessor for the current cached bounds — used by organizerRoutes.js's own
 *  sanitizeInstallmentConfig (a separate, pre-existing local copy) so both sanitizers in this
 *  repo read the exact same settings-backed clamp bounds instead of drifting. */
export function getInstallmentBounds() {
  return _boundsCache;
}

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function clampInt(v, def, min, max) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

export function sanitizeInstallmentConfig(raw) {
  if (!raw || typeof raw !== 'object' || !raw.enabled) return null;
  return {
    enabled: true,
    // Questionnaire Q63: the upfront deposit is a FIXED platform default, never organizer-set — a
    // legacy wizard_json with its own stored depositPct (from before this changed) is ignored here,
    // not honored, so every event charges the exact same deposit share. Mirror of Tazaker-Elio's copy.
    depositPct: INSTALLMENT_DEFAULTS.depositPct,
    // Questionnaire Q62: count is a FIXED platform default (3), never organizer-set — same pattern
    // as depositPct above. Mirror of Tazaker-Elio's copy.
    count: INSTALLMENT_DEFAULTS.count,
    cadenceDays: clampInt(raw.cadenceDays, INSTALLMENT_DEFAULTS.cadenceDays, _boundsCache.cadenceMin, _boundsCache.cadenceMax),
    graceDays: clampInt(raw.graceDays, INSTALLMENT_DEFAULTS.graceDays, _boundsCache.graceMin, _boundsCache.graceMax),
  };
}

export function buildScheduleAmountsCents(totalCents, depositPct, count) {
  const safeTotal = Math.max(0, Math.round(totalCents));
  const safeCount = Math.max(1, Math.floor(count));
  const depositCents = Math.round((safeTotal * depositPct) / 100);
  const chunk = Math.floor((safeTotal - depositCents) / safeCount);
  const amounts = [depositCents];
  for (let i = 1; i <= safeCount; i++) {
    amounts.push(i === safeCount ? safeTotal - depositCents - chunk * (safeCount - 1) : chunk);
  }
  return amounts;
}

export function computeScheduleTimeline(schedule, now = Date.now()) {
  let pastPaid = 0;
  let presentDue = 0;
  let futureDue = 0;
  for (const s of schedule) {
    if (s.paidAt) {
      pastPaid += s.amount;
      continue;
    }
    const due = s.dueAt ? new Date(s.dueAt).getTime() : null;
    if (due == null || due <= now) presentDue += s.amount;
    else futureDue += s.amount;
  }
  return { pastPaid: round2(pastPaid), presentDue: round2(presentDue), futureDue: round2(futureDue) };
}

export function computePlanOverdue(status, nextDueAt, graceDays, now = Date.now()) {
  if (status !== 'active' || !nextDueAt) {
    return { overdue: false, daysOverdue: 0, graceEndsAt: null };
  }
  const due = new Date(nextDueAt).getTime();
  const overdue = due < now;
  const graceMs = (Number(graceDays) || 0) * 86400000;
  return {
    overdue,
    daysOverdue: overdue ? Math.floor((now - due) / 86400000) : 0,
    graceEndsAt: overdue ? new Date(due + graceMs).toISOString() : null,
  };
}

export function computeRemaining(total, paid, schedule) {
  const unpaidFromSchedule = schedule.filter((s) => !s.paidAt).reduce((sum, s) => sum + s.amount, 0);
  if (schedule.length) return Math.max(0, round2(unpaidFromSchedule));
  return Math.max(0, round2(total - paid));
}

export function aggregateInstallmentMetrics(plans) {
  let secured = 0;
  let collected = 0;
  let outstanding = 0;
  let overdue = 0;
  let pastPaid = 0;
  let presentDue = 0;
  let futureDue = 0;
  const byStatus = { active: 0, completed: 0, defaulted: 0, cancelled: 0 };

  for (const p of plans) {
    collected += p.paid;
    if (p.status in byStatus) byStatus[p.status] += 1;
    if (p.status === 'active' || p.status === 'completed') secured += p.qty;
    if (p.status === 'active') outstanding += p.remaining;
    if (p.overdue) overdue += 1;

    const timeline = computeScheduleTimeline(p.schedule);
    pastPaid += timeline.pastPaid;
    if (p.status === 'active') {
      presentDue += timeline.presentDue;
      futureDue += timeline.futureDue;
    }
  }

  const committed = collected + outstanding;
  const collectionRate = committed > 0 ? (collected / committed) * 100 : 0;
  const decided = byStatus.completed + byStatus.defaulted;
  const defaultRate = decided > 0 ? (byStatus.defaulted / decided) * 100 : 0;

  return {
    count: plans.length,
    secured,
    collected: round2(collected),
    outstanding: round2(outstanding),
    overdue,
    pastPaid: round2(pastPaid),
    presentDue: round2(presentDue),
    futureDue: round2(futureDue),
    byStatus,
    collectionRate,
    defaultRate,
  };
}
