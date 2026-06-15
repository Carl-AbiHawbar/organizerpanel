import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { shouldUseDemoBackend, isOrganizerDemoSessionActive } from '@/config/organizerDemo';
import { getOrganizerToken, ORGANIZER_SESSION_STARTED_EVENT } from '@/services/api';
import { fetchOrganizerMe, type OrganizerMeResponse, type PermissionLevel } from '@/services/organizerApi';

const LEVEL: Record<PermissionLevel, number> = { none: 0, view: 1, edit: 2 };

type OrganizerContextValue = {
  me: OrganizerMeResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  can: (module: string, min?: PermissionLevel) => boolean;
};

const OrganizerContext = createContext<OrganizerContextValue | null>(null);

export function OrganizerProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<OrganizerMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Discard out-of-order /me responses: mount + ORGANIZER_SESSION_STARTED can overlap, and
  // without this the slower (stale) response could win and clobber the newer session.
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const token = getOrganizerToken();
    if (!token) {
      setMe(null);
      setLoading(false);
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOrganizerMe();
      if (id !== seq.current) return;
      setMe(data);
      if (data.user?.displayName) localStorage.setItem('organizerName', data.user.displayName);
      if (data.user?.email) localStorage.setItem('organizerEmail', data.user.email);
    } catch (e) {
      if (id !== seq.current) return;
      setMe(null);
      setError(e instanceof Error ? e.message : 'Failed to load account');
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onSessionStarted = () => {
      void refresh();
    };
    window.addEventListener(ORGANIZER_SESSION_STARTED_EVENT, onSessionStarted);
    return () => window.removeEventListener(ORGANIZER_SESSION_STARTED_EVENT, onSessionStarted);
  }, [refresh]);

  const can = useCallback(
    (module: string, min: PermissionLevel = 'view') => {
      if (!me) return isOrganizerDemoSessionActive() || shouldUseDemoBackend(getOrganizerToken());
      if (me.user.isRoot) return true;
      const p = me.permissions[module] || 'none';
      return LEVEL[p] >= LEVEL[min];
    },
    [me]
  );

  const value = useMemo(() => ({ me, loading, error, refresh, can }), [me, loading, error, refresh, can]);

  return <OrganizerContext.Provider value={value}>{children}</OrganizerContext.Provider>;
}

export function useOrganizer() {
  const ctx = useContext(OrganizerContext);
  if (!ctx) throw new Error('useOrganizer must be used within OrganizerProvider');
  return ctx;
}

export function moduleForVendorPath(pathname: string): string | null {
  if (pathname.startsWith('/vendor/dashboard') || pathname === '/vendor' || pathname === '/vendor/') return 'dashboard';
  if (pathname.startsWith('/vendor/seat-maps')) return 'events';
  if (pathname.startsWith('/vendor/events')) return 'events';
  if (pathname.startsWith('/vendor/orders')) return 'orders';
  if (pathname.startsWith('/vendor/refunds')) return 'orders';
  if (pathname.startsWith('/vendor/attendees')) return 'attendees';
  if (pathname.startsWith('/vendor/checkin')) return 'checkin';
  if (pathname.startsWith('/vendor/pr')) return 'pr';
  if (pathname.startsWith('/vendor/analytics')) return 'analytics';
  if (pathname.startsWith('/vendor/finance')) return 'finance';
  if (pathname.startsWith('/vendor/users')) return 'users';
  if (pathname.startsWith('/vendor/settings')) return 'settings';
  if (pathname.startsWith('/vendor/audit-log')) return 'audit';
  return null;
}

export function useVendorAccessGate() {
  const { me, loading, can } = useOrganizer();
  const location = useLocation();
  const mod = moduleForVendorPath(location.pathname);
  const denied = Boolean(me && mod && !can(mod, 'view'));
  return { loading, denied, mod };
}
