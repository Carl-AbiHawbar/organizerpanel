import { useLocation, useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown } from "lucide-react";
import { useState, useEffect, useRef, useMemo } from "react";
import { OptimizedImg } from "@/components/OptimizedImg";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { AccountMenuOverlay } from "@/components/AccountMenuOverlay";
import { TazakerLogo } from "@/components/TazakerLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ImAnOrganizerLink } from "@/components/ImAnOrganizerLink";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  clearOrganizerSession,
  getOrganizerSessionValid,
  ORGANIZER_SESSION_EXPIRED_EVENT,
  ORGANIZER_SESSION_STARTED_EVENT,
  clearBuyerSession,
  getBuyerSessionValid,
  BUYER_SESSION_EXPIRED_EVENT,
  BUYER_SESSION_STARTED_EVENT,
} from "@/services/api";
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
  /**
   * Pass true when the page content behind the nav is light (e.g. `Home` after scrolling past the hero).
   * Controls account-menu placeholder border weight; omit/false for dark pages.
   */
  lightBackdropForMenu?: boolean;
  /** Omit the subpage right-edge wash (`nav-bar-subpage-right-glow`) — e.g. I Am Organizer matching Home hero nav. */
  suppressSubpageRightGlow?: boolean;
}

const MD_BREAKPOINT = 768;

