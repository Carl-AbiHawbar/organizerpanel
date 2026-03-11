import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown } from "lucide-react";
import { useState } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import { TazakerLogo } from "@/components/TazakerLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ImAnOrganizerLink } from "@/components/ImAnOrganizerLink";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavigationProps {
  forceLight?: boolean;
  blendMode?: boolean;
  /** When true (e.g. on login/signup page), nav has a solid black bar so it doesn't overlap content when scrolling */
  solidBackground?: boolean;
  /** Optional custom logo src for navbar (e.g. login page uses creamy cutout). Same size, no transparency change. */
  logoSrc?: string;
}

export const Navigation = ({ forceLight = false, blendMode = false, solidBackground = false, logoSrc }: NavigationProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { t } = useLanguage();

  return (
    <>
      <nav
        className={`fixed left-0 right-0 top-0 z-50 h-14 w-full max-w-[100vw] ${solidBackground ? "bg-[#0a0a0a] shadow-sm" : ""}`}
        style={blendMode && !solidBackground ? { mixBlendMode: "difference" } : undefined}
      >
        <div className="container mx-auto px-4 lg:px-8 h-full">
          <div className="flex items-center h-full gap-6">
            {/* Brand logo / wordmark */}
            <Link to="/" className="shrink-0 flex items-center">
              <TazakerLogo
                wordmarkOnly
                inverted
                size={logoSrc ? "sm" : "2xl"}
                logoSrc={logoSrc}
              />
            </Link>

            {/* Desktop Search Bar + EXPLORE dropdown (fixed next to search) */}
            <div className="hidden md:flex flex-1 max-w-[480px] items-center gap-2">
              <button
                onClick={() => setSearchOpen(true)}
                className="flex-1 flex items-center gap-3 px-4 py-2 rounded-full text-[13px] font-light bg-white/5 backdrop-blur-md border border-white/10 text-white/50 hover:bg-white/10 transition-colors min-w-0"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.search")}</span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="flex items-center gap-1.5 px-3 py-2 text-[13px] font-light tracking-wide text-white hover:text-white/90 outline-none data-[state=open]:text-white"
                  aria-label="Explore"
                >
                  <span className="uppercase">Explore</span>
                  <ChevronDown className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="min-w-[216px] w-auto pl-0 pt-0 pb-0 pr-[5%] bg-white/5 backdrop-blur-md border border-white/10 shadow-lg overflow-hidden"
                >
                  {[
                    { to: "/events?category=organizers", label: t("nav.organizers"), img: "/explore-drop-down/exploreDD-org(orange).jpg" },
                    { to: "/events?category=artists", label: t("nav.artists"), img: "/explore-drop-down/artist.jpg" },
                    { to: "/events?category=festivals", label: t("nav.festivals"), img: "/explore-drop-down/festival.jpg" },
                    { to: "/events?category=concerts", label: t("nav.concerts"), img: "/explore-drop-down/concert.jpg" },
                  ].map((item) => (
                    <DropdownMenuItem key={item.to} asChild className="text-white/90 hover:bg-white/10 focus:bg-white/10 focus:text-white cursor-pointer p-0">
                      <Link to={item.to} className="grid grid-cols-2 gap-2 w-full items-center">
                        <span className="text-[13px] font-light px-3 py-2.5 text-left">{item.label}</span>
                        <span className="min-w-0 w-full h-10 rounded overflow-hidden border border-white/10 bg-white/5 my-1.5">
                          <img src={item.img} alt="" className="w-full h-full object-cover" />
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-4 lg:gap-6 ml-auto">
              <LanguageSwitcher inverted />
              <ImAnOrganizerLink />

              <Link to="/vendor/auth">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full h-9 px-4 text-[12px] tracking-wide font-light border-white/20 text-white bg-transparent hover:bg-white/10"
                >
                  {t("nav.login").toUpperCase()} / {t("nav.signup").toUpperCase()}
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
