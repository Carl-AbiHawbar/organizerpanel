import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export const AppPromoSection = () => {
  return (
    <section className="py-16 bg-[#0a0a0a]">
      <div className="container mx-auto px-4 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="font-heading text-[22px] md:text-[26px] text-white tracking-[0.02em] mb-4">
            LOOKING TO GO OUT? ALL THE EVENTS YOU LOVE ARE RIGHT THERE!
          </h2>
          <Link to="#">
            <Button className="rounded-full h-11 px-6 text-[13px] font-medium bg-white text-zinc-900 hover:bg-zinc-200">
              Get the tazaker app
            </Button>
          </Link>
        </div>

        {/* Feature cards */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Discover card */}
          <div className="relative rounded-2xl overflow-hidden bg-zinc-900 aspect-[16/10] group">
            <img
              src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800"
              alt="Discover events"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <h3 className="font-heading text-[18px] text-white">
                DISCOVER THE BEST EVENTS IN TOWN
              </h3>
            </div>
          </div>

          {/* Resell card */}
          <div className="relative rounded-2xl overflow-hidden bg-zinc-900 aspect-[16/10] group">
            <img
              src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800"
              alt="Resell tickets"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <h3 className="font-heading text-[18px] text-white">
                RESELL YOUR TICKET IF YOU CAN'T MAKE IT
              </h3>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};