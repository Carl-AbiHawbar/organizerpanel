/** Multi-day pass mode helpers (create wizard + event detail). */

import type { SeatMap } from "@/lib/seatMap";
import { createWizardTicket, type WizardTicketType } from "@/lib/wizardTickets";

/** `day-${number}` (a calendar day of the event) or a `PassBundleType.id` (an organizer-defined bundle). */
export type PassGroup = string;

export interface PassStickyFlags {
  tickets: boolean;
  seats: boolean;
  tables: boolean;
}

export const DEFAULT_PASS_STICKY: PassStickyFlags = { tickets: false, seats: false, tables: false };

export function resolvePassSticky(
  sticky?: Partial<PassStickyFlags> | null,
  legacyFullPassOnly?: boolean
): PassStickyFlags {
  if (sticky && typeof sticky === "object") {
    return {
      tickets: Boolean(sticky.tickets),
      seats: Boolean(sticky.seats),
      tables: Boolean(sticky.tables),
    };
  }
  if (legacyFullPassOnly) return { tickets: true, seats: true, tables: true };
  return { ...DEFAULT_PASS_STICKY };
}

/** Legacy wizard key — true when all three sticky flags are on. */
export function legacyFullPassOnly(sticky: PassStickyFlags): boolean {
  return sticky.tickets && sticky.seats && sticky.tables;
}

export interface PassDaySeatMap {
  seatMapId?: string;
  seatMapName?: string;
  seatMap?: SeatMap;
}

/**
 * An organizer-defined "bundle" pass type — a sellable pass that isn't tied to one calendar day
 * (Full Pass = all days; an organizer can rename it and/or add siblings like "Camping", "Weekend").
 * `id` is a stable slug generated once at creation (tickets tag themselves with it via `passGroup`);
 * `label` is freely organizer-editable at any time and never re-derives `id`.
 */
export interface PassBundleType {
  id: string;
  label: string;
}

export const DEFAULT_BUNDLE_ID = "full-pass";
/**
 * Sentinel default label. Tazaker-Elio's TicketDetails.tsx compares an incoming bundle's label
 * against this EXACT literal to decide whether to show its own localized "Full pass" string (ar/fr)
 * or the organizer's custom text — keep both literals byte-identical (no shared import across repos).
 */
export const DEFAULT_BUNDLE_LABEL = "Full Pass";
/** Same cross-repo-sentinel deal as DEFAULT_BUNDLE_LABEL, for the single-day toggle's label. */
export const DEFAULT_DAY_MODE_LABEL = "Single Day";

export const PASS_MAX_BUNDLE_TYPES = 6;

export function defaultPassBundleTypes(): PassBundleType[] {
  return [{ id: DEFAULT_BUNDLE_ID, label: DEFAULT_BUNDLE_LABEL }];
}

export const PASS_MIN_DAYS = 2;
export const PASS_MAX_DAYS = 10;

export function clampPassDays(n: unknown): number {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v)) return PASS_MIN_DAYS;
  return Math.min(PASS_MAX_DAYS, Math.max(PASS_MIN_DAYS, v));
}

/**
 * Per-calendar-day custom label, keyed by day `PassGroup` id (`day-1`, `day-2`, ...). Sparse —
 * a day missing from the map falls back to the default `Day ${n}` (localized by Elio). Same
 * organizer-editable-text idea as `PassBundleType.label`, just keyed by day instead of bundle id.
 */
export type PassDayLabels = Record<string, string>;

export const PASS_DAY_LABEL_MAX_LEN = 30;

export function defaultPassDayLabels(): PassDayLabels {
  return {};
}

/** Rename (or, on empty input, clear back to default) a single day's label; others are untouched. */
export function renamePassDayLabel(dayLabels: PassDayLabels, day: PassGroup, label: string): PassDayLabels {
  const trimmed = label.trim().slice(0, PASS_DAY_LABEL_MAX_LEN);
  if (!trimmed) {
    const next = { ...dayLabels };
    delete next[day];
    return next;
  }
  return { ...dayLabels, [day]: trimmed };
}

export function passGroupLabel(
  group: PassGroup,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes(),
  dayLabels: PassDayLabels = defaultPassDayLabels()
): string {
  const bundle = bundleTypes.find((b) => b.id === group);
  if (bundle) return bundle.label;
  if (dayLabels[group]?.trim()) return dayLabels[group];
  const day = Number(group.replace("day-", ""));
  return Number.isFinite(day) ? `Day ${day}` : group;
}

export function listPassDayGroups(passDays: number): PassGroup[] {
  const n = clampPassDays(passDays);
  return Array.from({ length: n }, (_, i) => `day-${i + 1}`);
}

export function listPassTicketGroups(
  passDays: number,
  stickyTickets = false,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes()
): PassGroup[] {
  const bundleIds = bundleTypes.map((b) => b.id);
  if (stickyTickets) return bundleIds;
  return [...listPassDayGroups(passDays), ...bundleIds];
}

export function isPassGroup(
  value: unknown,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes()
): value is PassGroup {
  if (typeof value !== "string") return false;
  if (bundleTypes.some((b) => b.id === value)) return true;
  if (!value.startsWith("day-")) return false;
  const day = Number(value.slice(4));
  return Number.isFinite(day) && day >= 1 && day <= PASS_MAX_DAYS;
}

export function passGroupDayKey(day: number): PassGroup {
  return `day-${day}`;
}

