/** Shared wizard ticket-type helpers (create wizard + event detail). */

export interface WizardTicketType {
  id: string;
  name: string;
  price: number;
  capacity: number;
  description?: string;
  visibility: "public" | "hidden" | "password";
  salesStart?: string;
  salesEnd?: string;
  copiedFrom?: string;
  password?: string;
  minPerOrder?: number;
  /** Per-type MAX purchase override; falls back to event-level capacity.limitPerType when unset. */
  maxPerOrder?: number;
  installments?: { enabled?: boolean; depositPct?: number; count?: number; cadenceDays?: number; graceDays?: number };
  /** Q55: organizer-set early-bird/sale price. Active only when saleActive is true AND salePrice is
   *  a real discount (>0 and < price) — while active, checkout blocks promo codes on this tier. */
  saleActive?: boolean;
  salePrice?: number;
  /** When true, type is synced to the public storefront (if visibility is public). */
  liveOnSite?: boolean;
  /** Pass mode: `day-${number}` block or a PassBundleType.id (see wizardPassMode.ts). */
  passGroup?: string;
  /** Set on entries compiled from a priced seat-map zone (see compileZoneTicketTypes server-side) —
   * these belong to the Seats tab, not the plain Tickets tab; never read by money code. */
  kind?: "zone";
  sourceElementId?: string;
}

export function ticketLiveOnSite(t: Pick<WizardTicketType, "liveOnSite">): boolean {
  return t.liveOnSite !== false;
}

/** Legacy wizards without liveOnSite: only the first type is live; explicit flags win. */
export function normalizeTicketLiveFlags(tickets: WizardTicketType[]): WizardTicketType[] {
  if (!tickets.length) return tickets;
  const hasExplicit = tickets.some((t) => t.liveOnSite === true || t.liveOnSite === false);
  if (hasExplicit) return tickets;
  return tickets.map((t, i) => ({ ...t, liveOnSite: i === 0 }));
}

export function createWizardTicket(partial?: Partial<WizardTicketType>): WizardTicketType {
  const id = partial?.id ?? Date.now().toString();
  return {
    id,
    name: partial?.name ?? "",
    price: partial?.price ?? 0,
    capacity: partial?.capacity ?? 0,
    description: partial?.description ?? "",
    visibility: partial?.visibility ?? "public",
    salesStart: partial?.salesStart ?? "",
    salesEnd: partial?.salesEnd ?? "",
    liveOnSite: partial?.liveOnSite ?? false,
    ...partial,
    id,
  };
}

export function defaultStarterTickets(): WizardTicketType[] {
  return [createWizardTicket({ id: "1", liveOnSite: true })];
}

export type EventTicketingMode = "normal" | "seat-map" | "both" | "pass";

/** Prefer DB ticketing_mode; fall back to wizard.ticketingMode when unset. */
export function resolveEventTicketingMode(
  dbMode?: string | null,
  wizardMode?: unknown,
): EventTicketingMode {
  if (dbMode === "seat-map" || dbMode === "both" || dbMode === "pass") return dbMode;
  if (wizardMode === "seat-map" || wizardMode === "both" || wizardMode === "normal") return wizardMode;
  return "normal";
}

export function showTicketsTabForMode(mode: EventTicketingMode): boolean {
  return mode === "normal" || mode === "both" || mode === "pass";
}

export function showSeatsTabForMode(mode: EventTicketingMode): boolean {
  return mode === "seat-map" || mode === "both";
}
