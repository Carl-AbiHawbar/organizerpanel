import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, ChevronDown } from "lucide-react";
import { useState } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";

interface NavigationProps {
  forceLight?: boolean;
}

export const Navigation = ({ forceLight = false }: NavigationProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // When forceLight is true (white section visible), nav elements become dark
  const isDark = !forceLight;

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          forceLight
            ? "bg-white/90 backdrop-blur-xl border-b border-zinc-200/50"
            : "bg-transparent"
        }`}
        style={{ mixBlendMode: forceLight ? "normal" : "normal" }}
      >
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center h-14 gap-6">
            {/* Wordmark */}
            <Link to="/" className="shrink-0">
              <span
                className={`font-heading text-[14px] tracking-[0.1em] lowercase transition-colors duration-500 ${
                  isDark ? "text-white" : "text-zinc-900"
                }`}
              >
                tazaker
              </span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-[380px]">
              <button
                onClick={() => setSearchOpen(true)}
                className={`w-full flex items-center gap-3 px-4 py-2 rounded-full text-[13px] font-light transition-colors ${
                  isDark
                    ? "bg-white/5 backdrop-blur-md border border-white/10 text-zinc-500 hover:bg-white/10"
                    : "bg-zinc-100 border border-zinc-200 text-zinc-500 hover:bg-zinc-200"
                }`}
              >
                <Search className="h-4 w-4" />
                <span>Search for an event, artist, organizer or city</span>
              </button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6 ml-auto">
              <button
                className={`flex items-center gap-1 text-[13px] font-light tracking-wide transition-colors ${
                  isDark
                    ? "text-white/80 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                EXPLORE
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              <Link
                to="/vendor/auth"
                className={`text-[13px] font-light tracking-wide transition-colors ${
                  isDark
                    ? "text-white/80 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                I'M AN ORGANIZER<sup className="text-[8px] ml-0.5">↗</sup>
              </Link>

              <Link to="/auth/phone">
                <Button
                  size="sm"
                  variant="outline"
                  className={`rounded-full h-9 px-4 text-[12px] tracking-wide font-light ${
                    isDark
                      ? "border-white/20 text-white bg-transparent hover:bg-white/10"
                      : "border-zinc-300 text-zinc-900 bg-transparent hover:bg-zinc-100"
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
                className={`p-2.5 rounded-full transition-colors ${
                  isDark
                    ? "text-white/80 hover:bg-white/10"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                className={`p-2.5 rounded-full transition-colors ${
                  isDark
                    ? "text-white/80 hover:bg-white/10"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu className="h-5 w-5" />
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
