/**
 * Server-side publish-gate validator — mirror of the client `issues`/`blockers` useMemo in
 * src/pages/vendor/VendorCreateEvent.tsx (lines ~1015-1232). KEEP IN SYNC with that list.
 *
 * WHY: the client wizard blocks "Submit for approval" when required fields are unset, but the
 * events LIST (row + bulk "Submit for approval") and the raw API hit the submit endpoints
 * directly, bypassing the wizard. Before this, the server only checked hasSellableInventory,
 * so an incomplete event (no flyers / no venue / no or past date) could reach `pending`, get
 * admin-approved, and go LIVE broken for buyers (Elio renders a NULL date as "Jan 01 1970",
 * strips venue/directions, and the ticket is still buyable). This is the authoritative gate:
 * a DRAFT may be incomplete (only a title is needed to save), but PUBLISH is blocked here.
 *
 * Returns a deduped string[] of human blockers (empty = publishable). Reads ONLY the parsed
 * wizard object (server parseWizard shape) plus small PURE helpers ported byte-faithfully from
 * the client libs (wizardPassMode.ts, seatMap.ts) so real + demo backends stay identical.
 *
 * Guestlist limits are intentionally NOT re-checked here: enforceGuestlistLimits() already
 * throws on every create/update (organizerRoutes.js) so a saved event's guestlist is always
 * within limits by submit time.
 */

const PASS_MIN_DAYS = 2;
const PASS_MAX_DAYS = 10;
const DEFAULT_BUNDLE_TYPES = [{ id: 'full-pass', label: 'Full Pass' }];
// Q394: require a real description before publish, kept simple per owner's note (one length floor).
const MIN_DESCRIPTION_LENGTH = 200;

/* ---- pure helpers ported from src/lib/wizardPassMode.ts (keep in sync) ---- */

function resolvePassSticky(sticky, legacyFullPassOnly) {
  if (sticky && typeof sticky === 'object') {
    return { tickets: Boolean(sticky.tickets), seats: Boolean(sticky.seats), tables: Boolean(sticky.tables) };
  }
  if (legacyFullPassOnly) return { tickets: true, seats: true, tables: true };
  return { tickets: false, seats: false, tables: false };
}

function clampPassDays(n) {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v)) return PASS_MIN_DAYS;
  return Math.min(PASS_MAX_DAYS, Math.max(PASS_MIN_DAYS, v));
}

function passBundleTypesOf(w) {
  return Array.isArray(w?.passBundleTypes) && w.passBundleTypes.length > 0 ? w.passBundleTypes : DEFAULT_BUNDLE_TYPES;
}

function listPassDayGroups(passDays) {
  const n = clampPassDays(passDays);
  return Array.from({ length: n }, (_, i) => `day-${i + 1}`);
}

function listPassTicketGroups(passDays, stickyTickets, bundleTypes) {
  const bundleIds = bundleTypes.map((b) => b.id);
  if (stickyTickets) return bundleIds;
  return [...listPassDayGroups(passDays), ...bundleIds];
}

function passGroupLabel(group, bundleTypes) {
  const bundle = bundleTypes.find((b) => b.id === group);
  if (bundle) return bundle.label;
  const day = Number(String(group).replace('day-', ''));
  return Number.isFinite(day) ? `Day ${day}` : String(group);
}

function ticketsForPassGroup(tickets, group) {
  return tickets.filter((t) => t.passGroup === group);
}

/* ---- pure helpers ported from src/lib/seatMap.ts (keep in sync) ---- */

function elementCapacity(el) {
  if (!el || typeof el !== 'object') return 0;
  switch (el.type) {
    case 'seatRows':
      return Math.max(0, (Number(el.rows) || 0) * (Number(el.cols) || 0) - (Array.isArray(el.skip) ? el.skip.length : 0));
    case 'table':
      return Math.max(0, Math.floor(Number(el.seats) || 0));
    case 'zone':
      return Math.max(0, Math.floor(Number(el.capacity) || 0));
    default:
      return 0;
  }
}

/** Total attendees a seat-map snapshot holds (mirrors seatMap.ts mapTotals().total). */
function seatMapTotal(map) {
  const els = Array.isArray(map?.elements) ? map.elements : [];
  return els.reduce((s, el) => s + elementCapacity(el), 0);
}

