import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldOff } from "lucide-react";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import { useLanguage } from "@/contexts/LanguageContext";

export default function VendorAccessDenied() {
  const { t } = useLanguage();
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-8">
      <div className="vendor-panel max-w-md w-full text-center p-8 sm:p-10 space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F6F6D6]/20 border border-[#DCDCB0]/30 flex items-center justify-center">
          <ShieldOff className="h-7 w-7 text-[#DCDCB0]" />
        </div>
        <h1 className="text-xl font-bold text-[#F6F6D6]" style={{ fontFamily: ORG_DISPLAY }}>
          {t("layout.adTitle")}
        </h1>
        <p className="text-sm text-[#C9C9A4] font-light leading-relaxed">
          {t("layout.adBody1")}{" "}
          <strong className="text-[#E8E8C4]">{t("layout.adStrong")}</strong>
          {t("layout.adBody2")}
        </p>
        <Button asChild className="bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] border-0 text-[#13130D] font-semibold hover:opacity-90 shadow-[inset_0_-3px_8px_rgba(0,0,0,0.25),0_0_0_1px_rgba(170,44,31,0.5),0_0_18px_rgba(170,44,31,0.32),0_6px_20px_rgba(0,0,0,0.6)]">
          <Link to="/vendor/dashboard">{t("layout.adBack")}</Link>
        </Button>
      </div>
    </div>
  );
}
