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
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4 lg:px-6">
          <div className="flex items-center h-14 gap-6">
            {/* Logo - exactly like shotgun */}
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-6 w-6 rounded object-cover"
              />
              <span className={`font-heading text-base tracking-[0.2em] ${
                scrolled ? "text-foreground" : "text-white"
              }`}>
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar - shotgun style */}
            <div className="hidden md:flex flex-1 max-w-md">
              <button
                onClick={() => setSearchOpen(true)}
                className={`w-full flex items-center gap-2 px-4 py-2 rounded-full text-sm transition-colors ${
                  scrolled 
                    ? "bg-muted text-muted-foreground hover:bg-muted/80" 
                    : "bg-zinc-800/80 text-zinc-400 hover:bg-zinc-700/80"
                }`}
              >
                <Search className="h-4 w-4 opacity-60" />
                <span className="text-left">Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation - exactly like shotgun */}
            <div className="hidden md:flex items-center gap-6 ml-auto">
              <button 
                className={`flex items-center gap-1 text-sm tracking-wide transition-colors ${
                  scrolled 
                    ? "text-foreground hover:text-foreground/70" 
                    : "text-white hover:text-white/70"
                }`}
              >
                EXPLORE
                <ChevronDown className="h-4 w-4" />
              </button>
              
              <Link
                to="/vendor/auth"
                className={`text-sm tracking-wide transition-colors ${
                  scrolled 
                    ? "text-foreground hover:text-foreground/70" 
                    : "text-white hover:text-white/70"
                }`}
              >
                I'M AN ORGANIZER<sup className="text-[8px] ml-0.5">↗</sup>
              </Link>

              <LanguageSwitcher inverted={!scrolled} />
              
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  variant="outline"
                  className={`rounded-sm h-9 px-4 text-xs tracking-wide font-medium ${
                    scrolled 
                      ? "border-border text-foreground hover:bg-muted" 
                      : "border-zinc-600 text-white hover:bg-zinc-800"
                  }`}
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1 ml-auto">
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

      <FullScreenSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileNavOverlay isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </>
  );
};