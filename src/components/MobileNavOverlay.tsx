import { Link } from "react-router-dom";
import { X, ChevronRight, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";

import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

interface MobileNavOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavOverlay = ({ isOpen, onClose }: MobileNavOverlayProps) => {
  const { t } = useLanguage();

  if (!isOpen) return null;

  const navLinks = [
    { label: t("nav.events"), href: "/events" },
    { label: t("nav.howItWorks"), href: "/how-it-works" },
    { label: t("nav.help"), href: "/help" },
  ];

  return (
    <div className="fixed inset-0 z-[90] bg-background animate-in slide-in-from-right duration-300">
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-border">
          <span className="font-heading text-[15px] tracking-[0.08em] lowercase text-foreground">
            tazaker
          </span>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              onClick={onClose}
              className="p-2 hover:bg-muted rounded-full transition-colors"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              onClick={onClose}
              className="flex items-center justify-between py-4 px-4 hover:bg-muted rounded-xl transition-colors group"
            >
              <span className="text-lg font-medium">{link.label}</span>
              <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Link>
          ))}

          {/* I'm an Organizer - Highlighted */}
          <Link
            to="/vendor/auth"
            onClick={onClose}
            className="flex items-center justify-between py-4 px-4 bg-primary/10 hover:bg-primary/20 rounded-xl transition-colors group mt-4"
          >
            <div className="flex items-center gap-3">
              <Ticket className="h-5 w-5 text-primary" />
              <span className="text-lg font-medium text-primary">{t("nav.imAnOrganizer")}</span>
            </div>
            <ChevronRight className="h-5 w-5 text-primary" />
          </Link>
        </nav>

        {/* Auth Buttons */}
        <div className="p-4 border-t border-border space-y-3">
          <Link to="/auth/phone" onClick={onClose} className="block">
            <Button variant="outline" size="lg" className="w-full h-12 text-base">
              {t("nav.login")}
            </Button>
          </Link>
          <Link to="/auth/phone" onClick={onClose} className="block">
            <Button size="lg" className="w-full h-12 text-base bg-primary hover:bg-primary/90">
              {t("nav.signup")}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
