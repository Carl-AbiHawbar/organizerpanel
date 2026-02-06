import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import heroGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  const { t } = useLanguage();

  return (
    <section className="relative min-h-screen bg-[#0a0a0a]">
      {/* Gradient on top-left corner - exactly like shotgun */}
      <img 
        src={heroGradient}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-0 w-[50vw] max-w-[700px] opacity-70"
      />
      
      {/* Content container */}
      <div className="relative z-10 container mx-auto px-4 lg:px-6 pt-20 lg:pt-24">
        {/* Hero Card - exactly like shotgun's rounded card */}
        <div className="relative rounded-2xl shadow-xl overflow-hidden">
          {/* Card background with subtle border */}
          <div className="absolute inset-0 bg-[#18181b] rounded-2xl" />
          <div className="absolute inset-0 rounded-2xl ring-1 ring-white/10" />
          
          <div className="relative flex flex-col lg:flex-row lg:justify-between">
            {/* Left side - Text content */}
            <div className="flex flex-col p-8 lg:p-12 xl:p-16 max-lg:mx-auto max-lg:text-center lg:max-w-[40vw]">
              <div className="flex flex-col gap-2 max-lg:items-center">
                <h1 className="font-heading text-xl md:text-2xl text-white max-w-[380px] leading-tight">
                  GRAB YOUR TICKET,
                  <br />
                  MAKE MEMORIES
                </h1>
                <p className="text-zinc-400 text-sm md:text-base">
                  Download tazaker to find the best parties in town.
                </p>
              </div>
              
              {/* App Store buttons - exactly like shotgun */}
              <div className="mt-6 lg:mt-10 flex flex-wrap items-center gap-4 max-lg:justify-center">
                <a 
                  href="#"
                  className="inline-flex items-center gap-2 h-10 px-4 py-2 rounded-sm text-sm tracking-wider text-white border border-zinc-600 hover:bg-zinc-800 transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  App Store
                </a>
                <a 
                  href="#"
                  className="inline-flex items-center gap-2 h-10 px-4 py-2 rounded-sm text-sm tracking-wider text-white border border-zinc-600 hover:bg-zinc-800 transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3 20.5v-17c0-.83.67-1.5 1.5-1.5.31 0 .61.1.86.28l15.32 8.5c.5.28.82.83.82 1.42 0 .59-.32 1.14-.82 1.42l-15.32 8.5c-.25.18-.55.28-.86.28-.83 0-1.5-.67-1.5-1.5z"/>
                  </svg>
                  Play Store
                </a>
              </div>
              
              {/* Rating - exactly like shotgun */}
              <div className="mt-4 flex items-center gap-2 text-sm max-lg:justify-center">
                <span className="font-semibold text-white">4.9</span>
                <div className="flex text-yellow-400 text-xs gap-0.5">
                  {[1,2,3,4,5].map((i) => (
                    <svg key={i} className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                  ))}
                </div>
                <span className="text-zinc-500">50K+ App ratings</span>
              </div>
            </div>
            
            {/* Right side - Phone mockups placeholder */}
            <div className="hidden lg:flex items-center justify-center p-8 lg:p-12">
              <div className="relative w-[320px] h-[280px]">
                {/* Back phone */}
                <div className="absolute left-0 top-4 w-[120px] h-[240px] bg-zinc-800 rounded-[24px] border-2 border-zinc-700 shadow-xl overflow-hidden transform -rotate-6">
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 w-12 h-1.5 bg-zinc-700 rounded-full" />
                  <div className="h-full bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center">
                    <span className="text-zinc-600 text-xs">Preview</span>
                  </div>
                </div>
                {/* Front phone */}
                <div className="absolute right-0 top-0 w-[160px] h-[280px] bg-zinc-900 rounded-[32px] border-4 border-zinc-700 shadow-2xl overflow-hidden z-10">
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 w-16 h-5 bg-zinc-800 rounded-full flex items-center justify-center">
                    <div className="w-2 h-2 bg-zinc-700 rounded-full" />
                  </div>
                  <div className="h-full bg-gradient-to-br from-primary/20 to-accent/20 pt-8 px-2">
                    <div className="text-[8px] text-zinc-400 mb-1">Good evening 👋</div>
                    <div className="text-[10px] text-white font-bold mb-2">FOR YOU</div>
                    <div className="flex gap-1">
                      <div className="w-10 h-14 bg-zinc-800 rounded" />
                      <div className="w-10 h-14 bg-zinc-800 rounded" />
                      <div className="w-10 h-14 bg-zinc-800 rounded" />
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