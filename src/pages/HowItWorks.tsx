import { useEffect } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Search, CreditCard, Ticket, Users, Calendar, Shield } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function HowItWorks() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const buyerSteps = [
    {
      icon: Search,
      title: "Browse Events",
      description: "Explore thousands of events across categories like concerts, workshops, sports, and nightlife.",
    },
    {
      icon: Ticket,
      title: "Select Tickets",
      description: "Choose your preferred ticket type, quantity, and seating options for your event.",
    },
    {
      icon: CreditCard,
      title: "Secure Payment",
      description: "Complete your purchase with our secure payment system. Multiple payment methods accepted.",
    },
    {
      icon: Shield,
      title: "Get Your Ticket",
      description: "Receive your digital ticket instantly via email and WhatsApp. Show it at the venue to enter.",
    },
  ];

  const organizerSteps = [
    {
      icon: Users,
      title: "Create Account",
      description: "Sign up as an organizer with your organization details in just a few clicks.",
    },
    {
      icon: Calendar,
      title: "Create Event",
      description: "Set up your event with details, ticket types, pricing, and availability.",
    },
    {
      icon: Ticket,
      title: "Sell Tickets",
      description: "Share your event link and start selling tickets. Track sales in real-time.",
    },
    {
      icon: CreditCard,
      title: "Get Paid",
      description: "Receive automatic payouts after your event. View detailed analytics and reports.",
    },
  ];

  return (
    <div className="min-h-screen">
      <Navigation />

      {/* Hero Section */}
      <section className="pt-24 pb-12 container mx-auto px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-4">
            How <span className="text-primary">tazaker</span> Works
          </h1>
          <p className="text-xl text-muted-foreground">
            Simple, secure, and seamless event ticketing for everyone
          </p>
        </div>
      </section>

      {/* For Buyers */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-heading font-bold mb-3">For Event Goers</h2>
            <p className="text-muted-foreground">Find and book tickets in four easy steps</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {buyerSteps.map((step, index) => (
              <div key={index} className="glass-card rounded-xl p-6 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
                  <step.icon className="h-8 w-8 text-primary" />
                </div>
                <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 text-accent font-bold text-sm mb-3">
                  {index + 1}
                </div>
                <h3 className="font-heading font-bold mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-8">
            <Link to="/events">
              <Button size="lg" className="bg-primary hover:bg-primary/90">
                Browse Events
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* For Organizers */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-heading font-bold mb-3">For Event Organizers</h2>
            <p className="text-muted-foreground">Create and manage your events effortlessly</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {organizerSteps.map((step, index) => (
              <div key={index} className="glass-card rounded-xl p-6 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-accent/10 mb-4">
                  <step.icon className="h-8 w-8 text-accent" />
                </div>
                <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/20 text-primary font-bold text-sm mb-3">
                  {index + 1}
                </div>
                <h3 className="font-heading font-bold mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-8">
            <Link to="/vendor/auth">
              <Button size="lg" variant="outline">
                Start Organizing
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-4xl mx-auto glass-card rounded-2xl p-8">
          <h2 className="text-2xl font-heading font-bold mb-6 text-center">Why Choose tazaker?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-success/10 mb-3">
                <Shield className="h-6 w-6 text-success" />
              </div>
              <h3 className="font-semibold mb-2">Secure & Safe</h3>
              <p className="text-sm text-muted-foreground">Bank-level security for all transactions</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 mb-3">
                <Ticket className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Instant Tickets</h3>
              <p className="text-sm text-muted-foreground">Digital tickets delivered immediately</p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent/10 mb-3">
                <Users className="h-6 w-6 text-accent" />
              </div>
              <h3 className="font-semibold mb-2">24/7 Support</h3>
              <p className="text-sm text-muted-foreground">Always here to help you</p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
