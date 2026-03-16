import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Home from "./pages/Home";
import Events from "./pages/Events";
import Organizers from "./pages/Organizers";
import OrganizerProfile from "./pages/OrganizerProfile";
import Artists from "./pages/Artists";
import ArtistProfile from "./pages/ArtistProfile";
import Festivals from "./pages/Festivals";
import Concerts from "./pages/Concerts";
import EventDetail from "./pages/EventDetail";
import VendorAuth from "./pages/vendor/VendorAuth";
import VendorLayout from "./components/vendor/VendorLayout";
import VendorDashboardContent from "./pages/vendor/VendorDashboardContent";
import VendorEvents from "./pages/vendor/VendorEvents";
import VendorEventDetail from "./pages/vendor/VendorEventDetail";
import VendorCreateEvent from "./pages/vendor/VendorCreateEvent";
import VendorOrders from "./pages/vendor/VendorOrders";
import VendorAttendees from "./pages/vendor/VendorAttendees";
import VendorCheckin from "./pages/vendor/VendorCheckin";
import VendorPR from "./pages/vendor/VendorPR";
import VendorAnalytics from "./pages/vendor/VendorAnalytics";
import VendorFinance from "./pages/vendor/VendorFinance";
import VendorUsers from "./pages/vendor/VendorUsers";
import VendorSettings from "./pages/vendor/VendorSettings";
import VendorAuditLog from "./pages/vendor/VendorAuditLog";
import HowItWorks from "./pages/HowItWorks";
import Help from "./pages/Help";
import CookiesPolicy from "./pages/CookiesPolicy";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import NotFound from "./pages/NotFound";
import FooterReplicaDemo from "./pages/FooterReplicaDemo";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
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
            
            {/* Vendor Portal with Sidebar Layout */}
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
            <Route path="/cookies" element={<CookiesPolicy />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/footer-replica-demo" element={<FooterReplicaDemo />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
