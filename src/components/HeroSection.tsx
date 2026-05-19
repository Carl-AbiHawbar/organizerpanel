import { OptimizedImg } from "@/components/OptimizedImg";
import { Ticket3D } from "@/components/Ticket3D";
import shotgunGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  return (
    <section className="relative min-h-[650px] bg-[#0a0a0a] overflow-visible">
      {/* Gradient on top-left corner */}
      <div className="absolute left-0 top-0 w-[45vw] max-w-[600px] h-auto z-0 pointer-events-none">
        <OptimizedImg
          priority
          src={shotgunGradient}
          alt=""
          aria-hidden="true"
          sizes="(max-width: 1200px) 45vw, 600px"
          className="w-full h-auto object-contain opacity-80"
        />
      </div>

      <div className="relative z-10 container mx-auto px-4 lg:px-8 pt-20 lg:pt-24">
        <div className="relative rounded-2xl overflow-hidden bg-[#18181b]/80 backdrop-blur-sm border border-white/5">
          <div className="relative flex flex-col lg:flex-row">
            {/* Left side */}
            <div className="flex flex-col justify-center p-8 lg:p-12 max-lg:text-center lg:w-[45%]">
              <h1 className="font-heading text-[26px] md:text-[30px] lg:text-[36px] text-white leading-[1.1] tracking-[0.02em]">
                GRAB YOUR TICKET,
                <br />
                MAKE MEMORIES
              </h1>
              <p className="text-zinc-400 text-[15px] font-light mt-4 max-w-md">
                Download tazaker to find the best parties in town.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3 max-lg:justify-center">
                <a
                  href="#"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full text-[13px] font-light text-white bg-white/5 backdrop-blur border border-white/10 hover:bg-white/10 transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                  </svg>
                  App Store
                </a>
                <a
                  href="#"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full text-[13px] font-light text-white bg-white/5 backdrop-blur border border-white/10 hover:bg-white/10 transition-colors"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 9.99l-2.302 2.302-8.634-8.634z" />
                  </svg>
                  Play Store
                </a>
              </div>

              <div className="mt-4 flex items-center gap-2 max-lg:justify-center">
                <span className="font-semibold text-white text-[15px]">4.9</span>
                <div className="flex text-yellow-400 gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <svg key={i} className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <span className="text-zinc-500 text-[13px] font-light">50K+ App ratings</span>
              </div>
            </div>

            {/* Right side - 3D Ticket */}
            <div className="hidden lg:flex items-center justify-center lg:w-[55%] relative min-h-[400px]">
              <Ticket3D />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
