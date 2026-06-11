import { useCallback, useEffect, useRef, useState } from "react";

export interface OrganizerDataState<T> {
  /** Latest successful payload. Stays populated (stale) while a refresh is in flight. */
  data: T | null;
  /** True only until the FIRST load settles — drive skeletons with this. */
  loading: boolean;
  /** True while a later load is in flight — dim existing content with this. */
  refreshing: boolean;
  /** Set only when there is no data to show (first load failed). */
  error: string | null;
  /** Re-fetch immediately. Safe to spam — stale responses are discarded. */
  refresh: () => Promise<void>;
  lastUpdated: Date | null;
}

/**
 * Standard data lifecycle for organizer panels, per the panel's instant-feedback rules:
 * skeleton on first load only, previous data kept + dimmed on refetch, instant refresh
 * with no cooldown, and a lastUpdated timestamp for "Updated Xm ago" labels.
 * Re-fetches whenever `deps` change.
 */
export function useOrganizerData<T>(fetcher: () => Promise<T>, deps: unknown[] = []): OrganizerDataState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const seq = useRef(0);
  const hasData = useRef(false);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const refresh = useCallback(async () => {
    const id = ++seq.current;
    if (hasData.current) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await fetcherRef.current();
      if (id !== seq.current) return;
      hasData.current = true;
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (e) {
      if (id !== seq.current) return;
      if (!hasData.current) setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      if (id === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, refreshing, error, refresh, lastUpdated };
}

/**
 * Same lifecycle but failures resolve silently to null — for secondary widgets
 * (wallet card, sparkline, refund counts) that must never break the page,
 * e.g. endpoints with no demo-mode branch.
 */
export function useSoftData<T>(fetcher: () => Promise<T>, deps: unknown[] = []): OrganizerDataState<T> {
  const wrapped = useCallback(() => fetcher().catch(() => null as T), [fetcher]);
  const state = useOrganizerData<T>(wrapped, deps);
  return { ...state, error: null };
}
