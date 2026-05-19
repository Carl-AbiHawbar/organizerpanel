import { Link } from "@/components/RouterLink";
import type { LucideIcon } from "lucide-react";
import { Search, X, Ticket, LogOut, Home, Bell, User, HelpCircle } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState, useEffect, type CSSProperties } from "react";
import { OptimizedImg } from "@/components/OptimizedImg";
import { cn } from "@/lib/utils";

const MENU_LOGO_SRC = "/media/brand/emblem/t/emblem-creame-white.png";

const FROSTED_PANEL =
  "bg-black/50 border border-white/15 text-white/95 shadow-sm hover:bg-black/60 backdrop-blur-sm";

const FROSTED_PANEL_BRAND_RED_SOFT =
  "bg-primary/62 backdrop-blur-lg border border-primary/70 text-white shadow-sm hover:bg-primary/76 hover:border-primary/80 transition-colors";

const FROSTED_PANEL_BRAND_RED_STRONG =
  "bg-primary/62 backdrop-blur-lg border-2 border-primary text-white shadow-sm hover:bg-primary/76 hover:border-primary transition-colors";

const PLACEHOLDER_ROW_LAYOUT =
  "pointer-events-auto flex items-center gap-3 py-4 px-6 rounded-full w-full max-w-xs justify-center";

const ORGANIZER_MENU_ROW_SHELL =
  "pointer-events-auto relative flex min-h-[3.25rem] items-center justify-center rounded-full w-full max-w-xs py-4 px-6";

const organizerMenuPlaceholderRow =
  `pointer-events-auto flex items-center gap-3 py-4 px-6 rounded-full w-full max-w-xs justify-center ${FROSTED_PANEL}`;

const organizerDashboardRowCream = [
  "pointer-events-auto flex items-center gap-3 py-4 px-6 rounded-full w-full max-w-xs justify-center",
  "text-neutral-900 shadow-sm ring-1 ring-black/10",
  "border border-white/45",
  "backdrop-blur-xl backdrop-saturate-150",
  "bg-[rgba(245,221,196,0.48)] hover:bg-[rgba(248,242,234,0.65)]",
  "transition-colors",
].join(" ");

const guestLoginSignupButtonClass = [
  "pointer-events-auto flex w-full max-w-xs items-center justify-center",
  "h-14 rounded-full px-6 text-base font-medium",
  "text-neutral-900 shadow-sm ring-1 ring-black/10",
  "border border-white/45",
  "backdrop-blur-xl backdrop-saturate-150",
  "bg-[rgba(245,221,196,0.48)] hover:bg-[rgba(248,242,234,0.65)]",
  "transition-colors",
].join(" ");

const ORGANIZER_MENU_LINKS: { to: string; labelKey: string; icon: LucideIcon }[] = [
  { to: "/", labelKey: "accountMenu.exploreEvents", icon: Home },
  { to: "/vendor/orders", labelKey: "accountMenu.myTickets", icon: Ticket },
  { to: "/vendor/dashboard", labelKey: "accountMenu.notifications", icon: Bell },
  { to: "/vendor/settings", labelKey: "accountMenu.profile", icon: User },
  { to: "/help", labelKey: "accountMenu.helpSupport", icon: HelpCircle },
];

const BUYER_MENU_LINKS: { to: string; labelKey: string; icon: LucideIcon }[] = [
  { to: "/events", labelKey: "accountMenu.exploreEvents", icon: Home },
  { to: "/my-tickets", labelKey: "accountMenu.myTickets", icon: Ticket },
  { to: "/notifications", labelKey: "accountMenu.notifications", icon: Bell },
  { to: "/profile", labelKey: "accountMenu.profile", icon: User },
  { to: "/help", labelKey: "accountMenu.helpSupport", icon: HelpCircle },
];

export interface AccountMenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  isOrganizerLoggedIn?: boolean;
  isBuyerLoggedIn?: boolean;
  onSignOut?: () => void;
  onSearchClick?: () => void;
  lightBackdropForMenu?: boolean;
}

