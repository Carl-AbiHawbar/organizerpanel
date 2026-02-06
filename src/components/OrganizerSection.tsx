import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export const OrganizerSection = () => {
  return (
    <section className="py-16 bg-[#0a0a0a]">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-16">
          {/* Left - Text */}
          <div className="lg:w-1/2 text-center lg:text-left">
            <h2 className="font-heading text-[22px] md:text-[26px] text-white tracking-[0.02em] mb-4">
              LAUNCHING AN EVENT? YOUR EVENT DESERVES THE BEST CROWD!
            </h2>
            <p className="text-zinc-400 text-[15px] mb-6 max-w-lg">
              Sell your tickets to the right person, at the right moment, with the right message, at the right price and on the right channel.
            </p>
            <Link to="/vendor/auth">
              <Button className="rounded-full h-11 px-6 text-[13px] font-medium bg-white text-zinc-900 hover:bg-zinc-200">
                List my event
              </Button>
            </Link>
          </div>

          {/* Right - Image */}
          <div className="lg:w-1/2">
            <div className="relative rounded-2xl overflow-hidden bg-zinc-900 aspect-[16/10]">
              <img
                src="https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800"
                alt="Dashboard"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};