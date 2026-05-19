import { Link } from "@/components/RouterLink";
import { Banknote, CalendarX, Headphones } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { useLanguage } from "@/contexts/LanguageContext";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { SubpageGlassPanel } from "@/components/SubpageGlassPanel";

export default function Refunds() {
  const { t } = useLanguage();

  const steps = [
    { icon: Headphones, body: t("pageRefund.step1") },
    { icon: CalendarX, body: t("pageRefund.step2") },
    { icon: Banknote, body: t("pageRefund.step3") },
  ];

  return (
    <BrandSubpageShell
      title={t("footer.refunds")}
      subtitle={t("pageRefund.subtitle")}
      heroBanner={3}
      heroAlt={t("pageRefund.heroAlt")}
    >
      <p className="mb-10 max-w-3xl text-lg leading-relaxed text-white/80">{t("pageRefund.intro")}</p>

      <div className="mb-12 grid gap-6 lg:grid-cols-2">
        <article className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-8">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/20 blur-2xl" aria-hidden />
          <h2 className="font-heading text-xl font-bold text-white">{t("pageRefund.orgTitle")}</h2>
          <p className="mt-4 leading-relaxed text-white/75">{t("pageRefund.orgBody")}</p>
          <RasterWebpPicture
            src={heroBannerSrc(5)}
            alt=""
            className="mt-6 h-36 w-full rounded-xl object-cover opacity-90 ring-1 ring-white/10"
            loading="lazy"
          />
        </article>
        <article className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-8">
          <div className="absolute -left-6 bottom-0 h-28 w-28 rounded-full bg-amber-400/15 blur-2xl" aria-hidden />
          <h2 className="font-heading text-xl font-bold text-amber-100">{t("pageRefund.cancelTitle")}</h2>
          <p className="mt-4 leading-relaxed text-amber-50/80">{t("pageRefund.cancelBody")}</p>
        </article>
      </div>

      <div className="mb-10">
        <h2 className="mb-8 text-center font-heading text-2xl font-bold text-white">{t("pageRefund.timelineTitle")}</h2>
        <ol className="mx-auto flex max-w-3xl list-none flex-col gap-6 p-0">
          {steps.map((step, i) => (
            <li key={i} className="list-none">
              <SubpageGlassPanel
                glow={i % 2 === 0 ? "primary-tr-sm" : "primary-bl-sm"}
                className="flex gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:gap-8 md:p-8"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black text-primary shadow-[0_0_20px_-4px_rgba(220,38,38,0.4)]">
                  <step.icon className="h-5 w-5" strokeWidth={1.5} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <span className="font-mono text-xs text-primary/90">0{i + 1}</span>
                  <p className="mt-2 leading-relaxed text-white/80">{step.body}</p>
                </div>
              </SubpageGlassPanel>
            </li>
          ))}
        </ol>
      </div>

      <SubpageGlassPanel glow="primary-bl" className="rounded-2xl border border-white/10 bg-black/40 p-8 text-center">
        <p className="mx-auto max-w-2xl text-white/70">{t("pageRefund.footerNote")}</p>
        <Link
          to="/help"
          className="mt-6 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("footer.helpCenter")}
        </Link>
      </SubpageGlassPanel>
    </BrandSubpageShell>
  );
}
