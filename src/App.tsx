import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Home from "./pages/Home";
import Events from "./pages/Events";
import EventDetail from "./pages/EventDetail";
import PhoneInput from "./pages/auth/PhoneInput";
import VendorAuth from "./pages/vendor/VendorAuth";
import VendorLayout from "./components/vendor/VendorLayout";
import VendorDashboardContent from "./pages/vendor/VendorDashboardContent";
import VendorEvents from "./pages/vendor/VendorEvents";
import VendorEventDetail from "./pages/vendor/VendorEventDetail";
import VendorCreateEvent from "./pages/vendor/VendorCreateEvent";
import VendorOrders from "./pages/vendor/VendorOrders";
import VendorAttendees from "./pages/vendor/VendorAttendees";
import VendorAnalytics from "./pages/vendor/VendorAnalytics";
import VendorPayouts from "./pages/vendor/VendorPayouts";
import VendorSettings from "./pages/vendor/VendorSettings";
import HowItWorks from "./pages/HowItWorks";
import Help from "./pages/Help";
import NotFound from "./pages/NotFound";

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
            <Route path="/events/:id" element={<EventDetail />} />
            <Route path="/auth/phone" element={<PhoneInput />} />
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
              <Route path="analytics" element={<VendorAnalytics />} />
              <Route path="payouts" element={<VendorPayouts />} />
              <Route path="settings" element={<VendorSettings />} />
            </Route>
            
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/help" element={<Help />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
