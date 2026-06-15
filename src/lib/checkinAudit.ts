/**
 * Check-in audit analysis — answers "which staff checked in whom, and is anyone
 * abusing it". Pure + client-side: derived from the audit rows already loaded by
 * VendorAuditLog (no extra fetch). See [[audit-log-scope]] and [[box-surface-canon]].
 *
 * The four check-in audit actions it reasons over:
 *   checkin            — an attendee was admitted
 *   checkin_undo       — a check-in was reversed
 *   checkin_denied     — entry blocked (refunded / cancelled / plan not fully paid)
 *   checkin_duplicate  — an already-used ticket was scanned again
 */

export type Detail = Record<string, unknown>;

export interface CheckinAuditRow {
  id: number;
  userId: string | null;
  userName: string | null;
  action: string;
  /** Valid timestamp or null (legacy rows). */
  date: Date | null;
  /** Already-parsed detail JSON. */
  detail: Detail;
}

export const CHECKIN_FAMILY = ["checkin", "checkin_undo", "checkin_denied", "checkin_duplicate"];

/** Every threshold lives here so an org can be tuned in one place. */
export const CHECKIN_CONFIG = {
  manualRatioAmber: 0.5, // >=50% of a staffer's scans done by hand …
  manualFloor: 5, //         … and at least this many manual check-ins → amber
  manualRelRedPP: 0.3, //    >=30 percentage-points above the team median …
  manualRedFloor: 10, //     … with at least this many manual → red (true outlier)
  deniedFloor: 3, //         denied attempts before amber
  dupFloor: 5, //            duplicate scans before amber
  burstWindowMs: 60_000,
  burstAmber: 8, //          check-ins inside one 60s window → amber
  burstRed: 15, //           → red
  machineGunGapMs: 5_000,
  machineGunRun: 6, //       N check-ins each <5s apart → red (impossibly fast)
  undoAmberCount: 5,
  undoAmberRate: 0.2,
  undoRedCount: 10,
  undoRedRate: 0.4,
  weight: { amber: 10, red: 25, forcedPair: 30, forcedPairCap: 3 },
};

export type FlagLevel = "amber" | "red";
export type FlagKind = "manual" | "forced" | "burst" | "reversal";

export interface StaffFlag {
  kind: FlagKind;
  level: FlagLevel;
  label: string;
  tip: string;
}

export interface ForcedEntry {
  orderId: string;
  buyer: string;
  event: string;
  /** Denial reason or "duplicate ticket". */
  reason: string;
  blockedAction: string;
  admittedBy: string;
  admittedByName: string;
  blockedAt: Date | null;
  admittedAt: Date | null;
}

export interface ReusedTicket {
  orderId: string;
  buyer: string;
  event: string;
  undoBy: string;
  undoByName: string;
  recheckBy: string;
  recheckByName: string;
  undoAt: Date | null;
  recheckAt: Date | null;
  sameStaff: boolean;
}

export interface StaffStat {
  userId: string;
  name: string;
  isSelf: boolean;
  /** People admitted = sum of qty over `checkin` rows (missing qty counts as 1). */
  admitted: number;
  checkinEvents: number;
  manualCount: number;
  scannerCount: number;
  /** manual / (manual + scanner), or null if no sourced rows. */
  manualRatio: number | null;
  undo: number;
  denied: number;
  dup: number;
  deniedReasons: Record<string, number>;
  events: number;
  first: Date | null;
  last: Date | null;
  burstPeak: number;
  burstAt: Date | null;
  burstManual: boolean;
  machineGun: boolean;
  forcedCount: number;
  reuseCount: number;
  flags: StaffFlag[];
  risk: number;
}

export interface CheckinSummary {
  admitted: number;
  reversed: number;
  denied: number;
  duplicates: number;
  /** Team median manual ratio (0..1), or null when too few staff to be meaningful. */
  teamManualBaseline: number | null;
  staffCount: number;
  flaggedCount: number;
  unattributed: number;
}

export interface CheckinAnalysis {
  /** Real staff sorted by risk desc; the viewer ("you") is pinned last. */
  staff: StaffStat[];
  summary: CheckinSummary;
  forcedEntries: ForcedEntry[];
  reusedTickets: ReusedTicket[];
}

