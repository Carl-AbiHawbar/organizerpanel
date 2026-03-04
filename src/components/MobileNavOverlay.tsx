import { Link } from "react-router-dom";
import { X, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

interface MobileNavOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavOverlay = ({ isOpen, onClose }: MobileNavOverlayProps) => {
  if (!isOpen) return null;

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

        {/* Content — centered */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-6">
          {/* Login / Sign Up */}
          <Link to="/auth/phone" onClick={onClose} className="w-full max-w-xs">
            <Button size="lg" className="w-full h-14 text-base rounded-full bg-primary hover:bg-primary/90">
              LOGIN / SIGN UP
            </Button>
          </Link>

          {/* I'm an Organizer */}
          <Link
            to="/vendor/auth"
            onClick={onClose}
            className="flex items-center gap-3 py-4 px-6 bg-primary/10 hover:bg-primary/20 rounded-full transition-colors w-full max-w-xs justify-center"
          >
            <Ticket className="h-5 w-5 text-primary" />
            <span className="text-[15px] font-medium text-primary">I'M AN ORGANIZER</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
