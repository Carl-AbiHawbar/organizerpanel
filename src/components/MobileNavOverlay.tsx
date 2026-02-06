import { Link } from "react-router-dom";
import { X, ChevronRight, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TazakerLogo } from "@/components/TazakerLogo";

interface MobileNavOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavOverlay = ({ isOpen, onClose }: MobileNavOverlayProps) => {
  if (!isOpen) return null;

  const navLinks = [
    { label: "Events", href: "/events" },
    { label: "How it works", href: "/how-it-works" },
    { label: "Help", href: "/help" },
  ];

  return (
    <div className="fixed inset-0 z-[90] bg-background animate-in slide-in-from-right duration-300">
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-border">
          <TazakerLogo size="md" />
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-full transition-colors"
            aria-label="Close menu"
          >
            <X className="h-6 w-6" />
          </button>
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
              <span className="text-lg font-medium text-primary">I'm an Organizer</span>
            </div>
            <ChevronRight className="h-5 w-5 text-primary" />
          </Link>
        </nav>

        {/* Auth Buttons */}
        <div className="p-4 border-t border-border space-y-3">
          <Link to="/auth/phone" onClick={onClose} className="block">
            <Button variant="outline" size="lg" className="w-full h-12 text-base">
              Login
            </Button>
          </Link>
          <Link to="/auth/phone" onClick={onClose} className="block">
            <Button size="lg" className="w-full h-12 text-base bg-primary hover:bg-primary/90">
              Sign up
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
