import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

export const Navigation = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isWhiteSection, setIsWhiteSection] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
      const darkSectionHeight = window.innerHeight * 1.8;
      setIsWhiteSection(window.scrollY > darkSectionHeight);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isDark = !isWhiteSection;
  const bgClass = scrolled 
    ? isWhiteSection 
      ? "bg-white border-b border-zinc-200" 
      : "bg-[#0a0a0a] border-b border-zinc-800/50"
    : "bg-transparent";

  return (
    <>
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${bgClass}`}>
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center h-14 gap-6">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-6 w-6 rounded object-cover"
              />
              <span className={`font-heading text-[14px] tracking-[0.15em] transition-colors ${isDark ? 'text-white' : 'text-zinc-900'}`}>
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-[380px]">
              <button
                onClick={() => setSearchOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-2 rounded-full text-[13px] bg-[#27272a] text-zinc-500 hover:bg-[#3f3f46] transition-colors"
              >
                <Search className="h-4 w-4" />
                <span>Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6 ml-auto">
              <button className={`flex items-center gap-1 text-[13px] tracking-wide transition-colors ${isDark ? 'text-white hover:text-white/70' : 'text-zinc-900 hover:text-zinc-600'}`}>
                EXPLORE
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              
              <Link
                to="/vendor/auth"
                className={`text-[13px] tracking-wide transition-colors ${isDark ? 'text-white hover:text-white/70' : 'text-zinc-900 hover:text-zinc-600'}`}
              >
                I'M AN ORGANIZER<sup className="text-[8px] ml-0.5">↗</sup>
              </Link>
              
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  variant="outline"
                  className={`rounded-full h-9 px-4 text-[12px] tracking-wide font-medium ${
                    isDark 
                      ? 'border-zinc-600 text-white bg-transparent hover:bg-zinc-800' 
                      : 'border-zinc-300 text-zinc-900 bg-transparent hover:bg-zinc-100'
                  }`}
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-2 ml-auto">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 ${isDark ? 'text-white' : 'text-zinc-900'}`}
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                className={`p-2 ${isDark ? 'text-white' : 'text-zinc-900'}`}
                onClick={() => setMobileMenuOpen(true)}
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