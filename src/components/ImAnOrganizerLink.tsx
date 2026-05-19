import { Link } from "@/components/RouterLink";
import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface ImAnOrganizerLinkProps {
  /** When true, use black text (e.g. for footer on light bg). Default: white/80 for nav. */
  dark?: boolean;
  /** When true, force white text (e.g. footer on login page dark bg). Overrides dark. */
  forceLight?: boolean;
}

export const ImAnOrganizerLink = ({ dark = false, forceLight = false }: ImAnOrganizerLinkProps) => {
  const { t } = useLanguage();
  return (
    <Link
      to="/iamorganizer"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "text-[13px] font-light tracking-wide transition-colors",
        forceLight ? "text-white hover:text-white/90" : dark ? "text-black hover:text-black/90" : "text-white/80 hover:text-white"
      )}
    >
      {t("nav.imAnOrganizer").toUpperCase()}
      <ArrowUpRight className="inline-block ml-0.5 w-3.5 h-3.5 align-baseline stroke-[2.5]" aria-hidden />
    </Link>
  );
};
