import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, Search, Ticket } from "lucide-react";
import { useState, useEffect } from "react";
import { TazakerLogo } from "@/components/TazakerLogo";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

export const Navigation = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const handleScroll = () => {
      // Single threshold transition - black to white
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: t("nav.events"), href: "/events" },
    { label: t("nav.howItWorks"), href: "/how-it-works" },
    { label: t("nav.help"), href: "/help" },
  ];

  const isInverted = !scrolled;

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 right-0 z-50 backdrop-blur-lg border-b transition-all duration-500 ${
          scrolled 
            ? "bg-background/95 border-border" 
            : "bg-transparent border-white/10"
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center">
              <TazakerLogo size="md" inverted={isInverted} />
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`text-sm transition-colors ${
                    isInverted 
                      ? "text-white/70 hover:text-white" 
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                to="/vendor/auth"
                className={`text-sm font-medium transition-colors flex items-center gap-2 ${
                  isInverted 
                    ? "text-white hover:text-primary" 
                    : "text-foreground hover:text-primary"
                }`}
              >
                <Ticket className="h-4 w-4" />
                {t("nav.imAnOrganizer")}
              </Link>
            </div>

            {/* Desktop Right Side */}
            <div className="hidden md:flex items-center gap-2">
              <LanguageSwitcher inverted={isInverted} />
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 transition-colors ${
                  isInverted 
                    ? "text-white/70 hover:text-white" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <Link to="/auth/phone">
                <Button 
                  variant="ghost" 
                  size="sm"
                  className={isInverted ? "text-white hover:bg-white/10" : ""}
                >
                  {t("nav.login")}
                </Button>
              </Link>
              <Link to="/auth/phone">
                <Button size="sm" className="bg-primary hover:bg-primary/90">
                  {t("nav.signup")}
                </Button>
              </Link>
            </div>

            {/* Mobile Right Side */}
            <div className="flex md:hidden items-center gap-1">
              <LanguageSwitcher inverted={isInverted} />
              <button
                onClick={() => setSearchOpen(true)}
                className={`p-2 transition-colors ${
                  isInverted ? "text-white" : "text-foreground"
                }`}
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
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