const str = (v: unknown) => (v == null ? "" : String(v));
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const shortId = (v: unknown) => {
  const s = str(v);
  return s.length > 10 ? `${s.slice(0, 8)}…` : s;
};
/** Admitted-people contribution of one `checkin` row (missing/zero qty counts as 1). */
const qtyOf = (d: Detail) => {
  const q = num(d.qty);
  return q > 0 ? q : 1;
};

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Largest count of check-ins in any rolling 60s window + machine-gun detection. */
function computeBurst(times: { t: number; manual: boolean }[]) {
  if (!times.length) return { peak: 0, at: null as Date | null, manual: false, machineGun: false };
  let left = 0;
  let peak = 0;
  let peakAt: Date | null = null;
  let peakManual = false;
  for (let right = 0; right < times.length; right++) {
    while (times[right].t - times[left].t > CHECKIN_CONFIG.burstWindowMs) left++;
    const count = right - left + 1;
    if (count > peak) {
      peak = count;
      peakAt = new Date(times[right].t);
      let manualInWin = 0;
      for (let k = left; k <= right; k++) if (times[k].manual) manualInWin++;
      peakManual = manualInWin * 2 > count;
    }
  }
  let run = 1;
  let machineGun = false;
  for (let i = 1; i < times.length && !machineGun; i++) {
    if (times[i].t - times[i - 1].t < CHECKIN_CONFIG.machineGunGapMs) {
      run++;
      if (run >= CHECKIN_CONFIG.machineGunRun) machineGun = true;
    } else {
      run = 1;
    }
  }
  return { peak, at: peakAt, manual: peakManual, machineGun };
}

/**
 * Pair signals reasoned per orderId across ALL staff, so blame lands on the
 * launderer (who admitted) not whoever was denied or undid the row.
 */
function detectPairs(rows: CheckinAuditRow[]): { forcedEntries: ForcedEntry[]; reusedTickets: ReusedTicket[] } {
  const byOrder = new Map<string, CheckinAuditRow[]>();
  for (const r of rows) {
    if (!CHECKIN_FAMILY.includes(r.action)) continue;
    const oid = str(r.detail.orderId);
    if (!oid) continue;
    let bucket = byOrder.get(oid);
    if (!bucket) byOrder.set(oid, (bucket = []));
    bucket.push(r);
  }
  const forcedEntries: ForcedEntry[] = [];
  const reusedTickets: ReusedTicket[] = [];
  for (const [oid, bucket] of byOrder) {
    const seq = bucket.filter((r) => r.date).sort((a, b) => a.date!.getTime() - b.date!.getTime());
    if (seq.length < 2) continue;

    // Forced entry: a denial/duplicate later followed by a successful checkin.
    let block: CheckinAuditRow | null = null;
    for (const r of seq) {
      if (r.action === "checkin_denied" || r.action === "checkin_duplicate") {
        block = r;
      } else if (r.action === "checkin" && block) {
        forcedEntries.push({
          orderId: oid,
          buyer: str(r.detail.buyer) || str(block.detail.buyer),
          event: str(r.detail.event) || str(block.detail.event),
          reason: block.action === "checkin_duplicate" ? "duplicate ticket" : str(block.detail.reason) || "blocked",
          blockedAction: block.action,
          admittedBy: str(r.userId),
          admittedByName: r.userName || shortId(r.userId),
          blockedAt: block.date,
          admittedAt: r.date,
        });
        block = null; // consume so a single denial credits a single force
      }
    }

    // Re-used ticket: a checkin_undo sandwiched between two checkins on one order.
    for (let i = 0; i < seq.length; i++) {
      if (seq[i].action !== "checkin_undo") continue;
      let before: CheckinAuditRow | null = null;
      for (let j = i - 1; j >= 0; j--) {
        if (seq[j].action === "checkin") {
          before = seq[j];
          break;
        }
      }
      const after = seq.slice(i + 1).find((x) => x.action === "checkin") || null;
      if (before && after) {
        reusedTickets.push({
          orderId: oid,
          buyer: str(after.detail.buyer) || str(seq[i].detail.buyer),
          event: str(after.detail.event) || str(seq[i].detail.event),
          undoBy: str(seq[i].userId),
          undoByName: seq[i].userName || shortId(seq[i].userId),
          recheckBy: str(after.userId),
          recheckByName: after.userName || shortId(after.userId),
          undoAt: seq[i].date,
          recheckAt: after.date,
          sameStaff: Boolean(seq[i].userId && seq[i].userId === after.userId),
        });
      }
    }
  }
  return { forcedEntries, reusedTickets };
}

