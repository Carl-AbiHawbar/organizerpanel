/**
 * Shared formatting helpers for the organizer panel.
 * One implementation for money/dates/relative-time so every page renders the same way.
 */

const moneyFormatters = new Map<string, Intl.NumberFormat>();

/** "$1,248.50" — currency-aware; falls back to USD (the panel's historical default). */
export function fmtMoney(n: number | null | undefined, currency = "USD"): string {
  const value = Number.isFinite(Number(n)) ? Number(n) : 0;
  const code = (currency || "USD").toUpperCase();
  let nf = moneyFormatters.get(code);
  if (!nf) {
    try {
      nf = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: code,
        maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
      });
    } catch {
      nf = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
    }
    moneyFormatters.set(code, nf);
  }
  // Re-derive for integer/decimal switching without caching both variants.
  if (Number.isInteger(value)) {
    return nf.format(value).replace(/\.00$/, "");
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(value);
}

export function fmtNumber(n: number | null | undefined): string {
  return (Number.isFinite(Number(n)) ? Number(n) : 0).toLocaleString("en-US");
}

/** "+12.4%" / "-3%" — signed, 1 decimal max. */
export function fmtPct(n: number | null | undefined): string {
  const v = Number.isFinite(Number(n)) ? Number(n) : 0;
  const rounded = Number(v.toFixed(1));
  return `${rounded >= 0 ? "+" : ""}${rounded}%`;
}

export function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

function toDate(d: Date | string | number | null | undefined): Date | null {
  if (d == null || d === "") return null;
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Jun 11, 2026" */
export function fmtDate(d: Date | string | number | null | undefined): string {
  const date = toDate(d);
  return date ? date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
}

/** "Jun 11, 9:30 PM" */
export function fmtDateTime(d: Date | string | number | null | undefined): string {
  const date = toDate(d);
  return date
    ? date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "—";
}

/** "9:30 PM" */
export function fmtTime(d: Date | string | number | null | undefined): string {
  const date = toDate(d);
  return date ? date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "—";
}

/**
 * Compact relative label, bucketed so it never ticks like a clock:
 * "just now", "5m ago", "3h ago", "yesterday", then a short date.
 */
export function fmtTimeAgo(d: Date | string | number | null | undefined): string {
  const date = toDate(d);
  if (!date) return "";
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