export const Navigation = ({
  forceLight = false,
  blendMode = false,
  solidBackground = false,
  logoSrc,
  lightBackdropForMenu = false,
  suppressSubpageRightGlow = false,
}: NavigationProps) => {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [scrollCloseSignal, setScrollCloseSignal] = useState(0);
  const [isDesktopNav, setIsDesktopNav] = useState(
    typeof window !== "undefined" ? window.innerWidth >= MD_BREAKPOINT : true
  );
  const { t, dir } = useLanguage();
  const { pathname } = useLocation();
  const isMainPage = pathname === "/";
  const navigate = useNavigate();
  const { toast } = useToast();
  const navCurveClass = dir === "rtl" ? "rounded-br-[10%]" : "rounded-bl-[10%]";
  const exploreCloseTimeoutRef = useRef<number | null>(null);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const isOrganizerLoggedIn = useMemo(() => getOrganizerSessionValid(), [sessionEpoch, pathname]);
  const isBuyerLoggedIn = useMemo(() => getBuyerSessionValid(), [sessionEpoch, pathname]);
  const organizerEmail = typeof window !== "undefined" ? localStorage.getItem("organizerEmail") : null;
  const organizerInitials = getInitialsFromEmail(organizerEmail);
  const buyerEmail = typeof window !== "undefined" ? localStorage.getItem("buyerEmail") : null;
  const buyerInitials = getInitialsFromEmail(buyerEmail);

  const handleSignOut = () => {
    if (isOrganizerLoggedIn) clearOrganizerSession();
    if (isBuyerLoggedIn) clearBuyerSession();
    setAccountMenuOpen(false);
    toast({ title: "Signed out successfully" });
    navigate("/");
  };

  useEffect(() => {
    const bump = () => setSessionEpoch((n) => n + 1);
    window.addEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, bump);
    window.addEventListener(ORGANIZER_SESSION_STARTED_EVENT, bump);
    window.addEventListener(BUYER_SESSION_EXPIRED_EVENT, bump);
    window.addEventListener(BUYER_SESSION_STARTED_EVENT, bump);
    return () => {
      window.removeEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, bump);
      window.removeEventListener(ORGANIZER_SESSION_STARTED_EVENT, bump);
      window.removeEventListener(BUYER_SESSION_EXPIRED_EVENT, bump);
      window.removeEventListener(BUYER_SESSION_STARTED_EVENT, bump);
    };
  }, []);

  const exploreMenuItems = [
    { to: "/organizers", label: t("nav.organizers"), img: "/media/navigation/explore-dropdown/exploreDD-org(orange).jpg" },
    { to: "/artists", label: t("nav.artists"), img: "/media/navigation/explore-dropdown/artist.jpg" },
    { to: "/festivals", label: t("nav.festivals"), img: "/media/navigation/explore-dropdown/festival.jpg" },
    { to: "/concerts", label: t("nav.concerts"), img: "/media/navigation/explore-dropdown/concert.jpg" },
  ] as const;

  /* pt / -mt: invisible bridge so hover can reach portaled menu without leaving “explore” hit area */
  const exploreContentClassName = `min-w-[216px] w-auto pl-0 pb-0 pr-[5%] border border-white/10 shadow-lg overflow-hidden z-[60] pt-3 -mt-3 duration-0 data-[state=open]:animate-none data-[state=closed]:animate-none ${
    solidBackground ? "bg-[#050505]" : "bg-black/60 backdrop-blur-sm"
  }`;

  const clearExploreCloseTimeout = () => {
    if (exploreCloseTimeoutRef.current !== null) {
      window.clearTimeout(exploreCloseTimeoutRef.current);
      exploreCloseTimeoutRef.current = null;
    }
  };

  const handleExploreMouseEnter = () => {
    if (!isDesktopNav) return;
    clearExploreCloseTimeout();
    setExploreOpen(true);
  };

  const handleExploreMouseLeave = () => {
    if (!isDesktopNav) return;
    clearExploreCloseTimeout();
    /* Short delay: menu has pt/-mt bridge; full-height trigger reduces accidental leave */
    exploreCloseTimeoutRef.current = window.setTimeout(() => setExploreOpen(false), 100);
  };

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
    return () => clearExploreCloseTimeout();
  }, []);

  useEffect(() => {
    const closeDropdowns = () => {
      setExploreOpen(false);
      /* Don’t close the hamburger menu while search is stacked on top — closing search should reveal it */
      if (!searchOpen) setAccountMenuOpen(false);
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
  }, [searchOpen]);

  return (
    <>
      <nav
        className={`fixed left-0 right-0 top-0 z-50 h-14 w-full max-w-[100vw] ${navCurveClass} ${solidBackground ? "bg-[#232323] shadow-sm" : "bg-black/60 backdrop-blur-sm"}${isMainPage || suppressSubpageRightGlow ? "" : " nav-bar-subpage-right-glow"}`}
      >
        <div className="container relative z-[1] mx-auto h-full px-4 lg:px-8">
          <div className="flex items-center h-full gap-6">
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

            {isDesktopNav && (
            <div className="flex flex-1 max-w-[480px] min-h-0 self-stretch items-stretch gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className={`self-center flex-1 flex items-center gap-3 px-4 py-2 rounded-full text-[13px] font-light border text-white/50 transition-colors min-w-0 ${
                  solidBackground
                    ? "bg-[#111111] border-white/10 hover:bg-[#181818]"
                    : "bg-white/5 backdrop-blur-md border-white/10 hover:bg-white/10"
                }`}
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.search")}</span>
              </button>
              <div
                className="flex h-full min-h-0 items-stretch px-1 -mx-1"
                onMouseEnter={handleExploreMouseEnter}
                onMouseLeave={handleExploreMouseLeave}
              >
                <DropdownMenu open={exploreOpen} onOpenChange={setExploreOpen}>
                  <DropdownMenuTrigger
                    className="flex h-full min-h-0 items-center gap-1.5 px-3 text-[13px] font-light tracking-wide text-white hover:text-white/90 outline-none data-[state=open]:text-white rounded-sm"
                    aria-label={t("nav.explore")}
                  >
                    <span className="uppercase">{t("nav.explore")}</span>
                    <ChevronDown className="h-4 w-4 shrink-0" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={0}
                    className={exploreContentClassName}
                    onMouseEnter={handleExploreMouseEnter}
                    onMouseLeave={handleExploreMouseLeave}
                  >
                    {exploreMenuItems.map((item) => (
                      <DropdownMenuItem key={item.to} asChild className="text-white/90 hover:bg-white/10 focus:bg-white/10 focus:text-white cursor-pointer p-0">
                        <Link to={item.to} className="grid grid-cols-2 gap-2 w-full items-center">
                          <span className="text-[13px] font-light px-3 py-2.5 text-left">{item.label}</span>
                          <span className="min-w-0 w-full h-10 rounded overflow-hidden border border-white/10 bg-white/5 my-1.5">
                            <OptimizedImg src={item.img} alt="" sizes="80px" className="w-full h-full object-cover" />
                          </span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            )}

            <div className="hidden md:flex items-center gap-4 lg:gap-6 ml-auto">
              <LanguageSwitcher inverted solidBackground={solidBackground} scrollCloseSignal={scrollCloseSignal} />
              <ImAnOrganizerLink />

              {isOrganizerLoggedIn ? (
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(true)}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-black text-white text-[13px] font-medium shrink-0 hover:opacity-90 hover:border-primary transition-opacity transition-colors outline-none border-2 border-white cursor-pointer"
                  aria-label="Account menu"
                >
                  {organizerInitials}
                </button>
              ) : isBuyerLoggedIn ? (
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(true)}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-black text-white text-[13px] font-medium shrink-0 hover:opacity-90 hover:border-primary transition-opacity transition-colors outline-none border-2 border-white cursor-pointer"
                  aria-label="Account menu"
                >
                  {buyerInitials}
                </button>
              ) : (
                <Link to="/user/auth">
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

            <div className="flex md:hidden items-center gap-0.5 ml-auto shrink-0">
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2.5 rounded-full text-white/80 hover:bg-white/10 transition-colors"
              >
                <Search className="h-5 w-5" />
              </button>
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
                      <Link
                        to={item.to}
                        className="flex items-center gap-3 w-full py-2 px-3 min-h-0"
                      >
                        <span className="text-[12px] font-light text-left flex-1 min-w-0 leading-tight">
                          {item.label}
                        </span>
                        <span className="shrink-0 w-14 h-9 rounded overflow-hidden border border-white/10 bg-white/5">
                          <OptimizedImg src={item.img} alt="" sizes="56px" className="w-full h-full object-cover" />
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
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  aria-label="Account menu"
                >
                  <span className="text-[13px] font-medium" aria-hidden>{organizerInitials}</span>
                </button>
              ) : isBuyerLoggedIn ? (
                <button
                  type="button"
                  className="relative rounded-full w-10 h-10 flex items-center justify-center shrink-0 bg-black text-white hover:opacity-90 hover:border-primary transition-opacity transition-colors outline-none border-2 border-white cursor-pointer"
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  aria-label="Account menu"
                >
                  <span className="text-[13px] font-medium" aria-hidden>{buyerInitials}</span>
                </button>
              ) : (
                <button
                  className="relative p-2.5 rounded-full text-white/80 hover:bg-white/10 transition-colors w-10 h-10 flex items-center justify-center"
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  aria-label={accountMenuOpen ? "Close menu" : "Open menu"}
                >
                  <span className="flex flex-col items-center justify-center w-5 h-5">
                    <span
                      className={`block h-[1.5px] w-5 bg-current rounded-full transition-all duration-300 ease-out ${
                        accountMenuOpen ? "rotate-45 translate-y-[3px]" : ""
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-5 bg-current rounded-full transition-all duration-300 ease-out mt-[4.5px] ${
                        accountMenuOpen ? "-rotate-45 -translate-y-[3px]" : ""
                      }`}
                    />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <FullScreenSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <AccountMenuOverlay
        isOpen={accountMenuOpen}
        onClose={() => setAccountMenuOpen(false)}
        isOrganizerLoggedIn={isOrganizerLoggedIn}
        isBuyerLoggedIn={isBuyerLoggedIn}
        onSignOut={handleSignOut}
        onSearchClick={() => setSearchOpen(true)}
        lightBackdropForMenu={lightBackdropForMenu}
      />
    </>
  );
};
