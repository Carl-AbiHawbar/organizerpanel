/** GET /organizers row shape (camelCase from server). */
export type OrganizerLogoRow = {
  name: string;
  logoUrl?: string | null;
  logo_url?: string | null;
};

/**
 * Fills `organizerAvatar` (path/URL for {@link getEventImage}) when `organizer` matches an entry from GET /organizers.
 */
export function mergeOrganizerAvatarsIntoEvents<T extends { organizer?: string; organizerAvatar?: string }>(
  events: T[],
  organizers: OrganizerLogoRow[]
): T[] {
  const pathByOrganizerName = new Map<string, string>();
  for (const o of organizers) {
    const key = o.name.trim().toLowerCase();
    const raw = (o.logoUrl ?? o.logo_url)?.trim();
    if (raw) pathByOrganizerName.set(key, raw);
  }

  return events.map((e) => {
    const name = e.organizer?.trim();
    if (!name) return e;
    if (e.organizerAvatar?.trim()) return e;
    const path = pathByOrganizerName.get(name.toLowerCase());
    return path ? { ...e, organizerAvatar: path } : e;
  });
}
