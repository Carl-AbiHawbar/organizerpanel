import { Ticket3D } from "@/components/Ticket3D";

export const TicketShowcase = () => {
  return (
    <section className="py-12 bg-gradient-to-b from-foreground to-background overflow-hidden">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-center md:text-left md:max-w-md">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-white mb-4">
              Digital Tickets,<br />
              <span className="text-primary">Real Experiences</span>
            </h2>
            <p className="text-white/70">
              Your ticket is your key to unforgettable moments. Secure, verified, and always in your pocket.
            </p>
          </div>
          <div className="flex-1 max-w-lg">
            <Ticket3D />
          </div>
        </div>
      </div>
    </section>
  );
};
