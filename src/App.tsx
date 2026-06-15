import { Suspense, useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { OrganizerSessionSync } from "@/components/OrganizerSessionSync";
import { RequireOrganizerAuth } from "@/components/RequireOrganizerAuth";
import OrganizerAuth from "@/pages/OrganizerAuth";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";

// Organizer dashboard portal — the only thing this app serves.
// Lazy declarations live in a shared leaf module so VendorLayout can also prefetch them.
import {
  VendorLayout,
  VendorDashboardContent,
  VendorEvents,
  VendorEventDetail,
  VendorCreateEvent,
  VendorSeatMaps,
  VendorOrders,
  VendorRefunds,
  VendorAttendees,
  VendorCheckin,
  VendorPR,
  VendorAnalytics,
  VendorFinance,
  VendorUsers,
  VendorSettings,
  VendorAccount,
  VendorAuditLog,
} from "@/routes/vendorLazyRoutes";

/** Scroll to top on route change. */
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, navigationType]);

  return null;
}

/** Feeds the current path to the error boundary so a crash clears on navigation. */
function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <AppErrorBoundary resetKey={pathname}>{children}</AppErrorBoundary>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true }}>
          <ScrollToTop />
          <RoutedErrorBoundary>
            <OrganizerSessionSync />
            {/* Top boundary now only fires on cold app load + redirects. Per-panel
                loading is owned by the inner Suspense inside VendorLayout. Keep this
                neutral (no organizer chrome/copy) since it also covers <Navigate>. */}
            <Suspense fallback={<div className="min-h-screen vendor-organizer-console" />}>
              <Routes>
                {/* Public sign-in page (gates everything below). */}
                <Route path="/organizer/auth" element={<OrganizerAuth />} />
                <Route path="/vendor/auth" element={<Navigate to="/organizer/auth" replace />} />

                {/* Authenticated landing → control room. */}
                <Route path="/" element={<Navigate to="/vendor/dashboard" replace />} />

                <Route
                  path="/vendor/*"
                  element={
                    <RequireOrganizerAuth>
                      <VendorLayout />
                    </RequireOrganizerAuth>
                  }
                >
                  <Route index element={<VendorDashboardContent />} />
                  <Route path="dashboard" element={<VendorDashboardContent />} />
                  <Route path="events" element={<VendorEvents />} />
                  <Route path="events/create" element={<VendorCreateEvent />} />
                  <Route path="events/:id" element={<VendorEventDetail />} />
                  <Route path="seat-maps" element={<VendorSeatMaps />} />
                  <Route path="orders" element={<VendorOrders />} />
                  <Route path="refunds" element={<VendorRefunds />} />
                  <Route path="attendees" element={<VendorAttendees />} />
                  <Route path="checkin" element={<VendorCheckin />} />
                  <Route path="pr" element={<VendorPR />} />
                  <Route path="analytics" element={<VendorAnalytics />} />
                  <Route path="finance" element={<VendorFinance />} />
                  <Route path="users" element={<VendorUsers />} />
                  <Route path="settings" element={<VendorSettings />} />
                  <Route path="account" element={<VendorAccount />} />
                  <Route path="audit-log" element={<VendorAuditLog />} />
                </Route>

                {/* Anything else → dashboard. */}
                <Route path="*" element={<Navigate to="/vendor/dashboard" replace />} />
              </Routes>
            </Suspense>
          </RoutedErrorBoundary>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
