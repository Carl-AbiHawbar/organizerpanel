/**
 * Canonical publish-gate validator — a faithful mirror of the wizard's `issues`/`blockers`
 * useMemo in src/pages/vendor/VendorCreateEvent.tsx (lines ~1015-1232), extracted so the demo
 * backend (organizerDemoBackend.ts) enforces the SAME "cannot publish if a required field is
 * unset" rule the real API does. The real Node server keeps a byte-for-byte port at
 * server/src/wizardPublishBlockers.js — KEEP ALL THREE IN SYNC.
 *
 * A DRAFT may be incomplete (only a title is needed to save); PUBLISH/submit-for-approval is
 * blocked until every required field is set. Returns a deduped string[] (empty = publishable).
 *
 * Guestlist limits are intentionally NOT re-checked here — enforceGuestlistLimits already runs
 * on every create/update, so a saved event's guestlist is always within limits by submit time.
 */

import {
  resolvePassSticky,
  clampPassDays,
  listPassDayGroups,
  listPassTicketGroups,
  passGroupLabel,
  ticketsForPassGroup,
  PASS_MIN_DAYS,
  type PassBundleType,
  type PassStickyFlags,
} from "@/lib/wizardPassMode";
import { elementCapacity, type SeatMap, type SeatMapElement } from "@/lib/seatMap";
import { ticketLiveOnSite, type WizardTicketType } from "@/lib/wizardTickets";

type LooseWizard = Record<string, unknown>;

const DEFAULT_BUNDLE_TYPES: PassBundleType[] = [{ id: "full-pass", label: "Full Pass" }];
// Q394: require a real description before publish, kept simple per owner's note (one length floor).
const MIN_DESCRIPTION_LENGTH = 200;

function wizardTickets(w: LooseWizard): WizardTicketType[] {
  const t = (w.tickets ?? (w.step5 as LooseWizard | undefined)?.tickets) as unknown;
  return Array.isArray(t) ? (t as WizardTicketType[]) : [];
}

function seatMapTotal(map: unknown): number {
  const els = (map as SeatMap | undefined)?.elements;
  return Array.isArray(els) ? els.reduce((s, el) => s + elementCapacity(el as SeatMapElement), 0) : 0;
}

// AUD53: a linked seat map with no elements, or none with a priced seatRows block, sells zero
// tickets — without this the upper-bound check above is the ONLY seat-map validation, so an
// empty/unpriced map passes the gate and ships a live, unbuyable event. Zones/tables are a
// separate open question (AUD52 — priced GA zones); this only covers seatRows for now.
function hasBuyableSeats(map: unknown): boolean {
  const els = (map as SeatMap | undefined)?.elements;
  return (
    Array.isArray(els) &&
    els.some(
      (el) =>
        el.type === "seatRows" &&
        !!el.categoryId &&
        (Number(el.rows) || 0) * (Number(el.cols) || 0) - (Array.isArray(el.skip) ? el.skip.length : 0) > 0
    )
  );
}

