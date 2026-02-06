import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, Ticket } from "lucide-react";
import { useState, useEffect } from "react";
import { TazakerLogo } from "@/components/TazakerLogo";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";

export const Navigation = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const threshold = 100;
      
      setScrolled(scrollY > 10);
      
      // Calculate scroll progress for gradient (0 to 1)
      const progress = Math.min(scrollY / threshold, 1);
      setScrollProgress(progress);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Events", href: "/events" },
    { label: "How it works", href: "/how-it-works" },
    { label: "Help", href: "/help" },
  ];

  // Dynamic background based on scroll
  const navBackground = scrollProgress < 1 
    ? `rgba(0, 0, 0, ${0.9 - scrollProgress * 0.9})`
    : "rgba(255, 255, 255, 0.95)";
  
  const textColorClass = scrollProgress < 0.5 ? "text-white" : "text-foreground";
  const mutedTextClass = scrollProgress < 0.5 ? "text-white/70" : "text-muted-foreground";

  return (
    <>
      <nav 
        className="fixed top-0 left-0 right-0 z-50 backdrop-blur-lg border-b transition-all duration-300"
        style={{ 
          backgroundColor: navBackground,
          borderColor: scrollProgress < 0.5 ? "rgba(255,255,255,0.1)" : "hsl(var(--border))"
        }}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center">
              <TazakerLogo size="md" inverted={scrollProgress < 0.5} />
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`text-sm ${mutedTextClass} hover:${textColorClass} transition-colors`}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                to="/vendor/auth"
                className={`text-sm font-medium ${textColorClass} hover:text-primary transition-colors flex items-center gap-2`}
              >
                <Ticket className="h-4 w-4" />
                I'm an Organizer
              </Link>
            </div>

            {/* Desktop Right Side */}
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 ${mutedTextClass} hover:${textColorClass} transition-colors`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <Link to="/auth/phone">
                <Button 
                  variant="ghost" 
                  size="sm"
                  className={scrollProgress < 0.5 ? "text-white hover:bg-white/10" : ""}
                >
                  Login
                </Button>
              </Link>
              <Link to="/auth/phone">
                <Button size="sm" className="bg-primary hover:bg-primary/90">
                  Sign up
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-2">
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 ${textColorClass} transition-colors`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                className={`p-2 ${textColorClass}`}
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
