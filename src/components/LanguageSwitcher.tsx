import { Globe } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface LanguageSwitcherProps {
  inverted?: boolean;
  /** When nav has a solid black background (e.g. white page), use solid dark dropdown instead of blurry. */
  solidBackground?: boolean;
  /** Incrementing signal from Navigation to force-close when user scrolls. */
  scrollCloseSignal?: number;
  /**
   * Use inside `AccountMenuOverlay` (z-[200]): dropdown portal must stack above the overlay or it won’t receive clicks.
   */
  elevatedLayer?: boolean;
}

const languages = [
  { code: "en" as const, label: "English" },
  { code: "ar" as const, label: "Arabic" },
  { code: "fr" as const, label: "French" },
];

export const LanguageSwitcher = ({
  inverted = false,
  solidBackground = false,
  scrollCloseSignal,
  elevatedLayer = false,
}: LanguageSwitcherProps) => {
  const { language, setLanguage } = useLanguage();
  const currentLang = languages.find((l) => l.code === language);
  const [open, setOpen] = useState(false);
  const closeTimeoutRef = useRef<number | null>(null);

  const clearCloseTimeout = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    if (window.innerWidth < 768) return;
    clearCloseTimeout();
    setOpen(true);
  };

  const handleMouseLeave = () => {
    if (window.innerWidth < 768) return;
    clearCloseTimeout();
    closeTimeoutRef.current = window.setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => {
    if (scrollCloseSignal !== undefined) {
      setOpen(false);
    }
  }, [scrollCloseSignal]);

  useEffect(() => {
    return () => clearCloseTimeout();
  }, []);

  return (
    <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-[13px] font-light border border-transparent",
            inverted && !solidBackground && "text-white/80 hover:text-white hover:bg-white/10 border-white/0",
            inverted && solidBackground && "text-white/90 bg-[#111111] hover:bg-[#181818] border-white/10",
            !inverted && !solidBackground && "text-muted-foreground hover:text-foreground hover:bg-muted",
            !inverted && solidBackground && "text-foreground bg-[#f4f4f5] hover:bg-[#e4e4e7]"
          )}
          aria-label="Select language"
        >
          {/* Mobile: globe only for English, AR/FR text for other languages */}
          <span className="flex md:hidden items-center">
            {language === "en" ? (
              <Globe className="h-4 w-4 shrink-0" />
            ) : (
              <span className="text-[13px] font-light">{language.toUpperCase()}</span>
            )}
          </span>
          {/* Desktop: always globe + code */}
          <span className="hidden md:flex items-center gap-1.5">
            <Globe className="h-4 w-4 shrink-0" />
            <span>{currentLang ? currentLang.code.toUpperCase() : language.toUpperCase()}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={cn(
          "w-max min-w-0 border border-white/10 shadow-lg py-1",
          solidBackground ? "bg-[#050505]" : "bg-black/60 backdrop-blur-sm",
          elevatedLayer && "z-[230]"
        )}
      >
        {languages
          .filter((lang) => lang.code !== language)
          .map((lang) => (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => setLanguage(lang.code)}
              className={cn(
                "flex items-center gap-1.5 cursor-pointer",
                inverted && "text-white/90 hover:bg-white/10 focus:bg-white/10 focus:text-white"
              )}
              aria-label={lang.label}
            >
              <span className="font-medium">{lang.code.toUpperCase()}</span>
              <span className="flex-1">{lang.label}</span>
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
