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
  const [isWhiteSection, setIsWhiteSection] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
      
      // Check if we're in the white section (after dark hero + events section)
      const darkSectionHeight = window.innerHeight * 1.5;
      setIsWhiteSection(window.scrollY > darkSectionHeight);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Determine colors based on scroll position and section
  const isDark = !scrolled || !isWhiteSection;
  const bgClass = scrolled 
    ? isWhiteSection 
      ? "bg-white/95 backdrop-blur-md border-b border-zinc-200" 
      : "bg-[#0a0a0a]/95 backdrop-blur-md border-b border-zinc-800"
    : "bg-transparent";
  const textColor = isDark ? "text-white" : "text-zinc-900";
  const searchBg = isDark ? "bg-zinc-800/90 text-zinc-500 hover:bg-zinc-700/90" : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200";
  const buttonBorder = isDark ? "border-zinc-700 text-white hover:bg-zinc-800 hover:text-white" : "border-zinc-300 text-zinc-900 hover:bg-zinc-100";

  return (
    <>
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${bgClass}`}>
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center h-14 gap-8">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-6 w-6 rounded object-cover transition-transform duration-300 group-hover:scale-110"
              />
              <span className={`font-heading text-[15px] tracking-[0.15em] transition-colors duration-300 ${textColor}`}>
                TAZAKER
              </span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-[400px]">
              <button
                onClick={() => setSearchOpen(true)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-sm transition-all duration-300 ${searchBg}`}
              >
                <Search className="h-4 w-4" />
                <span className="text-left text-[13px]">Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8 ml-auto">
              <button className={`flex items-center gap-1.5 text-[13px] tracking-wide transition-all duration-300 hover:opacity-70 ${textColor}`}>
                EXPLORE
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
              </button>
              
              <Link
                to="/vendor/auth"
                className={`text-[13px] tracking-wide transition-all duration-300 hover:opacity-70 ${textColor} relative after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[1px] after:bg-current after:transition-all after:duration-300 hover:after:w-full`}
              >
                I'M AN ORGANIZER<sup className="text-[9px] ml-0.5 -top-1 relative">↗</sup>
              </Link>

              <LanguageSwitcher inverted={isDark} />
              
              <Link to="/auth/phone">
                <Button 
                  size="sm"
                  variant="outline"
                  className={`rounded-full h-9 px-5 text-[12px] tracking-wide font-medium bg-transparent transition-all duration-300 hover:scale-105 ${buttonBorder}`}
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1 ml-auto">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 transition-colors duration-300 ${textColor}`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <LanguageSwitcher inverted={isDark} />
              <button
                className={`p-2 transition-colors duration-300 ${textColor}`}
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