function buildFlags(s: StaffStat, teamMedian: number | null, qualifyingCount: number): StaffFlag[] {
  const C = CHECKIN_CONFIG;
  const flags: StaffFlag[] = [];

  // Manual-heavy: the loudest tell of comping friends without scanning a QR.
  if (s.manualRatio != null && s.manualCount >= C.manualFloor && s.manualRatio >= C.manualRatioAmber) {
    let level: FlagLevel = "amber";
    if (
      qualifyingCount >= 3 &&
      teamMedian != null &&
      s.manualCount >= C.manualRedFloor &&
      s.manualRatio >= teamMedian + C.manualRelRedPP
    ) {
      level = "red";
    }
    flags.push({
      kind: "manual",
      level,
      label: `Manual-heavy ${Math.round(s.manualRatio * 100)}% (${s.manualCount})`,
      tip: "High share of entries marked in by hand without scanning a QR.",
    });
  }

  // Forced entry / repeatedly hitting refused or used tickets.
  if (s.forcedCount > 0) {
    flags.push({
      kind: "forced",
      level: "red",
      label: `Forced in after denial: ${s.forcedCount}`,
      tip: "Admitted a ticket that had just been denied or already used on the same order.",
    });
  } else if (s.denied >= C.deniedFloor || s.dup >= C.dupFloor) {
    const parts: string[] = [];
    if (s.denied) parts.push(`${s.denied} denied`);
    if (s.dup) parts.push(`${s.dup} duplicate`);
    flags.push({
      kind: "forced",
      level: "amber",
      label: parts.join(" · "),
      tip: "Repeatedly hit refused or already-used tickets.",
    });
  }

  // Burst: a queue scans steadily; a person doesn't admit a crowd in seconds.
  if (s.burstPeak >= C.burstRed || s.machineGun) {
    flags.push({
      kind: "burst",
      level: "red",
      label:
        s.machineGun && s.burstPeak < C.burstRed
          ? "Machine-gun pace"
          : `${s.burstManual ? "Manual burst" : "Burst"}: ${s.burstPeak} in 60s`,
      tip: "A large number of check-ins in a few seconds — faster than a real queue.",
    });
  } else if (s.burstPeak >= C.burstAmber) {
    flags.push({
      kind: "burst",
      level: "amber",
      label: `${s.burstManual ? "Manual burst" : "Burst"}: ${s.burstPeak} in 60s`,
      tip: "Many check-ins within a single minute.",
    });
  }

  // Reversal: a yellow lead (legit fat-finger undos exist), kept below the rest.
  const total = s.checkinEvents + s.undo;
  const rate = total > 0 ? s.undo / total : 0;
  if (s.undo >= C.undoRedCount && rate >= C.undoRedRate) {
    flags.push({
      kind: "reversal",
      level: "red",
      label: `Reversed ${s.undo} (${Math.round(rate * 100)}%)`,
      tip: "High share of check-ins later reversed — possible ticket re-use.",
    });
  } else if (s.undo >= C.undoAmberCount && rate >= C.undoAmberRate) {
    flags.push({
      kind: "reversal",
      level: "amber",
      label: `Reversed ${s.undo} (${Math.round(rate * 100)}%)`,
      tip: "Several check-ins reversed after the fact.",
    });
  }

  return flags;
}

function riskFor(s: StaffStat): number {
  const C = CHECKIN_CONFIG;
  let risk = 0;
  for (const f of s.flags) risk += f.level === "red" ? C.weight.red : C.weight.amber;
  risk += Math.min(s.forcedCount, C.weight.forcedPairCap) * C.weight.forcedPair;
  return risk;
}