function parseMoment(date?: string, time?: string): Date | null {
  if (!date) return null;
  const d = new Date(`${date}T${time || "00:00"}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface PublishGateOptions {
  now?: number;
  /** Skip the "date can't be in the past" rule (re-approving an already-live event). */
  allowPastStart?: boolean;
}

export function eventPublishBlockers(wizard: LooseWizard | null | undefined, opts: PublishGateOptions = {}): string[] {
  const w: LooseWizard = wizard && typeof wizard === "object" ? wizard : {};
  const now = typeof opts.now === "number" ? opts.now : Date.now();
  const allowPastStart = opts.allowPastStart === true;
  const out: string[] = [];
  const push = (m: string) => out.push(m);

  const basics = (w.basics ?? {}) as { title?: string; description?: string };
  const dv = (w.dateVenue ?? {}) as Record<string, string>;
  const capacity = (w.capacity ?? {}) as Record<string, unknown>;
  const media = (w.media ?? {}) as Record<string, string>;
  const ticketingMode = w.ticketingMode as string | undefined;
  const passMode = w.passMode === true;
  const sticky: PassStickyFlags = resolvePassSticky(
    w.passSticky as Partial<PassStickyFlags> | null | undefined,
    w.fullPassOnly as boolean | undefined
  );
  const bundleTypes =
    Array.isArray(w.passBundleTypes) && (w.passBundleTypes as PassBundleType[]).length > 0
      ? (w.passBundleTypes as PassBundleType[])
      : DEFAULT_BUNDLE_TYPES;
  const tickets = wizardTickets(w);
  const overall = Number(capacity.overall);

  // ── Basics / date / venue ──
  if (!String(basics.title ?? "").trim()) push("Event title is required");
  if (String(basics.description ?? "").trim().length < MIN_DESCRIPTION_LENGTH) {
    push(`Event description needs at least ${MIN_DESCRIPTION_LENGTH} characters`);
  }
  if (!dv.startDate) push("Start date is required");
  if (!dv.startTime) push("Start time is required");
  if (!String(dv.venue ?? "").trim()) push("Venue is required");

  const validStart = parseMoment(dv.startDate, dv.startTime);
  const validEnd = dv.endDate ? parseMoment(dv.endDate, dv.endTime || dv.startTime || "23:59") : null;
  if (validStart && validEnd && validEnd.getTime() <= validStart.getTime()) {
    push("Event end must be after the start");
  }
  if (!allowPastStart && validStart && validStart.getTime() < now) {
    push("Event date can't be in the past");
  }

  for (const tk of tickets) {
    if (tk?.salesStart && tk?.salesEnd) {
      const ts = new Date(tk.salesStart).getTime();
      const te = new Date(tk.salesEnd).getTime();
      if (Number.isFinite(ts) && Number.isFinite(te) && te <= ts) {
        push(`"${tk.name || "Ticket"}": sales end must be after sales start`);
      }
    }
  }

  // ── Capacity ──
  if (!(overall > 0)) push("Overall capacity must be at least 1");
  if (!(Number(capacity.limitPerType) > 0)) push("Limit per ticket type must be at least 1");
  if (capacity.salesWindowStart && capacity.salesWindowEnd) {
    const so = new Date(capacity.salesWindowStart as string).getTime();
    const sc = new Date(capacity.salesWindowEnd as string).getTime();
    if (Number.isFinite(so) && Number.isFinite(sc) && sc <= so) push("Sales close must be after sales open");
  }
  const eventEnd = validEnd ?? validStart;
  if (capacity.salesWindowEnd && eventEnd) {
    const sc = new Date(capacity.salesWindowEnd as string).getTime();
    if (Number.isFinite(sc) && sc > eventEnd.getTime()) push("Sales window must close by the time the event ends");
  }

  // ── Pass mode structural ──
  if (passMode && Number(w.passDays) < PASS_MIN_DAYS) push(`Multi-day pass needs at least ${PASS_MIN_DAYS} days`);
  if (passMode) {
    bundleTypes.forEach((b, i) => {
      if (!String(b?.label ?? "").trim()) push(`Pass type ${i + 1}: name is required`);
    });
  }

  // ── Seat maps ──
  const needsPerDaySeatMaps = passMode && !sticky.seats && ticketingMode !== "normal";
  const needsSingleSeatMap = !passMode || sticky.seats;
  if (needsSingleSeatMap && ticketingMode !== "normal" && !w.seatMapId) {
    push("Link a seat map before submitting");
  }
  if (needsPerDaySeatMaps) {
    const maps = (w.passDaySeatMaps ?? {}) as Record<string, { seatMapId?: string; seatMap?: SeatMap }>;
    listPassDayGroups(w.passDays as number).forEach((g) => {
      const linked = maps[g]?.seatMapId;
      if (!linked) {
        push(`${passGroupLabel(g, bundleTypes)}: link a seat map`);
      } else {
        const snap = maps[g]?.seatMap;
        if (snap && !hasBuyableSeats(snap)) {
          push(`${passGroupLabel(g, bundleTypes)}: seat map has no priced seats — add priced seats before submitting.`);
        }
        if (snap && overall > 0 && seatMapTotal(snap) > overall) {
          push(`${passGroupLabel(g, bundleTypes)} seat map exceeds overall capacity`);
        }
      }
    });
  }
  if (needsSingleSeatMap && ticketingMode !== "normal" && w.seatMap) {
    if (!hasBuyableSeats(w.seatMap)) {
      push("Seat map has no priced seats — add priced seats before submitting.");
    }
    const mapTotal = seatMapTotal(w.seatMap);
    if (overall > 0 && mapTotal > overall) {
      push(`Seat map holds ${mapTotal} attendees, over overall event capacity of ${overall}`);
    }
  }

  // ── Tickets (seat-map-only events have no Tickets step) ──
  if (ticketingMode !== "seat-map") {
    tickets.forEach((t, i) => {
      const label = String(t.name ?? "").trim() || `Ticket ${i + 1}`;
      if (!String(t.name ?? "").trim()) push(`Ticket ${i + 1}: name is required`);
      if (!(Number(t.price) >= 0)) push(`${label}: price can't be negative`);
      if (!(Number(t.capacity) > 0)) push(`${label}: capacity must be at least 1`);
      if (t.visibility === "password" && !String(t.password ?? "").trim()) {
        push(`${label}: password is required for password-protected tickets`);
      }
      if (t.minPerOrder != null && Number(t.minPerOrder) < 1) {
        push(`${label}: min per order must be at least 1`);
      }
    });
    const ticketCapSum = tickets.reduce((s, t) => s + (Number(t.capacity) || 0), 0);
    if (overall > 0 && ticketCapSum > overall) {
      push(`Ticket capacities total ${ticketCapSum}, over the overall capacity of ${overall}`);
    }
    if (passMode && !sticky.tickets) {
      listPassTicketGroups(w.passDays as number, false, bundleTypes).forEach((group) => {
        if (ticketsForPassGroup(tickets, group).length === 0) {
          push(`${passGroupLabel(group, bundleTypes)}: add at least one ticket type`);
        }
      });
    }
    const sellableTickets = tickets.filter((t) => (Number(t.capacity) || 0) > 0 && ticketLiveOnSite(t));
    if (!sellableTickets.length) {
      if (tickets.some((t) => (Number(t.capacity) || 0) > 0)) {
        push("At least one ticket type must be live on site to sell inventory");
      } else {
        push("At least one sellable ticket type with capacity is required");
      }
    }
  }

  // ── Media flyers (all four required) ──
  if (!String(media.cardDesktop ?? "").trim()) push("Upcoming events card — desktop flyer is required");
  if (!String(media.cardMobile ?? "").trim()) push("Upcoming events card — mobile flyer is required");
  if (!String(media.bannerDesktop ?? "").trim()) push("Event page banner — desktop flyer is required");
  if (!String(media.bannerMobile ?? "").trim()) push("Event page banner — mobile flyer is required");

  // ── PR links ──
  const prLinks = Array.isArray(w.prLinks)
    ? (w.prLinks as { name?: string; commission?: number; ticketTypes?: { id?: string; qty?: number }[] }[])
    : [];
  prLinks.forEach((p, i) => {
    const commission = Number(p?.commission);
    if (commission < 0 || commission > 100) push(`PR row ${i + 1}: commission must be between 0 and 100`);
    const hasTickets = (Array.isArray(p?.ticketTypes) ? p.ticketTypes : []).some((t) => Number(t?.qty) > 0);
    if (hasTickets && !String(p?.name ?? "").trim()) push(`PR row ${i + 1}: name is required when ticket types are attached`);
  });
  if (ticketingMode !== "seat-map") {
    const prQtyByTicket = new Map<string, number>();
    for (const p of prLinks) {
      for (const tt of Array.isArray(p?.ticketTypes) ? p.ticketTypes! : []) {
        if (Number(tt?.qty) > 0) prQtyByTicket.set(String(tt.id), (prQtyByTicket.get(String(tt.id)) || 0) + Number(tt.qty));
      }
    }
    for (const t of tickets) {
      const prTotal = prQtyByTicket.get(String(t.id)) || 0;
      if (prTotal > (Number(t.capacity) || 0)) {
        push(`PR allocations for "${t.name}" total ${prTotal}, over capacity ${t.capacity}`);
      }
    }
  }

  // Dedupe by message, preserving first-seen order (mirrors client `blockers` useMemo).
  const seen = new Set<string>();
  return out.filter((m) => (seen.has(m) ? false : (seen.add(m), true)));
}