/** AUD53: true if the map has at least one priced seatRows block with buyable capacity — an
 *  empty/unpriced map must not pass the gate (mirrors wizardPublishBlockers.ts hasBuyableSeats).
 *  Zones/tables are a separate open question (AUD52); this only covers seatRows for now. */
function hasBuyableSeats(map) {
  const els = Array.isArray(map?.elements) ? map.elements : [];
  return els.some(
    (el) =>
      el?.type === 'seatRows' &&
      !!el.categoryId &&
      (Number(el.rows) || 0) * (Number(el.cols) || 0) - (Array.isArray(el.skip) ? el.skip.length : 0) > 0
  );
}

/* ---- ticket helpers (mirror server organizerRoutes.js wizardTickets/ticketLiveOnSite) ---- */

function wizardTickets(w) {
  const t = w?.tickets || w?.step5?.tickets || [];
  return Array.isArray(t) ? t : [];
}

function ticketLiveOnSite(t) {
  return t?.liveOnSite !== false;
}

/** Local `${date}T${time}` moment (no 'Z'), exactly like the client. Returns a valid Date or null. */
function parseMoment(date, time) {
  if (!date) return null;
  const d = new Date(`${date}T${time || '00:00'}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {object} wizard - parsed wizard_json
 * @param {{ now?: number, allowPastStart?: boolean }} [opts]
 *   allowPastStart: skip the "date can't be in the past" rule (re-approving an already-live
 *   event whose start is imminent/just-passed must not be wrongly blocked).
 * @returns {string[]} deduped blockers, empty when the event may be published.
 */
export function eventPublishBlockers(wizard, opts = {}) {
  const w = wizard && typeof wizard === 'object' ? wizard : {};
  const now = typeof opts.now === 'number' ? opts.now : Date.now();
  const allowPastStart = opts.allowPastStart === true;
  const out = [];
  const push = (message) => out.push(message);

  const basics = w.basics || {};
  const dv = w.dateVenue || {};
  const capacity = w.capacity || {};
  const media = w.media || {};
  const ticketingMode = w.ticketingMode;
  const passMode = w.passMode === true;
  const sticky = resolvePassSticky(w.passSticky, w.fullPassOnly);
  const bundleTypes = passBundleTypesOf(w);
  const tickets = wizardTickets(w);
  const overall = Number(capacity.overall);

  // ── Basics / date / venue ──
  if (!String(basics.title ?? '').trim()) push('Event title is required');
  if (String(basics.description ?? '').trim().length < MIN_DESCRIPTION_LENGTH) {
    push(`Event description needs at least ${MIN_DESCRIPTION_LENGTH} characters`);
  }
  if (!dv.startDate) push('Start date is required');
  if (!dv.startTime) push('Start time is required');
  if (!String(dv.venue ?? '').trim()) push('Venue is required');

  const validStart = parseMoment(dv.startDate, dv.startTime);
  const validEnd = dv.endDate ? parseMoment(dv.endDate, dv.endTime || dv.startTime || '23:59') : null;
  if (validStart && validEnd && validEnd.getTime() <= validStart.getTime()) {
    // Client flags endDate + endTime with the same message; deduped to one.
    push('Event end must be after the start');
  }
  if (!allowPastStart && validStart && validStart.getTime() < now) {
    push("Event date can't be in the past");
  }

  // Per-ticket sale windows (inverted window silently unsellable). Natural no-op in seat-map mode.
  for (const tk of tickets) {
    if (tk?.salesStart && tk?.salesEnd) {
      const ts = new Date(tk.salesStart).getTime();
      const te = new Date(tk.salesEnd).getTime();
      if (Number.isFinite(ts) && Number.isFinite(te) && te <= ts) {
        push(`"${tk.name || 'Ticket'}": sales end must be after sales start`);
      }
    }
  }

  // ── Capacity ──
  if (!(overall > 0)) push('Overall capacity must be at least 1');
  if (!(Number(capacity.limitPerType) > 0)) push('Limit per ticket type must be at least 1');
  if (capacity.salesWindowStart && capacity.salesWindowEnd) {
    const so = new Date(capacity.salesWindowStart).getTime();
    const sc = new Date(capacity.salesWindowEnd).getTime();
    if (Number.isFinite(so) && Number.isFinite(sc) && sc <= so) push('Sales close must be after sales open');
  }
  const eventEnd = validEnd ?? validStart;
  if (capacity.salesWindowEnd && eventEnd) {
    const sc = new Date(capacity.salesWindowEnd).getTime();
    if (Number.isFinite(sc) && sc > eventEnd.getTime()) push('Sales window must close by the time the event ends');
  }

  // ── Pass mode structural ──
  if (passMode && Number(w.passDays) < PASS_MIN_DAYS) push(`Multi-day pass needs at least ${PASS_MIN_DAYS} days`);
  if (passMode) {
    bundleTypes.forEach((b, i) => {
      if (!String(b?.label ?? '').trim()) push(`Pass type ${i + 1}: name is required`);
    });
  }

  // ── Seat maps ──
  const needsPerDaySeatMaps = passMode && !sticky.seats && ticketingMode !== 'normal';
  const needsSingleSeatMap = !passMode || sticky.seats;
  if (needsSingleSeatMap && ticketingMode !== 'normal' && !w.seatMapId) {
    push('Link a seat map before submitting');
  }
  if (needsPerDaySeatMaps) {
    const maps = w.passDaySeatMaps || {};
    listPassDayGroups(w.passDays).forEach((g) => {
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
  if (needsSingleSeatMap && ticketingMode !== 'normal' && w.seatMap) {
    if (!hasBuyableSeats(w.seatMap)) {
      push('Seat map has no priced seats — add priced seats before submitting.');
    }
    const mapTotal = seatMapTotal(w.seatMap);
    if (overall > 0 && mapTotal > overall) {
      push(`Seat map holds ${mapTotal} attendees, over overall event capacity of ${overall}`);
    }
  }

  // ── Tickets (seat-map-only events have no Tickets step) ──
  if (ticketingMode !== 'seat-map') {
    tickets.forEach((t, i) => {
      const label = String(t.name ?? '').trim() || `Ticket ${i + 1}`;
      if (!String(t.name ?? '').trim()) push(`Ticket ${i + 1}: name is required`);
      if (!(Number(t.price) >= 0)) push(`${label}: price can't be negative`);
      if (!(Number(t.capacity) > 0)) push(`${label}: capacity must be at least 1`);
      if (t.visibility === 'password' && !String(t.password ?? '').trim()) {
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
      listPassTicketGroups(w.passDays, false, bundleTypes).forEach((group) => {
        if (ticketsForPassGroup(tickets, group).length === 0) {
          push(`${passGroupLabel(group, bundleTypes)}: add at least one ticket type`);
        }
      });
    }
    const sellableTickets = tickets.filter((t) => (Number(t.capacity) || 0) > 0 && ticketLiveOnSite(t));
    if (!sellableTickets.length) {
      if (tickets.some((t) => (Number(t.capacity) || 0) > 0)) {
        push('At least one ticket type must be live on site to sell inventory');
      } else {
        push('At least one sellable ticket type with capacity is required');
      }
    }
  }

  // ── Media flyers (all four required — a missing flyer degrades the storefront card/banner) ──
  if (!String(media.cardDesktop ?? '').trim()) push('Upcoming events card — desktop flyer is required');
  if (!String(media.cardMobile ?? '').trim()) push('Upcoming events card — mobile flyer is required');
  if (!String(media.bannerDesktop ?? '').trim()) push('Event page banner — desktop flyer is required');
  if (!String(media.bannerMobile ?? '').trim()) push('Event page banner — mobile flyer is required');

  // ── PR links ──
  const prLinks = Array.isArray(w.prLinks) ? w.prLinks : [];
  prLinks.forEach((p, i) => {
    const commission = Number(p?.commission);
    if (commission < 0 || commission > 100) push(`PR row ${i + 1}: commission must be between 0 and 100`);
    const hasTickets = (Array.isArray(p?.ticketTypes) ? p.ticketTypes : []).some((t) => Number(t?.qty) > 0);
    if (hasTickets && !String(p?.name ?? '').trim()) push(`PR row ${i + 1}: name is required when ticket types are attached`);
  });
  if (ticketingMode !== 'seat-map') {
    const prQtyByTicket = new Map();
    for (const p of prLinks) {
      for (const tt of (Array.isArray(p?.ticketTypes) ? p.ticketTypes : [])) {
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
  const seen = new Set();
  return out.filter((m) => (seen.has(m) ? false : (seen.add(m), true)));
}