export function analyzeCheckins(rows: CheckinAuditRow[], selfUserId: string | null): CheckinAnalysis {
  const byStaff = new Map<string, CheckinAuditRow[]>();
  let unattributed = 0;
  for (const r of rows) {
    if (!CHECKIN_FAMILY.includes(r.action)) continue;
    if (!r.userId) {
      unattributed++;
      continue;
    }
    let bucket = byStaff.get(r.userId);
    if (!bucket) byStaff.set(r.userId, (bucket = []));
    bucket.push(r);
  }

  const { forcedEntries, reusedTickets } = detectPairs(rows);
  const forcedByStaff = new Map<string, number>();
  for (const f of forcedEntries) forcedByStaff.set(f.admittedBy, (forcedByStaff.get(f.admittedBy) || 0) + 1);
  const reuseByStaff = new Map<string, number>();
  for (const r of reusedTickets) reuseByStaff.set(r.recheckBy, (reuseByStaff.get(r.recheckBy) || 0) + 1);

  const stats: StaffStat[] = [];
  for (const [userId, list] of byStaff) {
    let admitted = 0;
    let checkinEvents = 0;
    let manualCount = 0;
    let scannerCount = 0;
    let undo = 0;
    let denied = 0;
    let dup = 0;
    const deniedReasons: Record<string, number> = {};
    const eventIds = new Set<string>();
    let first: Date | null = null;
    let last: Date | null = null;
    const checkinTimes: { t: number; manual: boolean }[] = [];

    for (const r of list) {
      const d = r.detail;
      if (r.date) {
        if (!first || r.date < first) first = r.date;
        if (!last || r.date > last) last = r.date;
      }
      const eid = str(d.eventId);
      if (eid) eventIds.add(eid);
      if (r.action === "checkin") {
        checkinEvents++;
        admitted += qtyOf(d);
        const src = str(d.source);
        if (src === "manual") manualCount++;
        else if (src === "scanner") scannerCount++;
        if (r.date) checkinTimes.push({ t: r.date.getTime(), manual: src === "manual" });
      } else if (r.action === "checkin_undo") {
        undo++;
      } else if (r.action === "checkin_denied") {
        denied++;
        const reason = str(d.reason) || "blocked";
        deniedReasons[reason] = (deniedReasons[reason] || 0) + 1;
      } else if (r.action === "checkin_duplicate") {
        dup++;
      }
    }

    const sourced = manualCount + scannerCount;
    checkinTimes.sort((a, b) => a.t - b.t);
    const burst = computeBurst(checkinTimes);
    stats.push({
      userId,
      name: list[0].userName || shortId(userId),
      isSelf: userId === selfUserId,
      admitted,
      checkinEvents,
      manualCount,
      scannerCount,
      manualRatio: sourced > 0 ? manualCount / sourced : null,
      undo,
      denied,
      dup,
      deniedReasons,
      events: eventIds.size,
      first,
      last,
      burstPeak: burst.peak,
      burstAt: burst.at,
      burstManual: burst.manual,
      machineGun: burst.machineGun,
      forcedCount: forcedByStaff.get(userId) || 0,
      reuseCount: reuseByStaff.get(userId) || 0,
      flags: [],
      risk: 0,
    });
  }

  // Team baseline needs a few comparable staff to mean anything.
  const qualifying = stats
    .filter((s) => s.manualRatio != null && s.manualCount + s.scannerCount >= CHECKIN_CONFIG.manualFloor)
    .map((s) => s.manualRatio!);
  const teamMedian = qualifying.length ? median(qualifying) : null;

  for (const s of stats) {
    s.flags = buildFlags(s, teamMedian, qualifying.length);
    s.risk = riskFor(s);
  }

  // Worst actor first; the viewer ("you") is pinned last so a real staffer always outranks the owner.
  const real = stats
    .filter((s) => !s.isSelf)
    .sort((a, b) => b.risk - a.risk || b.admitted - a.admitted || b.checkinEvents - a.checkinEvents);
  const selfRows = stats.filter((s) => s.isSelf);
  const staff = [...real, ...selfRows];

  let admitted = 0;
  let reversed = 0;
  let denied = 0;
  let duplicates = 0;
  for (const r of rows) {
    if (r.action === "checkin") admitted += qtyOf(r.detail);
    else if (r.action === "checkin_undo") reversed++;
    else if (r.action === "checkin_denied") denied++;
    else if (r.action === "checkin_duplicate") duplicates++;
  }

  return {
    staff,
    summary: {
      admitted,
      reversed,
      denied,
      duplicates,
      teamManualBaseline: teamMedian,
      staffCount: real.length,
      flaggedCount: real.filter((s) => s.flags.length > 0).length,
      unattributed,
    },
    forcedEntries: forcedEntries.sort((a, b) => (b.admittedAt?.getTime() || 0) - (a.admittedAt?.getTime() || 0)),
    reusedTickets: reusedTickets.sort((a, b) => (b.recheckAt?.getTime() || 0) - (a.recheckAt?.getTime() || 0)),
  };
}
