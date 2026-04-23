import { Button } from "@/components/ui/button";
import { OptimizedImg } from "@/components/OptimizedImg";
import { Link } from "@/components/RouterLink";

export const OrganizerSection = () => {
  return (
    <div className="container mx-auto px-4 lg:px-8">
      <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-16">
        <div className="lg:w-1/2 text-center lg:text-left">
          <h2 className="font-heading text-[22px] md:text-[26px] text-white mb-4">
            LAUNCHING AN EVENT? YOUR EVENT DESERVES THE BEST CROWD!
          </h2>
          <p className="text-white/50 text-[15px] font-light mb-6 max-w-lg">
            Sell your tickets to the right person, at the right moment, with the right message, at the right price and on the right channel.
          </p>
          <Link to="/vendor/auth">
            <Button className="rounded-full h-11 px-6 text-[13px] font-light bg-primary text-primary-foreground hover:bg-primary/90">
              List my event
            </Button>
          </Link>
        </div>

        <div className="lg:w-1/2">
          <div className="relative rounded-2xl overflow-hidden aspect-[16/10]">
            <OptimizedImg
              src="https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800"
              alt="Dashboard"
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/30 to-transparent" />
          </div>
        </div>
      </div>
    </div>
  );
};
