import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { OrganizerSessionSync } from "@/components/OrganizerSessionSync";
import { BuyerSessionSync } from "@/components/BuyerSessionSync";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";

const Home = lazy(() => import("./pages/Home"));
const Events = lazy(() => import("./pages/Events"));
const Organizers = lazy(() => import("./pages/Organizers"));
const OrganizerProfile = lazy(() => import("./pages/OrganizerProfile"));
const Artists = lazy(() => import("./pages/Artists"));
const ArtistProfile = lazy(() => import("./pages/ArtistProfile"));
const Festivals = lazy(() => import("./pages/Festivals"));
const Concerts = lazy(() => import("./pages/Concerts"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const VendorAuth = lazy(() => import("./pages/vendor/VendorAuth"));
const BuyerAuth = lazy(() => import("./pages/auth/BuyerAuth"));
const VendorLayout = lazy(() => import("./components/vendor/VendorLayout"));
const VendorDashboardContent = lazy(() => import("./pages/vendor/VendorDashboardContent"));
const VendorEvents = lazy(() => import("./pages/vendor/VendorEvents"));
const VendorEventDetail = lazy(() => import("./pages/vendor/VendorEventDetail"));
const VendorCreateEvent = lazy(() => import("./pages/vendor/VendorCreateEvent"));
const VendorOrders = lazy(() => import("./pages/vendor/VendorOrders"));
const VendorAttendees = lazy(() => import("./pages/vendor/VendorAttendees"));
const VendorCheckin = lazy(() => import("./pages/vendor/VendorCheckin"));
const VendorPR = lazy(() => import("./pages/vendor/VendorPR"));
const VendorAnalytics = lazy(() => import("./pages/vendor/VendorAnalytics"));
const VendorFinance = lazy(() => import("./pages/vendor/VendorFinance"));
const VendorUsers = lazy(() => import("./pages/vendor/VendorUsers"));
const VendorSettings = lazy(() => import("./pages/vendor/VendorSettings"));
const VendorAuditLog = lazy(() => import("./pages/vendor/VendorAuditLog"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const Help = lazy(() => import("./pages/Help"));
const CookiesPolicy = lazy(() => import("./pages/CookiesPolicy"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const NotFound = lazy(() => import("./pages/NotFound"));
const FooterReplicaDemo = lazy(() => import("./pages/FooterReplicaDemo"));
const IAmOrganizer = lazy(() => import("./pages/IAmOrganizer"));
const ContactUs = lazy(() => import("./pages/ContactUs"));
const ReportContent = lazy(() => import("./pages/ReportContent"));
const Refunds = lazy(() => import("./pages/Refunds"));
const OurStory = lazy(() => import("./pages/OurStory"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));
const Profile = lazy(() => import("./pages/Profile"));
const MyTickets = lazy(() => import("./pages/MyTickets"));
const Notifications = lazy(() => import("./pages/Notifications"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation"));

/** Scroll to top on route change (footer / nav). Skip /artists on POP so list scroll restore still works. */
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP" && pathname === "/artists") return;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, navigationType]);

  return null;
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
          <AppErrorBoundary>
            <OrganizerSessionSync />
            <BuyerSessionSync />
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/events" element={<Events />} />
                <Route path="/organizers" element={<Organizers />} />
                <Route path="/organizers/:id" element={<OrganizerProfile />} />
                <Route path="/artists" element={<Artists />} />
                <Route path="/artists/:id" element={<ArtistProfile />} />
                <Route path="/festivals" element={<Festivals />} />
                <Route path="/concerts" element={<Concerts />} />
                <Route path="/events/:id" element={<EventDetail />} />
                <Route path="/vendor/auth" element={<VendorAuth />} />
                <Route path="/user/auth" element={<BuyerAuth />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/my-tickets" element={<MyTickets />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/orders/:orderId/confirmation" element={<OrderConfirmation />} />
                <Route path="/iamorganizer" element={<IAmOrganizer />} />

                <Route path="/vendor/*" element={<VendorLayout />}>
                  <Route index element={<VendorDashboardContent />} />
                  <Route path="dashboard" element={<VendorDashboardContent />} />
                  <Route path="events" element={<VendorEvents />} />
                  <Route path="events/create" element={<VendorCreateEvent />} />
                  <Route path="events/:id" element={<VendorEventDetail />} />
                  <Route path="orders" element={<VendorOrders />} />
                  <Route path="attendees" element={<VendorAttendees />} />
                  <Route path="checkin" element={<VendorCheckin />} />
                  <Route path="pr" element={<VendorPR />} />
                  <Route path="analytics" element={<VendorAnalytics />} />
                  <Route path="finance" element={<VendorFinance />} />
                  <Route path="users" element={<VendorUsers />} />
                  <Route path="settings" element={<VendorSettings />} />
                  <Route path="audit-log" element={<VendorAuditLog />} />
                </Route>

                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/help" element={<Help />} />
                <Route path="/contact" element={<ContactUs />} />
                <Route path="/report-content" element={<ReportContent />} />
                <Route path="/refunds" element={<Refunds />} />
                <Route path="/our-story" element={<OurStory />} />
                <Route path="/cookies" element={<CookiesPolicy />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                <Route path="/footer-replica-demo" element={<FooterReplicaDemo />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AppErrorBoundary>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
