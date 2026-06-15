import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * Lazy route declarations for the organizer panel — owned by this leaf module so
 * both App.tsx (routing) and VendorLayout.tsx (prefetch-on-intent + idle warm-up)
 * can import them without creating an App <-> VendorLayout import cycle.
 *
 * `lazyWithPreload` attaches a `.preload()` that runs the same dynamic import the
 * router would run on first render. import() memoizes its module promise, so calling
 * preload() then later rendering the component triggers at most one network request.
 */

type Importer<T extends ComponentType<unknown>> = () => Promise<{ default: T }>;
type Preloadable<T extends ComponentType<unknown>> = LazyExoticComponent<T> & {
  preload: Importer<T>;
};

function lazyWithPreload<T extends ComponentType<unknown>>(factory: Importer<T>): Preloadable<T> {
  const Component = lazy(factory) as Preloadable<T>;
  Component.preload = factory;
  return Component;
}

export const VendorLayout = lazyWithPreload(() => import("@/components/vendor/VendorLayout"));
export const VendorDashboardContent = lazyWithPreload(() => import("@/pages/vendor/VendorDashboardContent"));
export const VendorEvents = lazyWithPreload(() => import("@/pages/vendor/VendorEvents"));
export const VendorEventDetail = lazyWithPreload(() => import("@/pages/vendor/VendorEventDetail"));
export const VendorCreateEvent = lazyWithPreload(() => import("@/pages/vendor/VendorCreateEvent"));
export const VendorSeatMaps = lazyWithPreload(() => import("@/pages/vendor/VendorSeatMaps"));
export const VendorOrders = lazyWithPreload(() => import("@/pages/vendor/VendorOrders"));
export const VendorRefunds = lazyWithPreload(() => import("@/pages/vendor/VendorRefunds"));
export const VendorAttendees = lazyWithPreload(() => import("@/pages/vendor/VendorAttendees"));
export const VendorCheckin = lazyWithPreload(() => import("@/pages/vendor/VendorCheckin"));
export const VendorPR = lazyWithPreload(() => import("@/pages/vendor/VendorPR"));
export const VendorAnalytics = lazyWithPreload(() => import("@/pages/vendor/VendorAnalytics"));
export const VendorFinance = lazyWithPreload(() => import("@/pages/vendor/VendorFinance"));
export const VendorUsers = lazyWithPreload(() => import("@/pages/vendor/VendorUsers"));
export const VendorSettings = lazyWithPreload(() => import("@/pages/vendor/VendorSettings"));
export const VendorAccount = lazyWithPreload(() => import("@/pages/vendor/VendorAccount"));
export const VendorAuditLog = lazyWithPreload(() => import("@/pages/vendor/VendorAuditLog"));

/**
 * Prefetch hooks keyed by the `module` field on each sidebar link (VendorLayout's
 * sidebarLinks). Warming a panel's chunk before the user clicks removes the network
 * round-trip from the click's critical path, so switches feel instant.
 */
export const prefetchByModule: Record<string, () => void> = {
  dashboard: () => void VendorDashboardContent.preload(),
  events: () => {
    void VendorEvents.preload();
    void VendorEventDetail.preload();
    void VendorCreateEvent.preload();
    // Seat Map Studio shares the "events" permission/module, so warm it here too.
    void VendorSeatMaps.preload();
  },
  orders: () => {
    void VendorOrders.preload();
    void VendorRefunds.preload();
  },
  attendees: () => void VendorAttendees.preload(),
  checkin: () => void VendorCheckin.preload(),
  pr: () => void VendorPR.preload(),
  analytics: () => void VendorAnalytics.preload(),
  finance: () => void VendorFinance.preload(),
  users: () => void VendorUsers.preload(),
  settings: () => void VendorSettings.preload(),
  account: () => void VendorAccount.preload(),
  audit: () => void VendorAuditLog.preload(),
};
