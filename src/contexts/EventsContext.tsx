import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchOrganizerEvents, type OrganizerEventRow } from "@/services/organizerApi";

interface EventsContextValue {
  events: OrganizerEventRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
}

const EventsContext = createContext<EventsContextValue | null>(null);

/**
 * Single cached events list for the whole organizer shell. Every filter dropdown
 * and cross-page widget reads the same payload instead of re-fetching on each nav.
 */
export function EventsProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<OrganizerEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const hasData = useRef(false);

  const refresh = useCallback(async () => {
    if (hasData.current) setRefreshing(true);
    else setLoading(true);
    try {
      const rows = await fetchOrganizerEvents();
      hasData.current = true;
      setEvents(rows);
      setError(null);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load events");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ events, loading, refreshing, error, lastUpdated, refresh }),
    [events, loading, refreshing, error, lastUpdated, refresh]
  );

  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}

export function useEvents() {
  const ctx = useContext(EventsContext);
  if (!ctx) throw new Error("useEvents must be used within an EventsProvider");
  return ctx;
}

/** Drop-in for pages that previously used useSoftData(fetchOrganizerEvents). */
export function useOrganizerEventsList() {
  const { events, loading, refreshing, refresh, lastUpdated } = useEvents();
  return {
    data: events,
    loading,
    refreshing,
    error: null as string | null,
    refresh,
    lastUpdated,
  };
}
