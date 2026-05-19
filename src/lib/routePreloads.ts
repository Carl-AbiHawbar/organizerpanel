import type { To } from "react-router-dom";

type ChunkLoader = () => Promise<unknown>;

/** Resolve `to` to an absolute pathname (client only). */
export function resolveNavigationPath(to: To): string {
  let pathname: string;
  if (typeof to === "string") {
    pathname = to.split("#")[0].split("?")[0];
  } else {
    pathname = to.pathname ?? "/";
  }
  if (!pathname.startsWith("/")) {
    try {
      pathname = new URL(pathname, window.location.href).pathname;
    } catch {
      return "/";
    }
  }
  if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  return pathname || "/";
}

/** Fire-and-forget dynamic import for the route chunk (same specifiers as App.tsx lazy routes). */
export function preloadRouteChunkForTo(to: To): void {
  if (typeof window === "undefined") return;
  const path = resolveNavigationPath(to);
  const loader = matchRouteChunk(path);
  if (loader) void loader().catch(() => {});
}

function matchRouteChunk(path: string): ChunkLoader | null {
  if (path === "/vendor/auth") return () => import("@/pages/vendor/VendorAuth");
  if (path.startsWith("/vendor")) {
    const layout = () => import("@/components/vendor/VendorLayout");
    const child = matchVendorChildChunk(path);
    if (child) {
      return () => Promise.all([layout(), child()]).then(() => {});
    }
    return layout;
  }
  if (path.startsWith("/events/")) return () => import("@/pages/EventDetail");
  if (path === "/events") return () => import("@/pages/Events");
  if (path.startsWith("/organizers/")) return () => import("@/pages/OrganizerProfile");
  if (path === "/organizers") return () => import("@/pages/Organizers");
  if (path.startsWith("/artists/")) return () => import("@/pages/ArtistProfile");
  if (path === "/artists") return () => import("@/pages/Artists");
  if (path === "/festivals") return () => import("@/pages/Festivals");
  if (path === "/concerts") return () => import("@/pages/Concerts");
  if (path === "/iamorganizer") return () => import("@/pages/IAmOrganizer");
  if (path === "/how-it-works") return () => import("@/pages/HowItWorks");
  if (path === "/help") return () => import("@/pages/Help");
  if (path === "/contact") return () => import("@/pages/ContactUs");
  if (path === "/report-content") return () => import("@/pages/ReportContent");
  if (path === "/refunds") return () => import("@/pages/Refunds");
  if (path === "/our-story") return () => import("@/pages/OurStory");
  if (path === "/cookies") return () => import("@/pages/CookiesPolicy");
  if (path === "/privacy") return () => import("@/pages/PrivacyPolicy");
  if (path === "/terms") return () => import("@/pages/TermsOfService");
  if (path === "/footer-replica-demo") return () => import("@/pages/FooterReplicaDemo");
  if (path === "/" || path === "") return () => import("@/pages/Home");
  return null;
}

/** Lazy child under `/vendor/*` (same modules as `App.tsx`). */
function matchVendorChildChunk(path: string): ChunkLoader | null {
  if (path === "/vendor" || path === "/vendor/dashboard") {
    return () => import("@/pages/vendor/VendorDashboardContent");
  }
  if (path === "/vendor/events/create") {
    return () => import("@/pages/vendor/VendorCreateEvent");
  }
  if (path === "/vendor/events") {
    return () => import("@/pages/vendor/VendorEvents");
  }
  if (/^\/vendor\/events\/[^/]+$/.test(path)) {
    return () => import("@/pages/vendor/VendorEventDetail");
  }
  if (path === "/vendor/orders") return () => import("@/pages/vendor/VendorOrders");
  if (path === "/vendor/attendees") return () => import("@/pages/vendor/VendorAttendees");
  if (path === "/vendor/checkin") return () => import("@/pages/vendor/VendorCheckin");
  if (path === "/vendor/pr") return () => import("@/pages/vendor/VendorPR");
  if (path === "/vendor/analytics") return () => import("@/pages/vendor/VendorAnalytics");
  if (path === "/vendor/finance") return () => import("@/pages/vendor/VendorFinance");
  if (path === "/vendor/users") return () => import("@/pages/vendor/VendorUsers");
  if (path === "/vendor/settings") return () => import("@/pages/vendor/VendorSettings");
  if (path === "/vendor/audit-log") return () => import("@/pages/vendor/VendorAuditLog");
  return null;
}