/** Slug a stable bundle id from an organizer-typed label; "day-" is reserved for day groups. */
export function slugifyBundleId(label: string, existingIds: Iterable<string>): string {
  const existing = new Set(existingIds);
  let base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  if (!base || base.startsWith("day-")) base = base ? `pass-${base}` : "pass";
  let id = base;
  let n = 2;
  while (existing.has(id)) id = `${base}-${n++}`;
  return id;
}

/** Add a new organizer-defined bundle type (e.g. "Camping"). No-op past PASS_MAX_BUNDLE_TYPES. */
export function addPassBundleType(bundleTypes: PassBundleType[], label = "New Pass"): PassBundleType[] {
  if (bundleTypes.length >= PASS_MAX_BUNDLE_TYPES) return bundleTypes;
  const trimmed = label.trim() || "New Pass";
  const id = slugifyBundleId(trimmed, bundleTypes.map((b) => b.id));
  return [...bundleTypes, { id, label: trimmed }];
}

/** Rename a bundle type's display label; its id (and any tickets tagged with it) stay stable. */
export function renamePassBundleType(bundleTypes: PassBundleType[], id: string, label: string): PassBundleType[] {
  return bundleTypes.map((b) => (b.id === id ? { ...b, label } : b));
}

/** Never drops the last remaining bundle type — a pass event always needs at least one bundle option. */
export function removePassBundleType(bundleTypes: PassBundleType[], id: string): PassBundleType[] {
  if (bundleTypes.length <= 1) return bundleTypes;
  return bundleTypes.filter((b) => b.id !== id);
}

/** Starter ticket for a pass day block or a bundle type. */
export function createPassDayStarterTicket(
  group: PassGroup,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes(),
  dayNum?: number
): WizardTicketType {
  const bundle = bundleTypes.find((b) => b.id === group);
  if (bundle) {
    return createWizardTicket({
      name: group === DEFAULT_BUNDLE_ID ? "Full Pass (All Days)" : `${bundle.label} (All Days)`,
      price: 0,
      capacity: 50,
      passGroup: group,
      liveOnSite: false,
    });
  }
  const day = dayNum ?? Number(group.replace("day-", ""));
  return createWizardTicket({
    name: Number.isFinite(day) ? `Day ${day} — General Admission` : "Day ticket",
    price: 50,
    capacity: 100,
    passGroup: group,
    liveOnSite: day === 1,
  });
}

/** Ensure every day block (+ each bundle type when not sticky) has at least one ticket type. */
export function ensurePassDayTickets(
  tickets: WizardTicketType[],
  passDays: number,
  stickyTickets = false,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes()
): WizardTicketType[] {
  const days = clampPassDays(passDays);
  let result = [...tickets];
  for (const group of listPassTicketGroups(days, stickyTickets, bundleTypes)) {
    if (!result.some((t) => t.passGroup === group)) {
      const dayNum = group.startsWith("day-") ? Number(group.replace("day-", "")) : undefined;
      result.push(createPassDayStarterTicket(group, bundleTypes, dayNum));
    }
  }
  return result;
}

/** Calendar span between start/end dates (inclusive), clamped to pass limits. */
export function suggestPassDaysFromDates(startDate: string, endDate: string): number | null {
  if (!startDate?.trim() || !endDate?.trim()) return null;
  const start = new Date(`${startDate.trim()}T12:00:00`);
  const end = new Date(`${endDate.trim()}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
  const span = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (span < PASS_MIN_DAYS) return null;
  return clampPassDays(span);
}

/** Assign flat legacy tickets to Day 1 + seed missing day/bundle blocks when enabling pass mode. */
export function normalizePassTickets(
  tickets: WizardTicketType[],
  passDays: number,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes()
): WizardTicketType[] {
  const days = clampPassDays(passDays);
  const normalized = tickets.map((t) => {
    if (isPassGroup(t.passGroup, bundleTypes)) return t;
    return { ...t, passGroup: passGroupDayKey(1) };
  });
  return ensurePassDayTickets(normalized, days, false, bundleTypes);
}

/** Strip pass grouping when pass mode is turned off. */
export function stripPassGroups(tickets: WizardTicketType[]): WizardTicketType[] {
  return tickets.map(({ passGroup: _pg, ...t }) => t);
}

/** Drop tickets tied to removed day blocks/bundle types; trim per-day seat map keys. */
export function trimPassDays(
  passDays: number,
  tickets: WizardTicketType[],
  seatMaps: Record<string, PassDaySeatMap>,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes()
): { tickets: WizardTicketType[]; seatMaps: Record<string, PassDaySeatMap> } {
  const allowed = new Set(listPassTicketGroups(passDays, false, bundleTypes));
  const nextTickets = tickets.filter((t) => !t.passGroup || allowed.has(t.passGroup));
  const nextMaps: Record<string, PassDaySeatMap> = {};
  for (const g of listPassDayGroups(passDays)) {
    if (seatMaps[g]) nextMaps[g] = seatMaps[g];
  }
  return { tickets: nextTickets, seatMaps: nextMaps };
}

export function ticketsForPassGroup(tickets: WizardTicketType[], group: PassGroup): WizardTicketType[] {
  return tickets.filter((t) => t.passGroup === group);
}

export function passGroupTicketLabel(
  t: WizardTicketType,
  bundleTypes: PassBundleType[] = defaultPassBundleTypes(),
  dayLabels: PassDayLabels = defaultPassDayLabels()
): string {
  if (!t.passGroup) return "";
  return passGroupLabel(t.passGroup, bundleTypes, dayLabels);
}
