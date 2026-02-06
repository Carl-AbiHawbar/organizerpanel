import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { Apple, Play } from "lucide-react";
import heroGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  const { t } = useLanguage();

  return (
    <section className="relative min-h-screen bg-black overflow-hidden">
      {/* Gradient background on the left side - like shotgun */}
      <div 
        className="absolute left-0 top-0 bottom-0 w-1/2 bg-cover bg-center opacity-60"
        style={{ 
          backgroundImage: `url(${heroGradient})`,
        }}
      />
      
      {/* Content container */}
      <div className="relative z-10 container mx-auto px-4 pt-24 pb-16">
        {/* Hero Card - like shotgun's rounded card */}
        <div className="bg-zinc-900/80 backdrop-blur-sm rounded-3xl p-8 md:p-12 max-w-5xl mx-auto">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            {/* Left side - Text content */}
            <div className="space-y-6">
              <h1 className="font-heading text-4xl md:text-5xl text-white leading-tight tracking-wide">
                GRAB YOUR TICKET,
                <br />
                MAKE MEMORIES
              </h1>
              
              <p className="text-white/60 text-base md:text-lg">
                Download tazaker to find the best parties in town.
              </p>
              
              {/* App Store buttons - Shotgun style */}
              <div className="flex flex-wrap gap-3">
                <Button 
                  variant="outline" 
                  className="bg-transparent border-white/30 text-white hover:bg-white/10 rounded-full h-11 px-5 gap-2"
                >
                  <Apple className="h-5 w-5" />
                  App Store
                </Button>
                <Button 
                  variant="outline" 
                  className="bg-transparent border-white/30 text-white hover:bg-white/10 rounded-full h-11 px-5 gap-2"
                >
                  <Play className="h-5 w-5" />
                  Play Store
                </Button>
              </div>
              
              {/* Rating */}
              <div className="flex items-center gap-2 text-white/60 text-sm">
                <span className="font-semibold text-white">4.9</span>
                <div className="flex text-yellow-400">
                  {"★★★★★".split("").map((star, i) => (
                    <span key={i}>{star}</span>
                  ))}
                </div>
                <span>50K+ App ratings</span>
              </div>
            </div>
            
            {/* Right side - Phone mockups placeholder */}
            <div className="hidden md:flex justify-center items-center">
              <div className="relative">
                {/* Main phone */}
                <div className="w-48 h-96 bg-zinc-800 rounded-[2.5rem] border-4 border-zinc-700 shadow-2xl overflow-hidden">
                  <div className="bg-gradient-to-br from-primary/30 to-accent/30 h-full flex items-center justify-center">
                    <span className="text-white/40 text-sm">App Preview</span>
                  </div>
                </div>
                {/* Side phone */}
                <div className="absolute -left-16 top-8 w-36 h-72 bg-zinc-800 rounded-[2rem] border-4 border-zinc-700 shadow-xl overflow-hidden opacity-60">
                  <div className="bg-gradient-to-br from-accent/30 to-primary/30 h-full"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};