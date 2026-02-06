import { Button } from "@/components/ui/button";
import { Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import heroGradient from "@/assets/hero-gradient.jpeg";

export const HeroSection = () => {
  const { t } = useLanguage();

  return (
    <section className="relative pt-16 min-h-[80vh] flex items-center overflow-hidden">
      {/* Background Image with Gradient */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: `url(${heroGradient})`,
        }}
      />
      
      {/* Overlay for better text readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-transparent" />
      
      <div className="container mx-auto px-4 py-12 md:py-20 relative z-10">
        <div className="max-w-2xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-bold text-white leading-tight mb-6">
            {t("hero.title1")}<br />
            <span className="text-primary">{t("hero.title2")}</span> {t("hero.title3")}
          </h1>
          <p className="text-white/80 text-lg mb-8 max-w-md">
            {t("hero.subtitle")}
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <Link to="/events">
              <Button size="lg" className="bg-primary hover:bg-primary/90 h-12 px-8">
                {t("hero.exploreEvents")}
              </Button>
            </Link>
            <Link to="/vendor/auth">
              <Button 
                size="lg" 
                variant="outline" 
                className="h-12 px-8 border-white/30 text-white hover:bg-white/10 hover:text-white"
              >
                <Ticket className="h-4 w-4 mr-2" />
                {t("nav.imAnOrganizer")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
