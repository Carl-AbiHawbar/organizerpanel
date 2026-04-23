import { Link } from "@/components/RouterLink";
import { Search, CreditCard, Ticket, Users, Calendar, Shield } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "@/components/ScrollReveal";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { useLanguage } from "@/contexts/LanguageContext";
import type { LucideIcon } from "lucide-react";
import { SubpageGlassPanel, type SubpageGlassGlow } from "@/components/SubpageGlassPanel";

function HowStepCard({
  step,
  icon: Icon,
  title,
  body,
  glow,
}: {
  step: number;
  icon: LucideIcon;
  title: string;
  body: string;
  glow: SubpageGlassGlow;
}) {
  return (
    <SubpageGlassPanel
      glow={glow}
      className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] sm:p-7"
    >
      <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.08] text-primary">
        <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      </div>
      <span className="mx-auto mb-3 inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full bg-primary/15 px-2 text-xs font-bold text-primary">
        {step}
      </span>
      <h3 className="font-heading text-base font-bold text-white">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-white/70">{body}</p>
    </SubpageGlassPanel>
  );
}

export default function HowItWorks() {
  const { t, dir } = useLanguage();

  const buyerSteps: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Search, titleKey: "howItWorks.buyer1Title", descKey: "howItWorks.buyer1Desc" },
    { icon: Ticket, titleKey: "howItWorks.buyer2Title", descKey: "howItWorks.buyer2Desc" },
    { icon: CreditCard, titleKey: "howItWorks.buyer3Title", descKey: "howItWorks.buyer3Desc" },
    { icon: Shield, titleKey: "howItWorks.buyer4Title", descKey: "howItWorks.buyer4Desc" },
  ];

  const organizerSteps: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Users, titleKey: "howItWorks.org1Title", descKey: "howItWorks.org1Desc" },
    { icon: Calendar, titleKey: "howItWorks.org2Title", descKey: "howItWorks.org2Desc" },
    { icon: Ticket, titleKey: "howItWorks.org3Title", descKey: "howItWorks.org3Desc" },
    { icon: CreditCard, titleKey: "howItWorks.org4Title", descKey: "howItWorks.org4Desc" },
  ];

  const whyItems: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Shield, titleKey: "howItWorks.why1Title", descKey: "howItWorks.why1Desc" },
    { icon: Ticket, titleKey: "howItWorks.why2Title", descKey: "howItWorks.why2Desc" },
    { icon: Users, titleKey: "howItWorks.why3Title", descKey: "howItWorks.why3Desc" },
  ];

  return (
    <BrandSubpageShell
      title={t("howItWorks.pageTitle")}
      subtitle={t("howItWorks.intro")}
      heroBanner={5}
      heroAlt={t("howItWorks.heroAlt")}
    >
      <div dir={dir} aria-label={t("nav.howItWorks")}>
        <ScrollReveal className="mt-2">
          <div className="text-center">
            <h2 className="font-heading text-xl font-bold text-white sm:text-2xl">
              {t("howItWorks.buyersTitle")}
            </h2>
            <p className="mt-2 text-sm text-white/65 sm:text-base">{t("howItWorks.buyersSubtitle")}</p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {buyerSteps.map((row, index) => (
              <HowStepCard
                key={row.titleKey}
                step={index + 1}
                icon={row.icon}
                title={t(row.titleKey)}
                body={t(row.descKey)}
                glow={index % 2 === 0 ? "primary-tr-sm" : "primary-bl-sm"}
              />
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Button
              asChild
              variant="rustGradient"
              className="h-11 px-8 text-sm font-medium tracking-wide"
            >
              <Link to="/events">{t("howItWorks.ctaBrowse")}</Link>
            </Button>
          </div>
        </ScrollReveal>

        <div className="my-14 grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="relative order-2 lg:order-1">
            <div
              className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-primary/25 via-transparent to-white/5 blur-2xl"
              aria-hidden
            />
            <RasterWebpPicture
              src={heroBannerSrc(2)}
              alt=""
              className="relative z-[1] aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-white/15"
              loading="lazy"
            />
          </div>
          <div className="order-1 lg:order-2">
            <RasterWebpPicture
              src={heroBannerSrc(3)}
              alt=""
              className="aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-white/15"
              loading="lazy"
            />
          </div>
        </div>

        <ScrollReveal delay={60}>
          <div className="text-center">
            <h2 className="font-heading text-xl font-bold text-white sm:text-2xl">
              {t("howItWorks.organizersTitle")}
            </h2>
            <p className="mt-2 text-sm text-white/65 sm:text-base">{t("howItWorks.organizersSubtitle")}</p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {organizerSteps.map((row, index) => (
              <HowStepCard
                key={row.titleKey}
                step={index + 1}
                icon={row.icon}
                title={t(row.titleKey)}
                body={t(row.descKey)}
                glow={index % 2 === 0 ? "primary-bl-sm" : "primary-tr-sm"}
              />
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-full border-white/25 bg-transparent px-8 text-sm font-medium tracking-wide text-white hover:bg-white/10"
            >
              <Link to="/vendor/auth">{t("howItWorks.ctaOrganizer")}</Link>
            </Button>
          </div>
        </ScrollReveal>

        <ScrollReveal className="mt-16 md:mt-20" delay={100}>
          <SubpageGlassPanel
            glow="white-tr"
            className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02] px-6 py-10 sm:px-10 sm:py-12"
          >
            <h2 className="text-center font-heading text-xl font-bold text-white sm:text-2xl">
              {t("howItWorks.whyTitle")}
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
              {whyItems.map((row) => (
                <div key={row.titleKey} className="text-center">
                  <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.08] text-primary">
                    <row.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                  </div>
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wide text-white sm:text-base">
                    {t(row.titleKey)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{t(row.descKey)}</p>
                </div>
              ))}
            </div>
          </SubpageGlassPanel>
        </ScrollReveal>
      </div>
    </BrandSubpageShell>
  );
}
