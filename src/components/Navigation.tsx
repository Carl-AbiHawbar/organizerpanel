import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, ChevronDown } from "lucide-react";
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

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled 
            ? "bg-background border-b border-border" 
            : "bg-black"
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14 gap-4">
            {/* Logo - Shotgun style */}
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-7 w-7 rounded-lg object-cover"
              />
              <span className={`font-heading text-lg tracking-wider ${
                scrolled ? "text-foreground" : "text-white"
              }`}>
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar - Shotgun style gray pill */}
            <div className="hidden md:flex flex-1 max-w-sm mx-4">
              <button
                onClick={() => setSearchOpen(true)}
                className={`w-full flex items-center gap-3 px-4 py-2 rounded-full text-sm transition-colors ${
                  scrolled 
                    ? "bg-muted text-muted-foreground hover:bg-muted/80" 
                    : "bg-white/10 text-white/60 hover:bg-white/15"
                }`}
              >
                <Search className="h-4 w-4" />
                <span>Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation - Shotgun style */}
            <div className="hidden md:flex items-center gap-4">
              <button 
                className={`flex items-center gap-1 text-sm font-medium tracking-wide transition-colors ${
                  scrolled 
                    ? "text-foreground hover:text-foreground/80" 
                    : "text-white hover:text-white/80"
                }`}
              >
                EXPLORE
                <ChevronDown className="h-4 w-4" />
              </button>
              
              <Link
                to="/vendor/auth"
                className={`text-sm font-medium tracking-wide transition-colors flex items-center gap-0.5 ${
                  scrolled 
                    ? "text-foreground hover:text-foreground/80" 
                    : "text-white hover:text-white/80"
                }`}
              >
                I'M AN ORGANIZER
                <span className="text-[10px] relative -top-1">↗</span>
              </Link>

              <LanguageSwitcher inverted={!scrolled} />
              
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  className={`rounded-full px-4 h-8 text-xs font-medium tracking-wide ${
                    scrolled 
                      ? "bg-foreground text-background hover:bg-foreground/90" 
                      : "bg-white text-black hover:bg-white/90"
                  }`}
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 transition-colors ${
                  scrolled ? "text-foreground" : "text-white"
                }`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <LanguageSwitcher inverted={!scrolled} />
              <button
                className={`p-2 ${scrolled ? "text-foreground" : "text-white"}`}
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