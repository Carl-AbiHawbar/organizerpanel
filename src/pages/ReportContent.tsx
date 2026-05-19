import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ShieldAlert, ListChecks } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { SubpageGlassPanel } from "@/components/SubpageGlassPanel";

const REASONS = ["scam", "ip", "safety", "other"] as const;
const REASON_TKEY: Record<(typeof REASONS)[number], string> = {
  scam: "pageReport.reasonScam",
  ip: "pageReport.reasonIp",
  safety: "pageReport.reasonSafety",
  other: "pageReport.reasonOther",
};

export default function ReportContent() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const location = useLocation();
  const [url, setUrl] = useState("");
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");

  useEffect(() => {
    const st = location.state as { prefilledSourceUrl?: string } | undefined;
    if (st?.prefilledSourceUrl) setUrl(st.prefilledSourceUrl);
  }, [location.key]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    toast({
      title: t("pageReport.toastTitle"),
      description: t("pageReport.toastDesc"),
    });
    setUrl("");
    setReason("");
    setDetails("");
  };

  return (
    <BrandSubpageShell
      title={t("footer.reportContent")}
      subtitle={t("pageReport.subtitle")}
      heroBanner={4}
      heroAlt={t("pageReport.heroAlt")}
    >
      <div className="mb-10 grid gap-6 lg:grid-cols-5 lg:items-stretch lg:gap-8">
        <SubpageGlassPanel
          glow="primary-tr"
          className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-white/[0.04] p-6 md:p-8 lg:col-span-3"
        >
          <p className="max-w-2xl text-lg leading-relaxed text-white/80">{t("pageReport.intro")}</p>
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 text-red-400">
            <ShieldAlert className="h-11 w-11" strokeWidth={1.5} />
          </div>
        </SubpageGlassPanel>
        <div className="relative min-h-[12rem] overflow-hidden rounded-2xl ring-1 ring-red-500/20 lg:col-span-2 lg:min-h-0">
          <div className="absolute -inset-2 rounded-2xl bg-red-500/15 blur-2xl" aria-hidden />
          <RasterWebpPicture
            src={heroBannerSrc(5)}
            alt=""
            className="relative z-[1] h-full min-h-[12rem] w-full object-cover lg:absolute lg:inset-0 lg:min-h-0"
            loading="lazy"
          />
          <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-black/80 via-black/25 to-transparent" aria-hidden />
        </div>
      </div>

      <SubpageGlassPanel
        glow="primary-bl"
        className="mb-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-8"
      >
        <div className="mb-4 flex items-center gap-2 text-white">
          <ListChecks className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-xl font-bold">{t("pageReport.checklistTitle")}</h2>
        </div>
        <ul className="space-y-3 text-white/75">
          <li className="flex gap-3">
            <span className="font-mono text-primary">01</span>
            <span>{t("pageReport.check1")}</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-primary">02</span>
            <span>{t("pageReport.check2")}</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-primary">03</span>
            <span>{t("pageReport.check3")}</span>
          </li>
        </ul>
      </SubpageGlassPanel>

      <SubpageGlassPanel
        glow="primary-tr-sm"
        className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-transparent p-6 md:p-10"
      >
        <form onSubmit={onSubmit} className="space-y-6">
        <h2 className="font-heading text-2xl font-bold text-white">{t("pageReport.formTitle")}</h2>

        <div className="space-y-2">
          <Label htmlFor="rep-url" className="text-white/80">
            {t("pageReport.urlLabel")}
          </Label>
          <Input
            id="rep-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="border-white/15 bg-black/50 font-mono text-sm text-white placeholder:text-white/35"
            placeholder={t("pageReport.urlPh")}
          />
        </div>

        <div className="space-y-2">
          <Label className="text-white/80">{t("pageReport.reasonLabel")}</Label>
          <Select value={reason} onValueChange={setReason} required>
            <SelectTrigger className="border-white/15 bg-black/50 text-white">
              <SelectValue placeholder={t("pageReport.reasonPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {REASONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {t(REASON_TKEY[r])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="rep-details" className="text-white/80">
            {t("pageReport.detailsLabel")}
          </Label>
          <Textarea
            id="rep-details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="min-h-[160px] border-white/15 bg-black/50 text-white placeholder:text-white/35"
            placeholder={t("pageReport.detailsPh")}
            required
          />
        </div>

        <Button type="submit" variant="rustGradient" disabled={!reason}>
          {t("pageReport.submit")}
        </Button>
        </form>
      </SubpageGlassPanel>
    </BrandSubpageShell>
  );
}