export const AccountMenuOverlay = ({
  isOpen,
  onClose,
  isOrganizerLoggedIn = false,
  isBuyerLoggedIn = false,
  onSignOut,
  onSearchClick,
  lightBackdropForMenu = false,
}: AccountMenuOverlayProps) => {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();
  const placeholderRedPanel = lightBackdropForMenu ? FROSTED_PANEL_BRAND_RED_STRONG : FROSTED_PANEL_BRAND_RED_SOFT;

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const contentStyle = (delay: string): CSSProperties => ({
    opacity: visible ? 1 : 0,
    transitionProperty: "opacity",
    transitionDuration: "0.45s",
    transitionTimingFunction: "ease-out",
    transitionDelay: delay,
  });

  return (
    <div className="fixed inset-0 z-[200]">
      <button
        type="button"
        className={cn(
          "absolute inset-0 h-full w-full cursor-default border-0 p-0 bg-black/40 backdrop-blur-2xl backdrop-saturate-150 transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
        aria-label="Close menu"
      />

      <div className="absolute inset-0 flex flex-col pointer-events-none overflow-hidden">
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none",
            visible ? "translate-y-0 opacity-100" : "-translate-y-5 opacity-0 sm:-translate-y-6"
          )}
        >
        <div className="flex items-center justify-between px-4 py-4 sm:py-5 border-b border-white/10 bg-black/35 backdrop-blur-md pointer-events-auto min-h-[4.5rem] sm:min-h-[5rem]">
          <Link to="/" onClick={onClose} className="shrink-0 flex items-center" aria-label="tazaker home">
            <OptimizedImg
              src={MENU_LOGO_SRC}
              alt="Tazaker"
              loading="eager"
              fetchPriority="high"
              className="h-14 w-auto max-h-14 sm:h-16 sm:max-h-16 object-contain object-left"
              draggable={false}
            />
          </Link>
          <div className="flex items-center gap-2">
            {onSearchClick ? (
              <button
                type="button"
                onClick={() => {
                  onSearchClick();
                }}
                className="flex items-center justify-center p-2.5 rounded-full text-white/90 bg-[#111111] hover:bg-[#181818] border border-white/10 transition-colors shrink-0"
                aria-label={t("nav.search")}
              >
                <Search className="h-4 w-4 shrink-0" />
              </button>
            ) : null}
            <LanguageSwitcher inverted solidBackground elevatedLayer />
            <button
              onClick={onClose}
              className="p-2 rounded-full transition-colors text-white hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-6 transition-all duration-500 ease-out pointer-events-none">
          {isOrganizerLoggedIn ? (
            <div className="flex flex-col items-center gap-4 w-full pointer-events-none">
              {ORGANIZER_MENU_LINKS.map((row, index) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.labelKey}
                    to={row.to}
                    onClick={onClose}
                    className={cn(ORGANIZER_MENU_ROW_SHELL, placeholderRedPanel, "transition-all duration-500 ease-out")}
                    style={contentStyle(`${index * 45}ms`)}
                  >
                    <span
                      className="pointer-events-none absolute left-5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center sm:left-6"
                      aria-hidden
                    >
                      <Icon className="h-5 w-5 text-white drop-shadow-sm" />
                    </span>
                    <span className="w-full text-center text-[15px] font-medium leading-tight px-12 sm:px-14">
                      {t(row.labelKey).toUpperCase()}
                    </span>
                  </Link>
                );
              })}
              <Link
                to="/vendor/dashboard"
                onClick={onClose}
                className={organizerDashboardRowCream}
                style={contentStyle("230ms")}
              >
                <Ticket className="h-5 w-5 text-primary shrink-0" />
                <span className="text-[15px] font-medium">{t("nav.imAnOrganizer").toUpperCase()}</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  onSignOut?.();
                  onClose();
                }}
                className={`${organizerMenuPlaceholderRow} transition-all duration-500 ease-out`}
                style={contentStyle("300ms")}
              >
                <LogOut className="h-5 w-5 text-primary shrink-0" />
                <span className="text-[15px] font-medium">{t("nav.signOut").toUpperCase()}</span>
              </button>
            </div>
          ) : isBuyerLoggedIn ? (
            <div className="flex flex-col items-center gap-4 w-full pointer-events-none">
              {BUYER_MENU_LINKS.map((row, index) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.labelKey}
                    to={row.to}
                    onClick={onClose}
                    className={cn(ORGANIZER_MENU_ROW_SHELL, placeholderRedPanel, "transition-all duration-500 ease-out")}
                    style={contentStyle(`${index * 45}ms`)}
                  >
                    <span
                      className="pointer-events-none absolute left-5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center sm:left-6"
                      aria-hidden
                    >
                      <Icon className="h-5 w-5 text-white drop-shadow-sm" />
                    </span>
                    <span className="w-full text-center text-[15px] font-medium leading-tight px-12 sm:px-14">
                      {t(row.labelKey).toUpperCase()}
                    </span>
                  </Link>
                );
              })}
              <Link
                to="/iamorganizer"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className={organizerDashboardRowCream}
                style={contentStyle("230ms")}
              >
                <Ticket className="h-5 w-5 text-primary shrink-0" />
                <span className="text-[15px] font-medium">{t("nav.imAnOrganizer").toUpperCase()}</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  onSignOut?.();
                  onClose();
                }}
                className={`${organizerMenuPlaceholderRow} transition-all duration-500 ease-out`}
                style={contentStyle("300ms")}
              >
                <LogOut className="h-5 w-5 text-primary shrink-0" />
                <span className="text-[15px] font-medium">{t("nav.signOut").toUpperCase()}</span>
              </button>
            </div>
          ) : (
            <>
              <Link
                to="/user/auth"
                onClick={onClose}
                className={guestLoginSignupButtonClass}
                style={contentStyle("150ms")}
              >
                {t("nav.login").toUpperCase()} / {t("nav.signup").toUpperCase()}
              </Link>

              <Link
                to="/iamorganizer"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className={`pointer-events-auto flex items-center gap-3 py-4 px-6 rounded-full w-full max-w-xs justify-center ${FROSTED_PANEL}`}
                style={contentStyle("300ms")}
              >
                <Ticket className="h-5 w-5 text-primary shrink-0" />
                <span className="text-[15px] font-medium">{t("nav.imAnOrganizer").toUpperCase()}</span>
              </Link>
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
