import { Link } from "react-router-dom";
import { X, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useState, useEffect } from "react";
import navLogo from "@/assets/TAZAKER_Logo-04.png";

interface MobileNavOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavOverlay = ({ isOpen, onClose }: MobileNavOverlayProps) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] transition-opacity duration-300" style={{ opacity: visible ? 1 : 0 }}>
      {/* Dark background with brand gradient */}
      <div className="absolute inset-0 bg-[#0a0a0a]">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `
              radial-gradient(ellipse 80% 70% at 15% 20%, hsla(354, 85%, 45%, 0.35) 0%, transparent 70%),
              radial-gradient(ellipse 60% 50% at 80% 80%, hsla(354, 70%, 40%, 0.2) 0%, transparent 60%)
            `,
          }}
        />
      </div>

      <div className="relative flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
          <Link to="/" onClick={onClose} className="shrink-0 flex items-center" aria-label="tazaker home">
            <img src={navLogo} alt="tazaker" className="h-10 w-auto object-contain object-left" draggable={false} />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Content — centered with staggered fade-in */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-6">
          {/* Login / Sign Up */}
          <Link
            to="/vendor/auth"
            onClick={onClose}
            className="w-full max-w-xs transition-all duration-500 ease-out"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? "translateY(0)" : "translateY(20px)",
              transitionDelay: "150ms",
            }}
          >
            <Button size="lg" className="w-full h-14 text-base rounded-full bg-primary hover:bg-primary/90">
              LOGIN / SIGN UP
            </Button>
          </Link>

          {/* I'm an Organizer */}
          <Link
            to="/vendor/auth"
            onClick={onClose}
            className="flex items-center gap-3 py-4 px-6 bg-white/5 border border-white/10 hover:bg-white/10 rounded-full transition-all duration-500 ease-out w-full max-w-xs justify-center"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? "translateY(0)" : "translateY(20px)",
              transitionDelay: "300ms",
            }}
          >
            <Ticket className="h-5 w-5 text-primary" />
            <span className="text-[15px] font-medium text-white/90">I'M AN ORGANIZER</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
