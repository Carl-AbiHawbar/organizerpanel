/**
 * Single source of truth for installment schedule math and roll-ups.
 * Server mirror: server/src/installmentMath.js (keep in sync).
 */

export const INSTALLMENT_DEFAULTS = {
  depositPct: 25,
  count: 3,
  cadenceDays: 30,
  graceDays: 5,
} as const;

export interface InstallmentConfigLike {
  enabled?: boolean;
  depositPct?: number;
  count?: number;
  cadenceDays?: number;
  graceDays?: number;
}

export interface ScheduleEntryLike {
  seq: number;
  amount: number;
  dueAt: string | null;
  paidAt: string | null;
}

export interface InstallmentPlanLike {
  status: string;
  qty: number;
  total: number;
  paid: number;
  remaining: number;
  overdue: boolean;
  nextDueAt: string | null;
  graceDays: number;
  schedule: ScheduleEntryLike[];
}

export interface InstallmentTimeline {
  /** Money already received (all paid schedule chunks). */
  pastPaid: number;
  /** Unpaid chunks whose due date is today or earlier. */
  presentDue: number;
  /** Unpaid chunks still scheduled ahead. */
  futureDue: number;
}

export interface InstallmentAggregateMetrics extends InstallmentTimeline {
  count: number;
  secured: number;
  collected: number;
  outstanding: number;
  overdue: number;
  byStatus: { active: number; completed: number; defaulted: number; cancelled: number };
  collectionRate: number;
  defaultRate: number;
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function clampInt(v: unknown, def: number, min: number, max: number): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

/** Clamp a raw wizard installments block into a safe config (or null when not enabled). */
export function sanitizeInstallmentConfig(raw: InstallmentConfigLike | null | undefined) {
  if (!raw || typeof raw !== 'object' || !raw.enabled) return null;
  return {
    enabled: true as const,
    // Questionnaire Q63: the upfront deposit is a FIXED platform default, never organizer-set.
    // Mirror of server/src/installmentMath.js's copy.
    depositPct: INSTALLMENT_DEFAULTS.depositPct,
    count: clampInt(raw.count, INSTALLMENT_DEFAULTS.count, 1, 12),
    cadenceDays: clampInt(raw.cadenceDays, INSTALLMENT_DEFAULTS.cadenceDays, 1, 90),
    graceDays: clampInt(raw.graceDays, INSTALLMENT_DEFAULTS.graceDays, 0, 30),
  };
}

/**
 * Build schedule amounts in cents. seq 0 = deposit; last installment absorbs rounding.
 */
export function buildScheduleAmountsCents(totalCents: number, depositPct: number, count: number): number[] {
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

/** Major-unit preview for forms (matches server cents math). */
export function buildScheduleAmountsMajor(total: number, depositPct: number, count: number): number[] {
  return buildScheduleAmountsCents(Math.round(total * 100), depositPct, count).map((c) => round2(c / 100));
}

/** Past / present / future split from the full payment schedule. */
export function computeScheduleTimeline(schedule: ScheduleEntryLike[], now = Date.now()): InstallmentTimeline {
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

export function computePlanOverdue(
  status: string,
  nextDueAt: string | null,
  graceDays: number,
  now = Date.now()
) {
  if (status !== 'active' || !nextDueAt) {
    return { overdue: false, daysOverdue: 0, graceEndsAt: null as string | null };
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

/** Remaining owed — schedule unpaid sum when present, else plan total minus paid. */
export function computeRemaining(total: number, paid: number, schedule: ScheduleEntryLike[]): number {
  const unpaidFromSchedule = schedule.filter((s) => !s.paidAt).reduce((sum, s) => sum + s.amount, 0);
  if (schedule.length) return Math.max(0, round2(unpaidFromSchedule));
  return Math.max(0, round2(total - paid));
}

/** Org-wide KPIs + past/present/future cashflow (used by panel, finance, analytics). */
export function aggregateInstallmentMetrics(plans: InstallmentPlanLike[]): InstallmentAggregateMetrics {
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
    if (p.status in byStatus) byStatus[p.status as keyof typeof byStatus] += 1;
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
