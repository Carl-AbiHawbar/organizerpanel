import { Link } from "@/components/RouterLink";
import { OptimizedImg } from "@/components/OptimizedImg";

export function HeroBanner() {
  return (
    <div className="container mx-auto px-4 lg:px-8">
      <div className="relative rounded-2xl overflow-hidden" style={{ backgroundColor: "#D4F700" }}>
        <div className="flex flex-col lg:flex-row min-h-[420px] md:min-h-[500px]">
          {/* Left — Hero Image */}
          <div className="relative lg:w-[60%] min-h-[260px] lg:min-h-full">
            <OptimizedImg
              src="https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1200&h=800&fit=crop"
              alt="Live concert crowd"
              sizes="(max-width: 1024px) 100vw, 60vw"
              className="w-full h-full object-cover"
            />
            {/* Curved mask on right edge */}
            <div
              className="hidden lg:block absolute right-0 top-0 bottom-0 w-[120px]"
              style={{
                background: "#D4F700",
                borderRadius: "60% 0 0 60% / 50% 0 0 50%",
              }}
            />
          </div>

          {/* Right — Text */}
          <div className="relative flex items-center justify-end lg:w-[40%] p-8 md:p-10 lg:p-12">
            {/* Top CTA - Anghami-style pill pinned to top-right */}
            <div className="absolute top-6 right-6">
              <Link
                to="/events"
                className="inline-flex items-center justify-center h-9 px-7 rounded-full border border-black text-[13px] font-semibold tracking-wide text-black hover:bg-black hover:text-[#D4F700] transition-colors"
              >
                Get tickets now
              </Link>
            </div>

            <div className="mt-10 lg:mt-0 max-w-sm text-right">
              <h1 className="font-heading text-[32px] md:text-[46px] lg:text-[56px] leading-[0.9] text-black uppercase">
                GET
                <br />
                TICKETS
                <br />
                NOW
              </h1>

              <div className="mt-6 space-y-4">
                <p className="text-black/75 text-[15px] font-light">
                  Discover the hottest events happening near you. Book instantly on tazaker.
                </p>
                <Link
                  to="/events"
                  className="inline-flex items-center justify-center h-12 px-9 rounded-full bg-black text-[#D4F700] text-[14px] font-semibold tracking-wide hover:bg-black/85 transition-colors"
                >
                  Start Exploring
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom copy + CTA row, Anghami-style */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 px-6 md:px-10 py-5 border-t border-black/10">
          <p className="font-heading text-[20px] md:text-[26px] lg:text-[30px] text-black uppercase">
            The world is listening
          </p>
          <Link
            to="/events"
            className="inline-flex items-center justify-center h-11 px-10 rounded-full bg-black text-[#D4F700] text-[14px] font-semibold tracking-wide hover:bg-black/85 transition-colors"
          >
            Start exploring
          </Link>
        </div>

        {/* Bottom accent stripes — Anghami-style */}
        <div className="flex h-[6px]">
          <div className="flex-1" style={{ backgroundColor: "#00E5FF" }} />
          <div className="flex-1" style={{ backgroundColor: "#FF00E5" }} />
          <div className="flex-1" style={{ backgroundColor: "#00FF6A" }} />
          <div className="flex-1" style={{ backgroundColor: "#D4F700" }} />
        </div>
      </div>
    </div>
  );
}
