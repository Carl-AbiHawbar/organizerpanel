import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Mail, MessageCircle, Phone, HelpCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Help() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "Message sent!",
      description: "We'll get back to you within 24 hours.",
    });
    setFormData({ name: "", email: "", message: "" });
  };

  const faqs = [
    {
      question: "How do I purchase tickets?",
      answer: "Browse events on our platform, select the event you want to attend, choose your ticket type and quantity, then proceed to checkout. You'll receive your digital ticket via email and WhatsApp immediately after payment.",
    },
    {
      question: "What payment methods do you accept?",
      answer: "We accept all major credit/debit cards, WHISH Money, OMT, and other local payment providers. All transactions are secured with bank-level encryption.",
    },
    {
      question: "Can I get a refund for my tickets?",
      answer: "Refund policies vary by event. Generally, tickets are non-refundable unless the event is cancelled by the organizer. Check the specific event's terms before purchasing.",
    },
    {
      question: "How do I use my digital ticket?",
      answer: "Your digital ticket contains a QR code or barcode. Simply show this on your phone at the event entrance. Make sure your screen brightness is high for easy scanning.",
    },
    {
      question: "I didn't receive my ticket. What should I do?",
      answer: "Check your spam/junk folder first. If you still can't find it, contact our support team with your order number, and we'll resend your ticket immediately.",
    },
    {
      question: "Can I transfer my ticket to someone else?",
      answer: "Ticket transfer options depend on the event organizer's policy. Some events allow transfers while others don't. Check your ticket details or contact support.",
    },
    {
      question: "How do I create an event as an organizer?",
      answer: "Sign up for a vendor account, complete your organization profile, then use the 'Create Event' button in your dashboard. Fill in all event details, set up ticket types, and publish when ready.",
    },
    {
      question: "When do organizers receive payouts?",
      answer: "Payouts are typically processed 3-5 business days after the event concludes. You can track your payout status in the vendor dashboard under 'Payouts'.",
    },
    {
      question: "Is there a fee for selling tickets?",
      answer: "Yes, we charge a small service fee per ticket sold. The exact percentage varies based on your plan. Contact our sales team for detailed pricing information.",
    },
    {
      question: "How can I contact customer support?",
      answer: "You can reach us via the contact form below, email us at support@tazaker.com, or call our hotline. We're available 24/7 to assist you.",
    },
  ];

  return (
    <div className="min-h-screen">
      <Navigation />

      {/* Hero Section */}
      <section className="pt-24 pb-12 container mx-auto px-4">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
            <HelpCircle className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-4">
            How Can We <span className="text-primary">Help?</span>
          </h1>
          <p className="text-xl text-muted-foreground">
            Find answers to common questions or get in touch with our support team
          </p>
        </div>
      </section>

      {/* Contact Options */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <div className="glass-card rounded-xl p-6 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 mb-3">
                <Mail className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-heading font-bold mb-2">Email Support</h3>
              <p className="text-sm text-muted-foreground mb-3">support@tazaker.com</p>
              <p className="text-xs text-muted-foreground">Response within 24 hours</p>
            </div>

            <div className="glass-card rounded-xl p-6 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent/10 mb-3">
                <MessageCircle className="h-6 w-6 text-accent" />
              </div>
              <h3 className="font-heading font-bold mb-2">Live Chat</h3>
              <p className="text-sm text-muted-foreground mb-3">Chat with us now</p>
              <p className="text-xs text-muted-foreground">Available 24/7</p>
            </div>

            <div className="glass-card rounded-xl p-6 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-success/10 mb-3">
                <Phone className="h-6 w-6 text-success" />
              </div>
              <h3 className="font-heading font-bold mb-2">Phone Support</h3>
              <p className="text-sm text-muted-foreground mb-3">+961 1 234 567</p>
              <p className="text-xs text-muted-foreground">Mon-Fri, 9am-6pm</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-heading font-bold mb-8 text-center">
            Frequently Asked Questions
          </h2>

          <Accordion type="single" collapsible className="space-y-4">
            {faqs.map((faq, index) => (
              <AccordionItem
                key={index}
                value={`item-${index}`}
                className="glass-card rounded-xl px-6 border-0"
              >
                <AccordionTrigger className="text-left hover:no-underline py-4">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Contact Form */}
      <section className="py-12 container mx-auto px-4">
        <div className="max-w-2xl mx-auto">
          <div className="glass-card rounded-2xl p-8">
            <h2 className="text-2xl font-heading font-bold mb-2 text-center">Still Need Help?</h2>
            <p className="text-muted-foreground text-center mb-6">
              Send us a message and we'll get back to you as soon as possible
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="Your name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  placeholder="How can we help you?"
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  required
                />
              </div>

              <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
                Send Message
              </Button>
            </form>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
