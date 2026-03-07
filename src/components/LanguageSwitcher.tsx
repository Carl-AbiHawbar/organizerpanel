import { Globe } from "lucide-react";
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
}

const languages = [
  { code: "en" as const, label: "English", flag: "🇺🇸" },
  { code: "ar" as const, label: "العربية", flag: "🇱🇧" },
  { code: "fr" as const, label: "Français", flag: "🇫🇷" },
];

export const LanguageSwitcher = ({ inverted = false }: LanguageSwitcherProps) => {
  const { language, setLanguage } = useLanguage();
  const currentLang = languages.find((l) => l.code === language);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-[13px] font-light",
            inverted
              ? "text-white/80 hover:text-white hover:bg-white/10"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
          aria-label="Select language"
        >
          <Globe className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{currentLang?.label ?? language}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-[140px] bg-white/5 backdrop-blur-md border border-white/10 shadow-lg"
      >
        {languages
          .filter((lang) => lang.code !== language)
          .map((lang) => (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => setLanguage(lang.code)}
              className={cn(
                "flex items-center gap-2 cursor-pointer",
                inverted && "text-white/90 hover:bg-white/10 focus:bg-white/10 focus:text-white"
              )}
            >
              <span className="text-base">{lang.flag}</span>
              <span className="flex-1">{lang.label}</span>
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
