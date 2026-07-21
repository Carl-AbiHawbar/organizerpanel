import { useCallback, useEffect, useMemo, useState } from "react";

const DEFAULT_PAGE = 50;

/**
 * Client-side windowing for large organizer tables — keeps first paint fast while
 * preserving full filter/sort on the complete dataset.
 */
export function useIncrementalList<T>(items: T[], pageSize = DEFAULT_PAGE, resetKey?: string) {
  const [shown, setShown] = useState(pageSize);

  useEffect(() => {
    setShown(pageSize);
  }, [resetKey, pageSize]);

  const visible = useMemo(() => items.slice(0, shown), [items, shown]);
  const hasMore = items.length > shown;
  const loadMore = useCallback(() => setShown((s) => s + pageSize), [pageSize]);

  return {
    visible,
    hasMore,
    loadMore,
    total: items.length,
    shownCount: visible.length,
  };
}
