import shotgunGradient from "@/assets/hero-gradient.jpeg";
import phoneHome from "@/assets/phone-home.webp";
import phoneTickets from "@/assets/phone-tickets.webp";
import phoneEvent from "@/assets/phone-event.webp";

export const HeroSection = () => {
  // Use fallback images if the actual phone mockups aren't available
  const hasPhoneImages = false; // Set to true when actual images are added

  return (
    <section className="relative min-h-[600px] bg-[#0a0a0a] overflow-visible">
      {/* Gradient on top-left corner - exactly like shotgun */}
      <div className="absolute left-0 top-0 w-[45vw] max-w-[600px] h-auto z-0 pointer-events-none">
        <img 
          src={shotgunGradient}
          alt=""
          aria-hidden="true"
          className="w-full h-auto object-contain opacity-90"
        />
      </div>
      
      {/* Content container */}
      <div className="relative z-10 container mx-auto px-4 lg:px-8 pt-20 lg:pt-24">
        {/* Hero Card - exactly like shotgun's rounded card */}
        <div className="relative rounded-2xl overflow-hidden bg-[#18181b]">
          <div className="relative flex flex-col lg:flex-row">
            {/* Left side - Text content */}
            <div className="flex flex-col justify-center p-8 lg:p-12 max-lg:text-center lg:w-[42%]">
              <h1 className="font-heading text-[26px] md:text-[30px] lg:text-[34px] text-white leading-[1.1] tracking-[0.02em]">
                GRAB YOUR TICKET,
                <br />
                MAKE MEMORIES
              </h1>
              <p className="text-zinc-400 text-[15px] mt-4">
                Download tazaker to find the best parties in town.
              </p>
              
              {/* App Store buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3 max-lg:justify-center">
                <a 
                  href="#"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full text-[13px] font-medium text-white bg-[#27272a] hover:bg-[#3f3f46] transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  App Store
                </a>
                <a 
                  href="#"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full text-[13px] font-medium text-white bg-[#27272a] hover:bg-[#3f3f46] transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 9.99l-2.302 2.302-8.634-8.634z"/>
                  </svg>
                  Play Store
                </a>
              </div>
              
              {/* Rating */}
              <div className="mt-4 flex items-center gap-2 max-lg:justify-center">
                <span className="font-bold text-white text-[15px]">4.9</span>
                <div className="flex text-yellow-400 gap-0.5">
                  {[1,2,3,4,5].map((i) => (
                    <svg key={i} className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                  ))}
                </div>
                <span className="text-zinc-500 text-[13px]">50K+ App ratings</span>
              </div>
            </div>
            
            {/* Right side - Phone mockups */}
            <div className="hidden lg:flex items-end justify-center lg:w-[58%] relative min-h-[350px]">
              {/* Phone mockups container */}
              <div className="relative flex items-end justify-center w-full h-full pb-0">
                {/* Left phone - Tickets */}
                <div className="absolute left-[8%] bottom-0 w-[140px] transform -rotate-12 translate-y-4">
                  <div className="bg-black rounded-[28px] p-1 shadow-2xl">
                    <div className="bg-zinc-900 rounded-[24px] overflow-hidden aspect-[9/19]">
                      <div className="h-full bg-gradient-to-b from-zinc-800 to-zinc-900 p-3 pt-8">
                        <div className="text-[8px] text-zinc-400 mb-4">✕</div>
                        <div className="space-y-2">
                          <div className="bg-zinc-800 rounded-lg h-14 w-full" />
                          <div className="bg-zinc-800 rounded-lg h-14 w-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Center phone - Home (main) */}
                <div className="relative w-[180px] z-20 -mb-4">
                  <div className="bg-black rounded-[36px] p-1.5 shadow-2xl">
                    <div className="bg-zinc-900 rounded-[30px] overflow-hidden aspect-[9/19]">
                      {/* Dynamic Island */}
                      <div className="relative">
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-24 h-7 bg-black rounded-full z-10" />
                        <div className="absolute top-2 right-4 text-[9px] text-white z-10">9:41</div>
                      </div>
                      <div className="h-full bg-gradient-to-b from-zinc-900 to-black p-3 pt-12">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[8px] text-zinc-400">📍 Beirut</span>
                          <span className="text-[10px] text-zinc-500">♡</span>
                        </div>
                        <div className="text-[9px] text-white mb-1">Good evening 👋</div>
                        <div className="text-[11px] text-white font-bold mb-3 tracking-wide">FOR YOU</div>
                        <div className="flex gap-2 overflow-hidden">
                          <div className="w-16 h-20 bg-gradient-to-b from-amber-700/80 to-zinc-900 rounded-lg shrink-0 relative">
                            <div className="absolute top-1 left-1 text-[6px] text-white bg-black/60 px-1 rounded">fri 24 nov</div>
                            <div className="absolute bottom-1 right-1 text-[8px]">♡</div>
                          </div>
                          <div className="w-16 h-20 bg-gradient-to-b from-rose-600/80 to-zinc-900 rounded-lg shrink-0 relative">
                            <div className="absolute top-1 left-1 text-[6px] text-white bg-black/60 px-1 rounded">sat 1 dec</div>
                            <div className="absolute bottom-1 right-1 text-[8px]">❤️</div>
                          </div>
                          <div className="w-16 h-20 bg-gradient-to-b from-teal-700/80 to-zinc-900 rounded-lg shrink-0 relative">
                            <div className="absolute top-1 left-1 text-[6px] text-white bg-black/60 px-1 rounded">fri 10 jan</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Right phone - Event Page */}
                <div className="absolute right-[8%] bottom-0 w-[140px] transform rotate-12 translate-y-4">
                  <div className="bg-black rounded-[28px] p-1 shadow-2xl">
                    <div className="bg-zinc-900 rounded-[24px] overflow-hidden aspect-[9/19]">
                      <div className="h-full bg-gradient-to-b from-purple-900/50 to-zinc-900 p-3 pt-8">
                        <div className="flex justify-between text-[8px] text-white/70 mb-3">
                          <span>←</span>
                          <span>♡ ↗</span>
                        </div>
                        <div className="bg-gradient-to-b from-purple-600/40 to-zinc-800 rounded-lg h-20 mb-2" />
                        <div className="text-[8px] text-white font-bold">CITY OF GOD</div>
                        <div className="text-[6px] text-zinc-500">Venue • Beirut</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};