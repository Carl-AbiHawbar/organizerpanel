import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { MobileNavOverlay } from "@/components/MobileNavOverlay";
import { TazakerLogo } from "@/components/TazakerLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ImAnOrganizerLink } from "@/components/ImAnOrganizerLink";
import { useLanguage } from "@/contexts/LanguageContext";
import { getOrganizerToken, removeOrganizerToken, clearSessionExpiry } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function getInitialsFromEmail(email: string | null): string {
  if (!email || !email.includes("@")) return "?";
  const part = email.split("@")[0].trim();
  if (!part) return "?";
  const two = part.slice(0, 2).toUpperCase();
  return two.length === 2 ? two : two[0] || "?";
}

interface NavigationProps {
  forceLight?: boolean;
  blendMode?: boolean;
  /** When true (e.g. on login/signup page), nav has a solid black bar so it doesn't overlap content when scrolling */
  solidBackground?: boolean;
  /** Optional custom logo src for navbar (e.g. login page uses creamy cutout). Same size, no transparency change. */
  logoSrc?: string;
}

const MD_BREAKPOINT = 768;

export const Navigation = ({ forceLight = false, blendMode = false, solidBackground = false, logoSrc }: NavigationProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [scrollCloseSignal, setScrollCloseSignal] = useState(0);
  const [isDesktopNav, setIsDesktopNav] = useState(
    typeof window !== "undefined" ? window.innerWidth >= MD_BREAKPOINT : true
  );
  const { t, dir } = useLanguage();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const navCurveClass = dir === "rtl" ? "rounded-br-[10%]" : "rounded-bl-[10%]";
  const isOrganizerLoggedIn = !!getOrganizerToken();
  const organizerEmail = typeof window !== "undefined" ? localStorage.getItem("organizerEmail") : null;
  const organizerInitials = getInitialsFromEmail(organizerEmail);

  const handleSignOut = () => {
    removeOrganizerToken();
    clearSessionExpiry();
    localStorage.removeItem("organizerEmail");
    localStorage.removeItem("organizerName");
    setMobileMenuOpen(false);
    toast({ title: "Signed out successfully" });
    navigate("/");
  };

  const exploreMenuItems = [
    { to: "/organizers", label: t("nav.organizers"), img: "/explore-drop-down/exploreDD-org(orange).jpg" },
    { to: "/artists", label: t("nav.artists"), img: "/explore-drop-down/artist.jpg" },
    { to: "/festivals", label: t("nav.festivals"), img: "/explore-drop-down/festival.jpg" },
    { to: "/concerts", label: t("nav.concerts"), img: "/explore-drop-down/concert.jpg" },
  ] as const;

  const exploreContentClassName = `min-w-[216px] w-auto pl-0 pt-0 pb-0 pr-[5%] border border-white/10 shadow-lg overflow-hidden ${
    solidBackground ? "bg-[#050505]" : "bg-black/60 backdrop-blur-sm"
  }`;

  /* Desktop vs mobile: only one Search+Explore row is visible at a time; mobile Explore uses modal={false} so no invisible layer blocks taps */
  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${MD_BREAKPOINT}px)`);
    const onChange = () => {
      const next = mql.matches;
      setIsDesktopNav(next);
      if (!next) setExploreOpen(false);
    };
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const closeDropdowns = () => {
      setExploreOpen(false);
      setScrollCloseSignal((v) => v + 1);
    };

    // Close on wheel immediately; use capture so we run before dropdown, passive so page still scrolls
    const handleWheel = () => closeDropdowns();
    window.addEventListener("wheel", handleWheel, { passive: true, capture: true });

    // Also close when page scrolls (e.g. keyboard, scrollbar, touch)
    window.addEventListener("scroll", closeDropdowns, { passive: true });

    return () => {
      window.removeEventListener("wheel", handleWheel, { capture: true });
      window.removeEventListener("scroll", closeDropdowns);
    };
  }, []);

  return (
    <>
      <nav
        className={`fixed left-0 right-0 top-0 z-50 h-14 w-full max-w-[100vw] ${navCurveClass} ${solidBackground ? "bg-[#232323] shadow-sm" : "bg-black/60 backdrop-blur-sm"}`}
      >
        <div className="container mx-auto px-4 lg:px-8 h-full">
          <div className="flex items-center h-full gap-6">
            {/* Brand logo / wordmark: on home scroll to top, else go to home (Home page scrolls to top on mount) */}
            <Link
              to="/"
              className="shrink-0 flex items-center"
              onClick={(e) => {
                if (pathname === "/") {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            >
              <TazakerLogo
                wordmarkOnly
                inverted
                size={logoSrc ? "sm" : "2xl"}
                logoSrc={logoSrc}
              />
            </Link>

            {/* Desktop only: mount Search + Explore only at md+ so mobile never gets Radix portal / modal blocking */}
            {isDesktopNav && (
            <div className="flex flex-1 max-w-[480px] items-center gap-2">
              <button
                onClick={() => setSearchOpen(true)}
                className={`flex-1 flex items-center gap-3 px-4 py-2 rounded-full text-[13px] font-light border text-white/50 transition-colors min-w-0 ${
                  solidBackground
                    ? "bg-[#111111] border-white/10 hover:bg-[#181818]"
                    : "bg-white/5 backdrop-blur-md border-white/10 hover:bg-white/10"
                }`}
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.search")}</span>
              </button>
              <DropdownMenu open={exploreOpen} onOpenChange={setExploreOpen}>
                <DropdownMenuTrigger
                  className="flex items-center gap-1.5 px-3 py-2 text-[13px] font-light tracking-wide text-white hover:text-white/90 outline-none data-[state=open]:text-white"
                  aria-label={t("nav.explore")}
                >
                  <span className="uppercase">{t("nav.explore")}</span>
                  <ChevronDown className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className={exploreContentClassName}>
                  {exploreMenuItems.map((item) => (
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
            )}

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-4 lg:gap-6 ml-auto">
              <LanguageSwitcher inverted solidBackground={solidBackground} scrollCloseSignal={scrollCloseSignal} />
              <ImAnOrganizerLink />

              {isOrganizerLoggedIn ? (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-black text-white text-[13px] font-medium shrink-0 hover:opacity-90 hover:border-primary transition-opacity transition-colors outline-none border-2 border-white cursor-pointer"
                  aria-label="Account menu"
                >
                  {organizerInitials}
                </button>
              ) : (
                <Link to="/vendor/auth">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full h-9 px-4 text-[12px] tracking-wide font-light border-white/20 text-white bg-transparent hover:bg-white/10"
                  >
                    {t("nav.login").toUpperCase()} / {t("nav.signup").toUpperCase()}
                  </Button>
                </Link>
              )}
            </div>

            {/* Mobile Right Side: Search, Explore (same as desktop), Globe, Burger — Login/Sign up are in the menu */}
            <div className="flex md:hidden items-center gap-0.5 ml-auto shrink-0">
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2.5 rounded-full text-white/80 hover:bg-white/10 transition-colors"
              >
                <Search className="h-5 w-5" />
              </button>
              {/* Same Explore as desktop, only when mobile so we don't mount two dropdowns; modal={false} avoids overlay blocking taps after close */}
              {!isDesktopNav && (
              <DropdownMenu modal={false} open={exploreOpen} onOpenChange={setExploreOpen}>
                <DropdownMenuTrigger
                  className="flex items-center gap-0.5 px-2 py-2 text-[11px] sm:text-[12px] font-light tracking-wide text-white/90 hover:text-white outline-none data-[state=open]:text-white"
                  aria-label={t("nav.explore")}
                >
                  <span className="uppercase whitespace-nowrap">{t("nav.explore")}</span>
                  <ChevronDown className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className={`w-[min(100vw-2rem,260px)] max-w-[260px] ${exploreContentClassName}`}
                >
                  {exploreMenuItems.map((item) => (
                    <DropdownMenuItem key={item.to} asChild className="text-white/90 hover:bg-white/10 focus:bg-white/10 focus:text-white cursor-pointer p-0">
                      {/* Mobile: fixed-size thumb + label so columns aren’t big/stretched */}
                      <Link
                        to={item.to}
                        className="flex items-center gap-3 w-full py-2 px-3 min-h-0"
                      >
                        <span className="text-[12px] font-light text-left flex-1 min-w-0 leading-tight">
                          {item.label}
                        </span>
                        <span className="shrink-0 w-14 h-9 rounded overflow-hidden border border-white/10 bg-white/5">
                          <img src={item.img} alt="" className="w-full h-full object-cover" />
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              )}
              <div className="[&_button]:p-2.5 [&_button]:rounded-full [&_button]:text-white/80 [&_button]:hover:bg-white/10 [&_button]:min-w-0 [&_button]:border-0">
                <LanguageSwitcher inverted solidBackground={solidBackground} scrollCloseSignal={scrollCloseSignal} />
              </div>
              {isOrganizerLoggedIn ? (
                <button
                  type="button"
                  className="relative rounded-full w-10 h-10 flex items-center justify-center shrink-0 bg-black text-white hover:opacity-90 hover:border-primary transition-opacity transition-colors outline-none border-2 border-white cursor-pointer"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  aria-label="Account menu"
                >
                  <span className="text-[13px] font-medium" aria-hidden>{organizerInitials}</span>
                </button>
              ) : (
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
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* These overlays must NOT inherit mix-blend-mode */}
      <FullScreenSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileNavOverlay
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        isOrganizerLoggedIn={isOrganizerLoggedIn}
        onSignOut={handleSignOut}
      />
    </>
  );
};
