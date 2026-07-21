/**
 * G28 offline-first door scanning.
 *
 * A thin localStorage-backed cache + queue so the web scanner keeps admitting known ticket-holders when
 * connectivity drops at the door, then replays those scans through the normal POST /organizer/checkin
 * once back online. The server's UNIQUE(ticket_id) constraint on organizer_ticket_checkins dedups any
 * genuine offline double-admission on replay, so replaying is always safe.
 *
 * localStorage (not IndexedDB) is deliberate: the payload is a small per-event code map plus a short
 * pending queue, and EVERYTHING here is best-effort — a quota / parse / access failure degrades to
 * "online-only", it never throws.
 */
import type { OrganizerAttendee } from "@/services/organizerApi";

/** One admittable ticket, cached so the door can validate + display it while offline. */
export interface CachedTicket {
  code: string;
  orderId: string;
  ticketId?: string;
  buyerName: string;
  eventId: string;
  eventTitle: string;
  ticketType: string;
  quantity: number;
  status: string;
  seatLabel?: string | null;
  typeName?: string | null;
}

/** A scan admitted locally while offline, awaiting replay to the server. */
export interface QueuedScan {
  code: string;
  scannerId?: string;
  ts: number;
  eventId?: string;
}

type CacheStore = Record<string, { savedAt: number; tickets: Record<string, CachedTicket> }>;

const CACHE_KEY = "orgpanel:checkin:cache:v1";
const QUEUE_KEY = "orgpanel:checkin:queue:v1";

/** Mirror the server's code normalization (organizerRoutes /organizer/checkin): upper-case, and pull the
 * ticket-code segment out of a full `TAZAKER:orderId:ticketCode` camera payload. */
export function normalizeCode(raw: string): string {
  let c = String(raw || "").trim().toUpperCase();
  if (c.startsWith("TAZAKER:")) c = c.split(":")[2] || c;
  return c;
}

function readCache(): CacheStore {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}") as CacheStore;
  } catch {
    return {};
  }
}

function writeCache(store: CacheStore): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* quota / private-mode — offline cache simply won't be available */
  }
}

/**
 * Refresh the offline cache from a freshly-fetched attendee list. Rebuilds the per-event code map for
 * every event present in the list (so stale codes for those events are dropped) and leaves other events'
 * caches untouched. Only ACTIVE tickets are cached — a refunded/void ticket must never offline-admit.
 */
export function cacheAttendees(list: OrganizerAttendee[]): void {
  try {
    const store = readCache();
    const byEvent: Record<string, Record<string, CachedTicket>> = {};
    for (const a of list) {
      const evId = a.eventId;
      if (!evId) continue;
      const map = (byEvent[evId] ||= {});
      const tickets = Array.isArray(a.tickets) ? a.tickets : [];
      if (tickets.length) {
        for (const t of tickets) {
          if (!t.ticketCode || (t.status && t.status !== "active")) continue;
          const code = normalizeCode(t.ticketCode);
          map[code] = {
            code,
            orderId: a.orderId,
            ticketId: t.id,
            buyerName: a.name,
            eventId: evId,
            eventTitle: a.eventTitle,
            ticketType: a.ticketType,
            quantity: a.quantity,
            status: t.status || "active",
            seatLabel: t.seatLabel,
            typeName: t.typeName,
          };
        }
      } else if (a.ticketCode) {
        const code = normalizeCode(a.ticketCode);
        map[code] = {
          code,
          orderId: a.orderId,
          buyerName: a.name,
          eventId: evId,
          eventTitle: a.eventTitle,
          ticketType: a.ticketType,
          quantity: a.quantity,
          status: "active",
        };
      }
    }
    for (const [evId, map] of Object.entries(byEvent)) {
      store[evId] = { savedAt: Date.now(), tickets: map };
    }
    writeCache(store);
  } catch {
    /* best-effort */
  }
}

/** Find a scanned code in the cache — the currently-scoped event first, then any cached event. */
export function lookupCachedTicket(rawCode: string, preferEventId?: string): CachedTicket | null {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  const store = readCache();
  if (preferEventId && store[preferEventId]?.tickets[code]) return store[preferEventId].tickets[code];
  for (const ev of Object.values(store)) {
    if (ev.tickets[code]) return ev.tickets[code];
  }
  return null;
}

export function getPendingScans(): QueuedScan[] {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    return Array.isArray(q) ? (q as QueuedScan[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedScan[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* best-effort */
  }
}

/** Queue an offline admission (deduped by code so a re-scan doesn't double-enqueue). */
export function enqueueScan(scan: QueuedScan): void {
  const q = getPendingScans();
  if (q.some((s) => s.code === scan.code)) return;
  q.push(scan);
  writeQueue(q);
}

/** True when this code was already admitted locally and is still awaiting sync. */
export function isQueued(code: string): boolean {
  const c = normalizeCode(code);
  return getPendingScans().some((s) => s.code === c);
}

export function removeQueued(code: string): void {
  const c = normalizeCode(code);
  writeQueue(getPendingScans().filter((s) => s.code !== c));
}

export function pendingScanCount(): number {
  return getPendingScans().length;
}
