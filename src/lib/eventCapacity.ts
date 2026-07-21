/** Match VendorEventDetail: ticket-type sum when set, else stored / wizard overall capacity. */
export function eventDisplayCapacity(event: {
  capacity: number;
  wizard?: Record<string, unknown>;
}): number {
  const w = event.wizard ?? {};
  const tickets = Array.isArray((w as { tickets?: unknown }).tickets)
    ? ((w as { tickets: { capacity?: number }[] }).tickets)
    : [];
  const ticketSum = tickets.reduce((s, t) => s + Math.max(0, Number(t.capacity) || 0), 0);
  if (ticketSum > 0) return ticketSum;
  const stored = Math.max(0, Math.floor(Number(event.capacity) || 0));
  const overall = Math.max(
    0,
    Math.floor(Number((w as { capacity?: { overall?: number } }).capacity?.overall) || 0)
  );
  return stored || overall || 0;
}

export function formatEventCapacity(cap: number): string {
  return cap > 0 ? cap.toLocaleString("en-US") : "∞";
}
