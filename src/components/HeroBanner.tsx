import { Link } from "react-router-dom";

export function HeroBanner() {
  return (
    <div className="container mx-auto px-4 lg:px-8">
      <div className="relative rounded-2xl overflow-hidden" style={{ backgroundColor: "#D4F700" }}>
        <div className="flex flex-col lg:flex-row min-h-[420px] md:min-h-[480px]">
          {/* Left — Hero Image */}
          <div className="relative lg:w-[60%] min-h-[260px] lg:min-h-full">
            <img
              src="https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1200&h=800&fit=crop"
              alt="Live concert crowd"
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
          <div className="flex flex-col justify-between lg:w-[40%] p-8 md:p-10 lg:p-12">
            <h1
              className="font-heading text-[32px] md:text-[42px] lg:text-[52px] leading-[0.95] tracking-tight text-black uppercase"
            >
              GET YOUR
              <br />
              TICKETS
            </h1>

            <div className="mt-6 lg:mt-auto space-y-4">
              <p className="text-black/70 text-[15px] font-light max-w-xs">
                Discover the hottest events happening near you. Book instantly on tazaker.
              </p>
              <Link
                to="/events"
                className="inline-flex items-center justify-center h-12 px-8 rounded-full bg-black text-[#D4F700] text-[14px] font-semibold tracking-wide hover:bg-black/85 transition-colors"
              >
                Start Exploring
              </Link>
            </div>
          </div>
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
