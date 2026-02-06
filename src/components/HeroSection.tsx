import heroGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  return (
    <section className="relative min-h-[75vh] bg-[#0a0a0a] overflow-visible">
      {/* Gradient on top-left corner - exactly like shotgun, full visibility */}
      <div className="absolute left-0 top-0 w-[50vw] max-w-[700px] h-auto z-0 pointer-events-none animate-fade-in">
        <img 
          src={heroGradient}
          alt=""
          aria-hidden="true"
          className="w-full h-auto object-contain"
          style={{ opacity: 0.85 }}
        />
      </div>
      
      {/* Content container */}
      <div className="relative z-10 container mx-auto px-4 lg:px-8 pt-24 lg:pt-28">
        {/* Hero Card - exactly like shotgun's rounded card */}
        <div className="relative rounded-2xl overflow-hidden bg-[#18181b] animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          {/* Subtle border effect */}
          <div className="absolute inset-0 rounded-2xl ring-1 ring-white/5" />
          
          <div className="relative flex flex-col lg:flex-row lg:items-stretch">
            {/* Left side - Text content */}
            <div className="flex flex-col justify-center p-8 lg:p-12 lg:py-14 max-lg:mx-auto max-lg:text-center lg:w-[45%]">
              <div className="flex flex-col gap-3">
                <h1 
                  className="font-heading text-[24px] md:text-[28px] lg:text-[32px] text-white leading-[1.1] tracking-[0.01em] opacity-0 animate-fade-in-up"
                  style={{ animationDelay: '0.2s' }}
                >
                  GRAB YOUR TICKET,
                  <br />
                  MAKE MEMORIES
                </h1>
                <p 
                  className="text-zinc-400 text-[15px] mt-1 opacity-0 animate-fade-in-up"
                  style={{ animationDelay: '0.3s' }}
                >
                  Download tazaker to find the best parties in town.
                </p>
              </div>
              
              {/* App Store buttons - exactly like shotgun - black rounded buttons */}
              <div 
                className="mt-8 flex flex-wrap items-center gap-3 max-lg:justify-center opacity-0 animate-fade-in-up"
                style={{ animationDelay: '0.4s' }}
              >
                <a 
                  href="#"
                  className="inline-flex items-center gap-2.5 h-[44px] px-5 rounded-full text-[13px] font-medium text-white bg-zinc-800 hover:bg-zinc-700 hover:scale-105 transition-all duration-300"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  App Store
                </a>
                <a 
                  href="#"
                  className="inline-flex items-center gap-2.5 h-[44px] px-5 rounded-full text-[13px] font-medium text-white bg-zinc-800 hover:bg-zinc-700 hover:scale-105 transition-all duration-300"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 9.99l-2.302 2.302-8.634-8.634z"/>
                  </svg>
                  Play Store
                </a>
              </div>
              
              {/* Rating - exactly like shotgun */}
              <div 
                className="mt-5 flex items-center gap-2.5 max-lg:justify-center opacity-0 animate-fade-in-up"
                style={{ animationDelay: '0.5s' }}
              >
                <span className="font-semibold text-white text-[15px]">4.9</span>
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
            
            {/* Right side - Phone mockups exactly like shotgun */}
            <div className="hidden lg:flex items-end justify-end lg:w-[55%] relative overflow-hidden">
              {/* Phone group container */}
              <div className="relative w-full h-[320px] flex items-end justify-center">
                {/* Back left phone (tickets screen) - angled */}
                <div 
                  className="absolute left-[10%] bottom-0 w-[130px] h-[260px] bg-zinc-900 rounded-[24px] border-[3px] border-zinc-700 shadow-2xl overflow-hidden transform -rotate-12 translate-y-8 z-0 opacity-0 animate-fade-in-left"
                  style={{ animationDelay: '0.4s' }}
                >
                  <div className="h-full bg-gradient-to-b from-zinc-800 to-zinc-900 pt-6 px-2">
                    <div className="text-[7px] text-zinc-500 mb-1">9:41</div>
                    <div className="w-3 h-3 text-zinc-500 mb-2 text-[10px]">✕</div>
                    <div className="space-y-1.5">
                      <div className="w-full h-10 bg-zinc-800 rounded-lg" />
                      <div className="w-full h-10 bg-zinc-800 rounded-lg" />
                    </div>
                  </div>
                </div>
                
                {/* Main center phone (home screen) - prominent */}
                <div 
                  className="relative w-[170px] h-[320px] bg-black rounded-[32px] border-[4px] border-zinc-600 shadow-2xl overflow-hidden z-20 opacity-0 animate-fade-in-up animate-float"
                  style={{ animationDelay: '0.3s' }}
                >
                  {/* Dynamic Island */}
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-6 bg-black rounded-full flex items-center justify-center z-20">
                    <div className="w-2.5 h-2.5 bg-zinc-800 rounded-full mr-8" />
                  </div>
                  {/* Status bar */}
                  <div className="absolute top-2 right-4 text-[8px] text-white flex items-center gap-1 z-20">
                    <span>9:41</span>
                  </div>
                  {/* Screen content */}
                  <div className="h-full bg-gradient-to-b from-zinc-900 to-black pt-10 px-2.5">
                    <div className="flex items-center gap-1 mb-1">
                      <span className="text-[7px] text-zinc-400">📍 Paris</span>
                      <span className="text-[9px] ml-auto text-zinc-500">♡</span>
                    </div>
                    <div className="text-[8px] text-white mb-0.5">Good evening Jeanne 👋</div>
                    <div className="text-[10px] text-white font-bold mb-2 tracking-wide">FOR YOU</div>
                    {/* Event cards row */}
                    <div className="flex gap-1.5 overflow-hidden">
                      <div className="w-14 h-[70px] bg-gradient-to-b from-amber-800 to-zinc-900 rounded-lg shrink-0 relative overflow-hidden">
                        <div className="absolute top-1 left-1 text-[5px] text-white bg-black/60 px-1 rounded">fri 24 nov</div>
                        <div className="absolute bottom-1 right-1 text-[7px] text-zinc-400">♡</div>
                      </div>
                      <div className="w-14 h-[70px] bg-gradient-to-b from-rose-700 to-zinc-900 rounded-lg shrink-0 relative overflow-hidden">
                        <div className="absolute top-1 left-1 text-[5px] text-white bg-black/60 px-1 rounded">sat 1 dec</div>
                        <div className="absolute bottom-1 right-1 text-[7px]">❤️</div>
                      </div>
                      <div className="w-14 h-[70px] bg-gradient-to-b from-teal-800 to-zinc-900 rounded-lg shrink-0 relative overflow-hidden">
                        <div className="absolute top-1 left-1 text-[5px] text-white bg-black/60 px-1 rounded">fri 10 jan</div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Back right phone (event page) - angled */}
                <div 
                  className="absolute right-[10%] bottom-0 w-[130px] h-[260px] bg-zinc-900 rounded-[24px] border-[3px] border-zinc-700 shadow-2xl overflow-hidden transform rotate-12 translate-y-8 z-0 opacity-0 animate-fade-in-right"
                  style={{ animationDelay: '0.5s' }}
                >
                  <div className="h-full bg-gradient-to-b from-purple-900/40 to-zinc-900 pt-6 px-2">
                    <div className="flex justify-between text-[7px] text-white/80 mb-2">
                      <span>←</span>
                      <span className="flex gap-1">♡ ↗</span>
                    </div>
                    <div className="w-full h-16 bg-gradient-to-b from-purple-700/40 to-zinc-800 rounded-lg mb-2 overflow-hidden">
                      <div className="w-full h-full bg-[url('https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=200')] bg-cover bg-center opacity-60" />
                    </div>
                    <div className="text-[7px] text-white font-bold tracking-wide">CITY OF GOD</div>
                    <div className="text-[5px] text-zinc-500">Venue • Paris</div>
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