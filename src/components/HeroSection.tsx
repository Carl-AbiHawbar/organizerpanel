import { Button } from "@/components/ui/button";
import { Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import heroGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  const { t } = useLanguage();

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden">
      {/* Background Image with Gradient - Full screen like shotgun */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: `url(${heroGradient})`,
        }}
      />
      
      {/* Dark overlay for text readability */}
      <div className="absolute inset-0 bg-gradient-to-br from-black/40 via-transparent to-black/20" />
      
      <div className="container mx-auto px-4 py-20 relative z-10">
        <div className="max-w-3xl mx-auto text-center md:text-left md:mx-0">
          {/* Main Heading - Shotgun style uppercase */}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-heading text-white leading-[1.1] mb-6">
            GRAB YOUR TICKET,
            <br />
            <span className="text-primary">MAKE MEMORIES</span>
          </h1>
          
          <p className="text-white/70 text-lg md:text-xl mb-8 max-w-lg font-body">
            {t("hero.subtitle")}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start">
            <Link to="/events">
              <Button 
                size="lg" 
                className="bg-primary hover:bg-primary/90 h-12 px-8 rounded-full text-base font-semibold"
              >
                {t("hero.exploreEvents")}
              </Button>
            </Link>
            <Link to="/vendor/auth">
              <Button 
                size="lg" 
                variant="outline" 
                className="h-12 px-8 rounded-full border-white/30 text-white hover:bg-white/10 hover:text-white"
              >
                <Ticket className="h-4 w-4 mr-2" />
                {t("nav.imAnOrganizer")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
      
      {/* Bottom gradient fade to white */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
};