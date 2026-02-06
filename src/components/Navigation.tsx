import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

export const Navigation = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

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
            ? "bg-[#0a0a0a] border-b border-zinc-800" 
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center h-14 gap-8">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-6 w-6 rounded object-cover"
              />
              <span className="font-heading text-[15px] tracking-[0.15em] text-white">
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar - exactly like shotgun */}
            <div className="hidden md:flex flex-1 max-w-[400px]">
              <button
                onClick={() => setSearchOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-sm bg-zinc-800/90 text-zinc-500 hover:bg-zinc-700/90 transition-colors"
              >
                <Search className="h-4 w-4" />
                <span className="text-left text-[13px]">Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8 ml-auto">
              <button className="flex items-center gap-1.5 text-[13px] tracking-wide text-white hover:text-white/70 transition-colors">
                EXPLORE
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              
              <Link
                to="/vendor/auth"
                className="text-[13px] tracking-wide text-white hover:text-white/70 transition-colors"
              >
                I'M AN ORGANIZER<sup className="text-[9px] ml-0.5 -top-1 relative">↗</sup>
              </Link>

              <LanguageSwitcher inverted />
              
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  variant="outline"
                  className="rounded-full h-9 px-5 text-[12px] tracking-wide font-medium border-zinc-700 text-white bg-transparent hover:bg-zinc-800 hover:text-white"
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1 ml-auto">
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2 text-white"
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <LanguageSwitcher inverted />
              <button
                className="p-2 text-white"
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