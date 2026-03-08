import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface ImAnOrganizerLinkProps {
  /** When true, use black text (e.g. for footer). Default: white/80 for nav. */
  dark?: boolean;
}

export const ImAnOrganizerLink = ({ dark = false }: ImAnOrganizerLinkProps) => {
  const { t } = useLanguage();
  return (
    <Link
      to="/vendor/auth"
      className={cn(
        "text-[13px] font-light tracking-wide transition-colors",
        dark ? "text-black hover:text-black/90" : "text-white/80 hover:text-white"
      )}
    >
      {t("nav.imAnOrganizer").toUpperCase()}
      <sup className="text-[11px] ml-0.5 inline-block" style={{ lineHeight: 1 }}>↗</sup>
    </Link>
  );
};
