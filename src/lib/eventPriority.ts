/** Lower = higher priority on dashboards and operational lists. */
export function eventStatusPriority(status: string): number {
  switch (status) {
    case "live":
      return 0;
    case "pending":
      return 1;
    case "unpublished":
      return 2;
    case "draft":
      return 3;
    case "rejected":
      return 4;
    default:
      return 9;
  }
}

export function eventStartMs(date?: string | null): number {
  if (!date) return Number.MAX_SAFE_INTEGER;
  const t = new Date(date).getTime();
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}

/** Live events first, then soonest start date within the same status band. */
export function compareEventsLiveFirst(
  a: { status: string; date?: string | null },
  b: { status: string; date?: string | null },
): number {
  const band = eventStatusPriority(a.status) - eventStatusPriority(b.status);
  if (band !== 0) return band;
  return eventStartMs(a.date) - eventStartMs(b.date);
}

/** Dashboard "upcoming" strip: all live events + future (or undated) pending. */
export function isDashboardUpcomingEvent(
  event: { status: string; date?: string | null },
  todayStartMs: number,
): boolean {
  if (event.status === "live") return true;
  if (event.status !== "pending") return false;
  const t = eventStartMs(event.date);
  return t >= todayStartMs || t === Number.MAX_SAFE_INTEGER;
}

export type DashboardUpcomingEvent = {
  id: string;
  title: string;
  date: string;
  ticketsSold: number;
  capacity: number;
  status: string;
};

export function pickDashboardUpcomingEvents<
  T extends { id: string; title: string; date: string; ticketsSold: number; capacity: number; status: string },
>(events: T[], todayStartMs: number, limit = 5): T[] {
  return events
    .filter((e) => isDashboardUpcomingEvent(e, todayStartMs))
    .sort(compareEventsLiveFirst)
    .slice(0, limit);
}
