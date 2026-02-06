import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, Ticket, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

export const Navigation = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isInverted = !scrolled;

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled 
            ? "bg-background/95 backdrop-blur-lg border-b border-border" 
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-8 w-8 rounded-full object-cover"
              />
              <span className={`font-heading text-xl hidden sm:block ${
                isInverted ? "text-white" : "text-foreground"
              }`}>
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar - Shotgun style */}
            <div className="hidden md:flex flex-1 max-w-md mx-4">
              <button
                onClick={() => setSearchOpen(true)}
                className={`w-full flex items-center gap-3 px-4 py-2 rounded-full transition-colors ${
                  isInverted 
                    ? "bg-white/10 hover:bg-white/20 text-white/60" 
                    : "bg-muted hover:bg-muted/80 text-muted-foreground"
                }`}
              >
                <Search className="h-4 w-4" />
                <span className="text-sm">{t("nav.search")}</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6">
              <button 
                className={`flex items-center gap-1 text-sm font-medium transition-colors ${
                  isInverted 
                    ? "text-white/80 hover:text-white" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                EXPLORE
                <ChevronDown className="h-4 w-4" />
              </button>
              
              <Link
                to="/vendor/auth"
                className={`text-sm font-medium transition-colors flex items-center gap-1 ${
                  isInverted 
                    ? "text-white/80 hover:text-white" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t("nav.imAnOrganizer").toUpperCase()}
                <span className="text-xs">↗</span>
              </Link>
            </div>

            {/* Desktop Right Side */}
            <div className="hidden md:flex items-center gap-2">
              <LanguageSwitcher inverted={isInverted} />
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  className={`rounded-full px-4 ${
                    isInverted 
                      ? "bg-white text-foreground hover:bg-white/90" 
                      : "bg-foreground text-background hover:bg-foreground/90"
                  }`}
                >
                  {t("nav.login").toUpperCase()} / {t("nav.signup").toUpperCase()}
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 transition-colors ${
                  isInverted ? "text-white" : "text-foreground"
                }`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <LanguageSwitcher inverted={isInverted} />
              <button
                className={`p-2 ${isInverted ? "text-white" : "text-foreground"}`}
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Full Screen Search Overlay */}
      <FullScreenSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Mobile Navigation Overlay */}
      <MobileNavOverlay isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </>
  );
};