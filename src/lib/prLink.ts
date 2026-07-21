import type { PrLink } from "@/services/organizerApi";
import { fmtNumber } from "@/lib/format";

/** True when the link has ticket inventory (allocations or explicit quota). */
export function prLinkHasInventory(l: PrLink): boolean {
  return (l.ticketTypes?.length ?? 0) > 0 || l.quota > 0;
}

/** Capacity bar max — quota is kept in sync with active allocation qty on the server. */
export function prLinkCapacity(l: PrLink): number {
  if (l.quota > 0) return l.quota;
  return l.ticketTypes?.reduce((s, t) => s + t.qty, 0) ?? 0;
}

export function prLinkSoldDisplay(l: PrLink): string {
  const cap = prLinkCapacity(l);
  if (cap > 0) return `${fmtNumber(l.sold)} / ${fmtNumber(cap)}`;
  if (l.sold > 0) return `${fmtNumber(l.sold)} sold`;
  if (!prLinkHasInventory(l)) return "No inventory attached";
  return `${fmtNumber(l.sold)} sold`;
}
