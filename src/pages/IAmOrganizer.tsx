import { useEffect, useState } from "react";
import { Link } from "@/components/RouterLink";
import { CalendarRange, LineChart, Megaphone, Ticket } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Button } from "@/components/ui/button";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { useLanguage } from "@/contexts/LanguageContext";
import { SubpageGlassPanel, type SubpageGlassGlow } from "@/components/SubpageGlassPanel";

/** Fixed 3D red ticket; drifts with scroll (disabled when prefers-reduced-motion). Tuned for dark pages. */
function Floating3DScrollTicket({
  dir,
  t,
}: {
  dir: "ltr" | "rtl";
  t: (key: string) => string;
}) {
  const [scrollY, setScrollY] = useState(0);
  const [vh, setVh] = useState(800);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMq = () => setReduceMotion(mq.matches);
    syncMq();
    mq.addEventListener?.("change", syncMq);
    const onResize = () => setVh(window.innerHeight);
    onResize();
    window.addEventListener("resize", onResize);
    const onScroll = () => setScrollY(window.scrollY);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      mq.removeEventListener?.("change", syncMq);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const minTop = vh * 0.2;
  const maxDrift = vh * 0.38;
  const drift = reduceMotion ? 0 : Math.min(scrollY * 0.14, maxDrift);
  const topPx = minTop + drift;
  const lean = reduceMotion ? 0 : Math.sin(scrollY / 420) * 5;
  const rotY = dir === "rtl" ? 15 : -15;
  const rotX = reduceMotion ? 5 : 10 + Math.sin(scrollY / 520) * 2;

  return (
    <div
      className="pointer-events-none fixed z-[18] hidden w-[7.75rem] lg:block"
      style={{
        insetInlineEnd: "max(1.25rem, env(safe-area-inset-right))",
        top: topPx,
        perspective: "900px",
      }}
      aria-hidden
    >
      <div
        className="relative origin-center will-change-transform [transform-style:preserve-3d]"
        style={{
          transform: `translateY(-50%) rotateY(${rotY}deg) rotateX(${rotX}deg) rotateZ(${lean}deg)`,
        }}
      >
        <div className="relative h-[11.25rem] w-[7.5rem] overflow-hidden rounded-[14px] shadow-[0_32px_72px_-16px_rgba(0,0,0,0.92),0_0_0_1px_rgba(255,255,255,0.22),0_0_48px_-6px_rgba(234,92,48,0.45)]">
          <div
            className="absolute inset-0 bg-gradient-to-br from-[hsl(354,80%,58%)] via-[hsl(354,86%,48%)] to-[hsl(354,72%,34%)]"
            aria-hidden
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/28" aria-hidden />
          <div
            className="absolute left-[30%] top-[10%] bottom-[10%] border-l border-dashed border-white/50"
            aria-hidden
          />
          <div
            className="absolute left-[30%] top-1/2 z-[1] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md ring-1 ring-black/10"
            aria-hidden
          />

          <div className="absolute left-0 top-0 bottom-0 flex w-[30%] flex-col items-center justify-center gap-2 px-1">
            <Ticket className="h-7 w-7 text-white/95" strokeWidth={1.5} aria-hidden />
            <span className="text-center font-heading text-[0.62rem] font-bold uppercase leading-tight tracking-wider text-white">
              {t("iamOrganizer.ticketStub")}
            </span>
          </div>

          <div className="absolute inset-y-0 left-[30%] right-0 flex flex-col items-center justify-center px-2 text-center">
            <p className="font-heading text-lg font-black uppercase tracking-wide text-white drop-shadow-md">
              {t("iamOrganizer.ticketMain")}
            </p>
            <p className="mt-2 font-mono text-[8px] leading-tight tracking-tighter text-white/70">▮▮▮▮ ▮▮▮▮</p>
            <p className="mt-2 text-[9px] font-medium uppercase tracking-[0.35em] text-white/55">tazaker</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GuidancePatch({
  kicker,
  title,
  body,
  icon: Icon,
  glow,
}: {
  kicker: string;
  title: string;
  body: string;
  icon: typeof CalendarRange;
  glow: SubpageGlassGlow;
}) {
  return (
    <SubpageGlassPanel
      glow={glow}
      className="w-full max-w-[min(100%,28rem)] rounded-2xl border border-white/10 bg-white/[0.04] p-7 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset,0_20px_56px_-32px_rgba(0,0,0,0.5)] sm:max-w-md sm:p-8 md:max-w-lg"
    >
      <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.1] text-primary">
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{kicker}</p>
      <h2 className="mt-2 font-heading text-xl font-bold text-white sm:text-2xl">{title}</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-white/72">{body}</p>
    </SubpageGlassPanel>
  );
}

export default function IAmOrganizer() {
  const { t, dir } = useLanguage();

  return (
    <BrandSubpageShell
      title={t("iamOrganizer.pageTitle")}
      subtitle={t("iamOrganizer.intro")}
      heroBanner={4}
      heroAlt={t("iamOrganizer.heroAlt")}
    >
      <Floating3DScrollTicket dir={dir} t={t} />

      <div aria-label={t("nav.imAnOrganizer")} dir={dir}>
        <div className="mb-12 grid gap-4 sm:grid-cols-2">
          <RasterWebpPicture
            src={heroBannerSrc(1)}
            alt=""
            className="h-44 w-full rounded-2xl object-cover ring-1 ring-white/12 sm:h-52"
            loading="lazy"
          />
          <RasterWebpPicture
            src={heroBannerSrc(5)}
            alt=""
            className="h-44 w-full rounded-2xl object-cover ring-1 ring-white/12 sm:h-52"
            loading="lazy"
          />
        </div>

        <div className="space-y-14 md:space-y-20 lg:space-y-24">
          <ScrollReveal>
            <div className="flex w-full justify-start">
              <GuidancePatch
                kicker={t("iamOrganizer.patch1Kicker")}
                title={t("iamOrganizer.patch1Title")}
                body={t("iamOrganizer.patch1Body")}
                icon={CalendarRange}
                glow="primary-tr"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal delay={70}>
            <div className="flex w-full justify-end">
              <GuidancePatch
                kicker={t("iamOrganizer.patch2Kicker")}
                title={t("iamOrganizer.patch2Title")}
                body={t("iamOrganizer.patch2Body")}
                icon={Megaphone}
                glow="amber-bl"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal delay={120}>
            <div className="flex w-full justify-start">
              <GuidancePatch
                kicker={t("iamOrganizer.patch3Kicker")}
                title={t("iamOrganizer.patch3Title")}
                body={t("iamOrganizer.patch3Body")}
                icon={LineChart}
                glow="primary-bl"
              />
            </div>
          </ScrollReveal>
        </div>

        <ScrollReveal delay={80} className="mt-16 md:mt-20">
          <SubpageGlassPanel
            glow="white-tr"
            className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-white/[0.05] px-6 py-8 text-center sm:px-10"
          >
            <p className="text-sm text-white/70">{t("iamOrganizer.ctaHint")}</p>
            <Button
              asChild
              variant="rustGradient"
              className="mt-5 h-11 px-8 text-sm font-medium tracking-wide"
            >
              <Link to="/vendor/auth">{t("iamOrganizer.ctaButton")}</Link>
            </Button>
          </SubpageGlassPanel>
        </ScrollReveal>
      </div>
    </BrandSubpageShell>
  );
}
