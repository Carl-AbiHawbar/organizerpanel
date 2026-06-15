import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createOrganizerVenue,
  deleteOrganizerVenue,
  fetchOrganizerVenues,
  updateOrganizerVenue,
  type OrganizerVenue,
} from "@/services/organizerApi";

export interface VenueInput {
  name: string;
  address?: string;
  city?: string;
  lat?: number;
  lng?: number;
}

interface VenuesContextValue {
  venues: OrganizerVenue[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createVenue: (body: VenueInput) => Promise<OrganizerVenue>;
  updateVenue: (id: string, body: VenueInput) => Promise<void>;
  deleteVenue: (id: string) => Promise<void>;
}

const VenuesContext = createContext<VenuesContextValue | null>(null);

const byName = (a: OrganizerVenue, b: OrganizerVenue) => a.name.localeCompare(b.name);

/**
 * Single source of truth for the organizer's saved venues. Mounted once at the
 * vendor-layout level so every surface — the create-event wizard's picker, the
 * Events page manager, and the Settings library — reads the same list. Mutations
 * update local state optimistically, so an edit made in one place (even mid-wizard)
 * is reflected everywhere instantly without a reload.
 */
export function VenuesProvider({ children }: { children: ReactNode }) {
  const [venues, setVenues] = useState<OrganizerVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await fetchOrganizerVenues();
      setVenues([...rows].sort(byName));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load venues");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createVenue = useCallback(async (body: VenueInput) => {
    const { id } = await createOrganizerVenue(body);
    const created: OrganizerVenue = { id, ...body };
    setVenues((prev) => [...prev, created].sort(byName));
    return created;
  }, []);

  const updateVenue = useCallback(async (id: string, body: VenueInput) => {
    await updateOrganizerVenue(id, body);
    // Merge over the existing record so a partial update never silently drops a field
    // (e.g. lat/lng or address) the caller didn't include in this edit.
    setVenues((prev) => prev.map((v) => (v.id === id ? { ...v, ...body, id } : v)).sort(byName));
  }, []);

  const deleteVenue = useCallback(async (id: string) => {
    await deleteOrganizerVenue(id);
    setVenues((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const value = useMemo(
    () => ({ venues, loading, error, refresh, createVenue, updateVenue, deleteVenue }),
    [venues, loading, error, refresh, createVenue, updateVenue, deleteVenue]
  );

  return <VenuesContext.Provider value={value}>{children}</VenuesContext.Provider>;
}

export function useVenues() {
  const ctx = useContext(VenuesContext);
  if (!ctx) throw new Error("useVenues must be used within a VenuesProvider");
  return ctx;
}
