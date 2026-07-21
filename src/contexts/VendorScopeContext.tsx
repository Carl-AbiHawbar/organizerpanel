import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";

export type VendorScopeFilterType = "all" | "tier" | "zone";

export interface VendorScope {
  eventId: string;
  filterType: VendorScopeFilterType;
  tier: string;
  zone: string;
}

const STORAGE_KEY = "org-panel:vendor-scope";

const DEFAULT_SCOPE: VendorScope = {
  eventId: "all",
  filterType: "all",
  tier: "all",
  zone: "all",
};

function loadScope(): VendorScope {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SCOPE;
    const parsed = JSON.parse(raw) as Partial<VendorScope>;
    return {
      eventId: parsed.eventId || "all",
      filterType:
        parsed.filterType === "tier" || parsed.filterType === "zone" ? parsed.filterType : "all",
      tier: parsed.tier || "all",
      zone: parsed.zone || "all",
    };
  } catch {
    return DEFAULT_SCOPE;
  }
}

function saveScope(scope: VendorScope) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scope));
  } catch {
    /* quota / private mode */
  }
}

function scopeEqual(a: VendorScope, b: VendorScope) {
  return (
    a.eventId === b.eventId &&
    a.filterType === b.filterType &&
    a.tier === b.tier &&
    a.zone === b.zone
  );
}

/** Merge scope into existing query params — preserves status, tab, etc. */
export function mergeScopeParams(scope: VendorScope, base?: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(base);
  if (scope.eventId !== "all") p.set("eventId", scope.eventId);
  else p.delete("eventId");

  p.delete("filterType");
  p.delete("tier");
  p.delete("zone");

  if (scope.filterType === "tier" && scope.tier !== "all") {
    p.set("filterType", "tier");
    p.set("tier", scope.tier);
  } else if (scope.filterType === "zone" && scope.zone !== "all") {
    p.set("filterType", "zone");
    p.set("zone", scope.zone);
  } else if (scope.filterType !== "all") {
    p.set("filterType", scope.filterType);
  }

  return p;
}

interface VendorScopeContextValue extends VendorScope {
  setEventId: (eventId: string) => void;
  setFilterType: (filterType: VendorScopeFilterType) => void;
  setTier: (tier: string) => void;
  setZone: (zone: string) => void;
  withScope: (path: string) => string;
}

const VendorScopeContext = createContext<VendorScopeContextValue | null>(null);

export function VendorScopeProvider({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [scope, setScopeState] = useState<VendorScope>(loadScope);

  const applyScope = useCallback(
    (patch: Partial<VendorScope>, syncUrl = true) => {
      setScopeState((prev) => {
        const next = { ...prev, ...patch };
        if (scopeEqual(prev, next)) return prev;
        saveScope(next);
        if (syncUrl) {
          setSearchParams((params) => mergeScopeParams(next, params), { replace: true });
        }
        return next;
      });
    },
    [setSearchParams]
  );

  // Deep links (?eventId=, ?zone=, …) override stored scope.
  useEffect(() => {
    const patch: Partial<VendorScope> = {};
    let dirty = false;

    const urlEvent = searchParams.get("eventId");
    if (urlEvent) {
      patch.eventId = urlEvent;
      dirty = true;
    }

    const urlZone = searchParams.get("zone");
    if (urlZone) {
      patch.zone = urlZone;
      patch.filterType = "zone";
      dirty = true;
    }

    const urlTier = searchParams.get("tier");
    if (urlTier) {
      patch.tier = urlTier;
      patch.filterType = "tier";
      dirty = true;
    }

    const urlFilterType = searchParams.get("filterType");
    if (urlFilterType === "all" || urlFilterType === "tier" || urlFilterType === "zone") {
      patch.filterType = urlFilterType;
      dirty = true;
    }

    if (!dirty) return;

    setScopeState((prev) => {
      const next = { ...prev, ...patch };
      if (scopeEqual(prev, next)) return prev;
      saveScope(next);
      return next;
    });
  }, [searchParams]);

  const setEventId = useCallback((eventId: string) => applyScope({ eventId }), [applyScope]);

  const setFilterType = useCallback(
    (filterType: VendorScopeFilterType) => applyScope({ filterType, tier: "all", zone: "all" }),
    [applyScope]
  );

  const setTier = useCallback(
    (tier: string) => applyScope({ filterType: "tier", tier }),
    [applyScope]
  );

  const setZone = useCallback(
    (zone: string) => applyScope({ filterType: "zone", zone }),
    [applyScope]
  );

  const withScope = useCallback(
    (path: string) => {
      const q = path.indexOf("?");
      const base = q >= 0 ? path.slice(0, q) : path;
      const merged = mergeScopeParams(scope, new URLSearchParams(q >= 0 ? path.slice(q + 1) : ""));
      const qs = merged.toString();
      return qs ? `${base}?${qs}` : base;
    },
    [scope]
  );

  const value = useMemo(
    (): VendorScopeContextValue => ({
      ...scope,
      setEventId,
      setFilterType,
      setTier,
      setZone,
      withScope,
    }),
    [scope, setEventId, setFilterType, setTier, setZone, withScope]
  );

  return <VendorScopeContext.Provider value={value}>{children}</VendorScopeContext.Provider>;
}

export function useVendorScope() {
  const ctx = useContext(VendorScopeContext);
  if (!ctx) throw new Error("useVendorScope must be used within VendorScopeProvider");
  return ctx;
}
