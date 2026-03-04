import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown } from "lucide-react";
import { useState } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";

interface NavigationProps {
  forceLight?: boolean;
  blendMode?: boolean;
}

export const Navigation = ({ forceLight = false, blendMode = false }: NavigationProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50"
        style={blendMode ? { mixBlendMode: "difference" } : undefined}
      >
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center h-14 gap-6">
            {/* Wordmark — always white, mix-blend-mode: difference flips it */}
            <Link to="/" className="shrink-0">
              <span className="font-heading text-[14px] tracking-[0.1em] lowercase text-white">
                tazaker
              </span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-[380px]">
              <button
                onClick={() => setSearchOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-2 rounded-full text-[13px] font-light bg-white/5 backdrop-blur-md border border-white/10 text-white/50 hover:bg-white/10 transition-colors"
              >
                <Search className="h-4 w-4" />
                <span>Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6 ml-auto">
              <button className="flex items-center gap-1 text-[13px] font-light tracking-wide text-white/80 hover:text-white transition-colors">
                EXPLORE
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              <Link
                to="/vendor/auth"
                className="text-[13px] font-light tracking-wide text-white/80 hover:text-white transition-colors"
              >
                I'M AN ORGANIZER<sup className="text-[8px] ml-0.5">↗</sup>
              </Link>

              <Link to="/auth/phone">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full h-9 px-4 text-[12px] tracking-wide font-light border-white/20 text-white bg-transparent hover:bg-white/10"
                >
                  LOGIN / SIGN UP
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1 ml-auto">
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2.5 rounded-full text-white/80 hover:bg-white/10 transition-colors"
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                className="relative p-2.5 rounded-full text-white/80 hover:bg-white/10 transition-colors w-10 h-10 flex items-center justify-center"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                <span className="flex flex-col items-center justify-center w-5 h-5">
                  <span
                    className={`block h-[1.5px] w-5 bg-current rounded-full transition-all duration-300 ease-out ${
                      mobileMenuOpen ? "rotate-45 translate-y-[3px]" : ""
                    }`}
                  />
                  <span
                    className={`block h-[1.5px] w-5 bg-current rounded-full transition-all duration-300 ease-out mt-[4.5px] ${
                      mobileMenuOpen ? "-rotate-45 -translate-y-[3px]" : ""
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* These overlays must NOT inherit mix-blend-mode */}
      <FullScreenSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileNavOverlay isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </>
  );
};
